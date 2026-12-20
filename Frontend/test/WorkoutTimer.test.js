import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';

const loggerJsx = fs.readFileSync(new URL('../src/WorkoutLogger/WorkoutLogger.jsx', import.meta.url), 'utf8');
const autosaveJs = fs.readFileSync(new URL('../src/WorkoutLogger/useAutosave.js', import.meta.url), 'utf8');

function createAutosaveClock(hooks = { useRef: (current) => ({ current }), useCallback: (fn) => fn, useEffect: () => {} }) {
  const timers = new Map();
  let nextId = 0;
  let now = 0;
  const factory = new Function('useRef', 'useCallback', 'useEffect', 'setTimeout', 'clearTimeout',
    `${autosaveJs.replace(/^import[^\n]*\n/, '').replace('export function', 'function')}; return useAutosave;`);
  const useAutosave = factory(hooks.useRef, hooks.useCallback, hooks.useEffect,
    (fn, delay) => {
      const id = ++nextId;
      timers.set(id, { fn, delay, at: now + delay });
      return id;
    }, (id) => timers.delete(id));
  return {
    useAutosave,
    timers,
    runTimers: () => {
      for (const [id, timer] of [...timers]) {
        if (timers.delete(id)) timer.fn();
      }
    },
    advance: async (ms) => {
      const end = now + ms;
      for (let fired = 0; ; fired++) {
        const next = [...timers].filter(([, timer]) => timer.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        assert.ok(fired < 1000, 'timer callbacks must make progress');
        now = next[1].at;
        timers.delete(next[0]);
        next[1].fn();
        await settleMicrotasks();
      }
      now = end;
    },
  };
}

function createAutosave(saveFn, options) {
  const { useAutosave, ...clock } = createAutosaveClock();
  return { ...useAutosave(saveFn, options), ...clock };
}

// Minimal React hook semantics: slots keyed by call order, memoized callbacks, layout effects before passive
// effects after render. Unmount runs every layout cleanup, then every passive cleanup, each in declaration order.
function createHooks() {
  const slots = [];
  const layoutEffects = [];
  const effects = [];
  let index = 0;
  const unchanged = (slot, deps) => slot !== undefined && deps.every((dep, i) => Object.is(dep, slot.deps[i]));
  const schedule = (queue, effect, deps) => {
    const at = index++;
    const slot = slots[at];
    if (unchanged(slot, deps)) return;
    queue.push(() => {
      slot?.cleanup?.();
      slots[at] = { deps, cleanup: effect(), layout: queue === layoutEffects };
    });
  };
  return {
    render(component) {
      index = 0;
      const result = component();
      for (const run of layoutEffects.splice(0)) run();
      for (const run of effects.splice(0)) run();
      return result;
    },
    unmount() {
      for (const layout of [true, false]) {
        for (const slot of slots) if (slot?.layout === layout) slot.cleanup?.();
      }
    },
    useRef(initial) {
      const at = index++;
      if (!slots[at]) slots[at] = { current: initial };
      return slots[at];
    },
    useCallback(fn, deps) {
      const at = index++;
      if (unchanged(slots[at], deps)) return slots[at].fn;
      slots[at] = { fn, deps };
      return fn;
    },
    useEffect: (effect, deps) => schedule(effects, effect, deps),
    useLayoutEffect: (effect, deps) => schedule(layoutEffects, effect, deps),
  };
}

const autosaveSection = loggerJsx.match(/\n( {2}\/\/ ─── Autosave Persistence Engine[\s\S]*?)\n {2}\/\/ ─── Action: Select and Open Workout/);
const moduleConstants = (loggerJsx.match(/^const [A-Z][A-Z0-9_]* = [^\n]*;$/gm) || []).join('\n');
const WORKOUT_START = 1000;

// Renders the logger's autosave section with real hook semantics against recording API stubs.
function mountAutosaveSection(exports, overrides = {}) {
  assert.ok(autosaveSection, 'the autosave section must be extractable');
  const hooks = createHooks();
  const clock = createAutosaveClock(hooks);
  const writes = [];
  const state = { time: 0, isRunning: false };
  const timeRef = { current: 0 };
  const bindings = {
    useRef: hooks.useRef, useCallback: hooks.useCallback, useEffect: hooks.useEffect,
    useLayoutEffect: hooks.useLayoutEffect, useAutosave: clock.useAutosave,
    // The opened workout's fields are stale: saves must send the current title, gym and time.
    workoutRef: { current: { _id: 'workout', title: 'Old title', gym_id: 'old-gym', startTime: WORKOUT_START, endTime: WORKOUT_START + 5 } },
    workoutTitleRef: { current: 'Leg day' }, selectedGymIdRef: { current: 'home-gym' },
    exercisesInProgressTableRef: { current: [
      { _id: 'personal-a', id: 'personal-a', exercise_id: 'squat', setDetails: [{ weight: 100, reps: 5, completed: false }] },
    ] },
    personalExToRemoveRef: { current: {} }, timeRef, userId: 'user',
    setSaveStatus: () => {}, setExercisesInProgressTable: () => {}, setPersonalExToRemove: () => {},
    createPersonalExercise: async (payload) => { writes.push({ kind: 'exercise', payload }); return { personal_ex_id: 'new' }; },
    updatePersonalExercise: async (id, payload) => { writes.push({ kind: 'exercise', id, payload }); },
    deletePersonalExercise: async (id) => { writes.push({ kind: 'exercise', id }); },
    updateWorkout: async (id, payload) => { writes.push({ kind: 'workout', id, payload }); },
    dispatch: (action) => { writes.push({ kind: action.cachedWorkout ? 'cache' : 'refetch', action }); },
    pullWorkouts: () => 'pullWorkouts', pullPersonalExercises: () => 'pullPersonalExercises',
    updateCachedWorkout: (cachedWorkout) => ({ cachedWorkout }),
    ...overrides,
  };
  const component = new Function(...Object.keys(bindings), 'time', 'isRunning',
    `${moduleConstants}\n${autosaveSection[1]}\nreturn { ${exports.join(', ')} };`);
  const mounted = {
    state, clock, writes, timeRef, api: null, exercisesRef: bindings.exercisesInProgressTableRef,
    render() {
      mounted.api = hooks.render(() => component(...Object.values(bindings), state.time, state.isRunning));
    },
    unmount: () => hooks.unmount(),
    async runTimer(seconds, afterTick = () => {}) {
      for (let tick = 0; tick < seconds; tick++) {
        await clock.advance(1000);
        // The time mirror effect runs before the autosave section's effects.
        timeRef.current = ++state.time;
        mounted.render();
        afterTick();
      }
    },
    workoutPuts: () => writes.filter((write) => write.kind === 'workout'),
  };
  mounted.render();
  return mounted;
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

const settleMicrotasks = () => new Promise((resolve) => setImmediate(resolve));

test('Workout timer ticks queue a workout-only save at the interval while edits queue the full save', async () => {
  let status = 'idle';
  const workout = mountAutosaveSection(['queueAutosave', 'isWorkoutAutosavePending'], {
    setSaveStatus: (update) => { status = typeof update === 'function' ? update(status) : update; },
  });
  const exerciseWrites = () => workout.writes.filter((write) => write.kind === 'exercise').length;
  workout.state.isRunning = true;
  workout.render();
  await workout.runTimer(59);
  assert.strictEqual(workout.api.isWorkoutAutosavePending(), false); // Ticks inside an interval must not queue.
  await workout.runTimer(1);
  assert.strictEqual(workout.api.isWorkoutAutosavePending(), true); // Catches a disconnected tick-to-hook call.
  await workout.clock.advance(2000);
  assert.deepStrictEqual(workout.workoutPuts().map((put) => put.payload.endTime), [WORKOUT_START + 60]);
  assert.strictEqual(exerciseWrites(), 0);
  assert.strictEqual(status, 'saved');
  workout.state.isRunning = false;
  workout.render();
  await workout.runTimer(60);
  assert.strictEqual(workout.api.isWorkoutAutosavePending(), false); // A paused tick must not queue a save.
  status = 'saving';
  workout.api.queueAutosave();
  assert.strictEqual(status, 'saving');
  status = 'idle';
  workout.api.queueAutosave();
  assert.strictEqual(status, 'pending');
  assert.strictEqual(workout.api.isWorkoutAutosavePending(), true); // Catches a disconnected queue-to-hook call.
  await workout.clock.advance(2000);
  assert.strictEqual(exerciseWrites(), 1);
  assert.strictEqual(workout.api.isWorkoutAutosavePending(), false);
  assert.match(loggerJsx, /setTime\(\(prev\) => prev \+ 1\);[\s\S]*?\}, 1000\);/);
});

test('Workout timer persists the running duration at a coarse cadence without full saves', async () => {
  const workout = mountAutosaveSection(['queueAutosave']);
  workout.state.isRunning = true;
  workout.render();
  let persisted = 0;
  await workout.runTimer(300, () => {
    const second = workout.state.time;
    // Ticks alone change nothing but the duration: no exercise write and no cache refetch may follow.
    assert.deepStrictEqual(workout.writes.filter((write) => write.kind === 'exercise' || write.kind === 'refetch'), [],
      `timer ticks must not run the full save (at ${second}s)`);
    const puts = workout.workoutPuts();
    assert.ok(puts.length <= Math.ceil(second / 60), `duration saves must stay coarse (${puts.length} by ${second}s)`);
    if (puts.length > 0) persisted = puts.at(-1).payload.endTime - WORKOUT_START;
    // One 60 s interval plus the 2 s autosave debounce.
    assert.ok(second - persisted <= 62, `running duration must be persisted within the interval (at ${second}s)`);
  });
  for (const { id, payload } of workout.workoutPuts()) {
    assert.strictEqual(id, 'workout');
    assert.deepStrictEqual(Object.keys(payload).sort(), ['endTime', 'gym_id', 'startTime', 'title']);
    assert.deepStrictEqual([payload.title, payload.gym_id, payload.startTime], ['Leg day', 'home-gym', WORKOUT_START]);
  }
  // An edit while the timer runs reaches exactly one full save, and the next interval save is workout-only again.
  workout.api.queueAutosave();
  await workout.runTimer(90);
  assert.strictEqual(workout.workoutPuts().at(-1).payload.endTime, WORKOUT_START + 361, 'the 360 s tick must save the duration');
  assert.deepStrictEqual(workout.writes.filter((write) => write.kind === 'exercise').map((write) => write.id), ['personal-a']);
  assert.deepStrictEqual(workout.writes.filter((write) => write.kind === 'refetch').map((write) => write.action),
    ['pullWorkouts', 'pullPersonalExercises']);
});

test('Workout autosave clears old deadlines when joining an active request', async () => {
  const request = deferred();
  const autosave = createAutosave(() => request.promise);
  autosave.trigger();
  const saving = autosave.flush();
  autosave.trigger();
  const joined = autosave.flush();
  try {
    // A join must release both timer handles, even when no new request starts.
    assert.strictEqual(autosave.timers.size, 0, 'joining must clear earlier deadlines');
  } finally {
    request.resolve({ ok: true });
    await Promise.all([saving, joined]);
  }
});

test('Workout autosave retries a slow failed request while running ticks continue', async () => {
  const request = deferred();
  let saves = 0;
  const options = { debounceMs: 2300, maxWaitMs: 11000 };
  const autosave = createAutosave(() => ++saves === 1 ? request.promise : { ok: true }, options);
  autosave.trigger();
  const saving = autosave.flush();
  await settleMicrotasks();
  for (let tick = 0; tick < 12; tick++) {
    autosave.trigger();
    await autosave.advance(1000);
  }
  assert.strictEqual(saves, 1);
  request.resolve({ ok: false });
  assert.strictEqual(await saving, false);
  // Ticks reset debounce, so retry needs a deadline they cannot postpone.
  for (let tick = 0; tick < 3; tick++) {
    autosave.trigger();
    await autosave.advance(1000);
  }
  assert.ok(saves >= 2, 'continued ticks must retry within the debounce deadline');
});

test('Workout autosave follow-up and failure deadlines use the configured debounce', async () => {
  const options = { debounceMs: 2300, maxWaitMs: 11000 };
  for (const ok of [true, false]) {
    const request = deferred();
    let saves = 0;
    const autosave = createAutosave(() => ++saves === 1 ? request.promise : { ok: true }, options);
    autosave.trigger();
    const saving = autosave.flush();
    if (ok) autosave.trigger();
    request.resolve({ ok });
    await saving;
    // Both settlement paths must arm exactly the configured delay, not maximum wait.
    assert.deepStrictEqual([...autosave.timers.values()].map((timer) => timer.delay), [2300]);
    await autosave.advance(2299);
    assert.strictEqual(saves, 1);
    await autosave.advance(1);
    assert.strictEqual(saves, 2);
    assert.strictEqual(autosave.isPending(), false);
  }
});

test('Workout synchronous save failures remain pending for a successful retry', async () => {
  let saves = 0;
  const autosave = createAutosave(() => {
    if (++saves === 1) throw new Error('Save failed');
    return { ok: true };
  });
  autosave.trigger();
  const result = await autosave.flush().catch(() => 'rejected');
  assert.strictEqual(result, false);
  assert.strictEqual(autosave.isPending(), true);
  assert.strictEqual(await autosave.flush(), true);
  assert.strictEqual(autosave.isPending(), false);
  assert.strictEqual(saves, 2);
});

test('Workout persistence reconciles saved identities and sends current edits in the follow-up payload', async () => {
  const request = deferred();
  const exercise = (id, weight, isNew = false) => ({
    ...(isNew ? {} : { _id: id }), id, exercise_id: 'shared-catalog',
    setDetails: [{ weight, reps: 5, completed: false }],
  });
  const tableRef = { current: [exercise('personal-a', 10), exercise('temp-b', 30, true), exercise('personal-c', 60)] };
  const persistBody = loggerJsx.match(/const persistWorkout = useCallback\(async \(\) => \{([\s\S]*?)\n  \}, \[dispatch, persistWorkoutFields, userId\]\);/)[1];
  let batch = 0;
  const writes = [];
  const bindings = {
    workoutRef: { current: { _id: 'workout', title: 'Workout', startTime: 100 } },
    workoutTitleRef: { current: 'Workout' }, selectedGymIdRef: { current: 'home' },
    exercisesInProgressTableRef: tableRef, personalExToRemoveRef: { current: {} }, timeRef: { current: 20 },
    userId: 'user', setSaveStatus: () => {},
    createPersonalExercise: async (payload) => {
      writes.push({ batch, method: 'create', payload });
      if (batch === 1) await request.promise;
      return { personal_ex_id: batch === 1 ? 'saved-b' : 'saved-d' };
    },
    updatePersonalExercise: async (id, payload) => {
      writes.push({ batch, method: 'update', id, payload });
      if (batch === 1) await request.promise;
    },
    deletePersonalExercise: async () => {}, persistWorkoutFields: async () => {},
    setExercisesInProgressTable: (value) => {
      tableRef.current = typeof value === 'function' ? value(tableRef.current) : value;
    },
    setPersonalExToRemove: () => {}, dispatch: () => {}, pullWorkouts: () => {}, pullPersonalExercises: () => {},
  };
  const persist = new Function(...Object.keys(bindings), `return async () => {${persistBody}}`)(...Object.values(bindings));
  const autosave = createAutosave(() => { batch++; return persist(); });
  autosave.trigger();
  const saving = autosave.flush();
  await settleMicrotasks();
  tableRef.current = [exercise('temp-b', 40, true), exercise('temp-d', 50, true), exercise('personal-a', 20)];
  autosave.trigger();
  request.resolve();
  assert.strictEqual(await saving, true);
  await autosave.advance(2000);
  // Distinct personal identities share a catalog ID; reordering must not swap their saved IDs.
  assert.deepStrictEqual(writes.filter((write) => write.batch === 2).map(({ method, id, payload }) => ({
    method, id, weight: payload.weight, order: payload.order, setDetails: payload.setDetails,
  })), [
    { method: 'update', id: 'saved-b', weight: 40, order: 0, setDetails: [{ weight: 40, reps: 5, completed: false }] },
    { method: 'create', id: undefined, weight: 50, order: 1, setDetails: [{ weight: 50, reps: 5, completed: false }] },
    { method: 'update', id: 'personal-a', weight: 20, order: 2, setDetails: [{ weight: 20, reps: 5, completed: false }] },
  ]);
  assert.deepStrictEqual(tableRef.current.map((ex) => ex.id), ['saved-b', 'saved-d', 'personal-a']);
});

test('Workout autosave retains a failed duration save for retry', async () => {
  let result = { ok: false };
  let calls = 0;
  const autosave = createAutosave(async () => { calls++; return result; });
  assert.strictEqual(await autosave.flush(), false);
  assert.strictEqual(calls, 0); // No pending edit must not cause a write.
  autosave.trigger();
  assert.strictEqual(autosave.isPending(), true);
  assert.strictEqual(await autosave.flush(), false); // Catches reporting failure as success.
  assert.strictEqual(autosave.isPending(), true, 'failed duration save must remain pending');
  result = { ok: true };
  assert.strictEqual(await autosave.flush(), true);
  assert.strictEqual(autosave.isPending(), false); // Successful retry must clear pending.
  assert.strictEqual(calls, 2);
  assert.strictEqual(autosave.timers.size, 0);
  result = undefined;
  autosave.trigger();
  assert.strictEqual(await autosave.flush(), true);
  assert.strictEqual(autosave.isPending(), false); // A save without a result remains a success.

  for (const outcome of ['success', 'failure', 'rejection']) {
    const request = deferred();
    let saves = 0;
    let joinedSettled = false;
    const shared = createAutosave(() => { saves++; return request.promise; });
    shared.trigger();
    const first = shared.flush().catch(() => 'rejected');
    const joined = shared.flush().then((value) => { joinedSettled = true; return value; }, () => 'rejected');
    await settleMicrotasks();
    try {
      assert.strictEqual(joinedSettled, false, 'joined flush must wait for settlement');
      if (outcome === 'rejection') request.reject(new Error('Save failed'));
      else request.resolve({ ok: outcome === 'success' });
      const expected = outcome === 'success';
      assert.deepStrictEqual(await Promise.all([first, joined]), [expected, expected]);
      assert.strictEqual(shared.isPending(), !expected);
      shared.trigger();
      await shared.flush().catch(() => 'rejected');
      assert.strictEqual(saves, 2, 'settlement must release the active request for another save');
    } finally {
      request.resolve({ ok: true });
      await Promise.all([first, joined]);
    }
  }
});

for (const [actionName, handlerName] of [['Back', 'handleBackToLanding'], ['Finish', 'handleFinishWorkout']]) {
  test(`${actionName} joins an unresolved save and proceeds only on clean settlement`, async () => {
    const body = loggerJsx.match(new RegExp(`const ${handlerName} = async \\(\\) => \\{([\\s\\S]*?)\\n  \\};`))[1];
    for (const outcome of ['success', 'failure', 'rejection', 'queued']) {
      const request = deferred();
      let saves = 0;
      const autosave = createAutosave(() => { saves++; return request.promise; });
      autosave.trigger();
      autosave.runTimers(); // Start an automatic save before the user's action.
      await settleMicrotasks();
      const events = [];
      let running = true;
      let activeWorkout = 'original';
      let flushes = 0;
      let actionSettled = false;
      const action = new Function('setIsRunning', 'flushWorkoutAutosave', 'isWorkoutAutosavePending', 'setSelectedWorkout', 'setExercisesInProgressTable', 'setActiveView', 'alert', `return async () => {${body}}`)(
        (value) => { running = value; }, () => { flushes++; return autosave.flush(); }, autosave.isPending,
        (value) => { activeWorkout = value; }, () => {}, (value) => events.push(value), () => events.push('completed')
      );
      const acting = action().then(() => { actionSettled = true; });
      await settleMicrotasks();
      try {
        assert.strictEqual(running, false, `${actionName} must stop the timer`);
        assert.strictEqual(flushes, 1, `${actionName} must flush`);
        // These assertions catch removed awaits and a flush that fails to join an active save.
        assert.deepStrictEqual(events, [], `${actionName} must wait before visible action`);
        assert.strictEqual(activeWorkout, 'original');
        assert.strictEqual(actionSettled, false, `${actionName} must await settlement`);
        if (outcome === 'queued') autosave.trigger();
        if (outcome === 'rejection') request.reject(new Error('Save failed'));
        else request.resolve({ ok: outcome !== 'failure' });
        await acting;
        assert.strictEqual(saves, 1, 'joining must not start a second request');
        const clean = outcome === 'success';
        assert.strictEqual(autosave.isPending(), !clean);
        assert.deepStrictEqual(events, clean ? [actionName === 'Back' ? 'landing' : 'completed'] : []);
        assert.strictEqual(activeWorkout, clean && actionName === 'Back' ? null : 'original');
      } finally {
        request.resolve({ ok: true });
        await acting;
      }
    }
  });
}

const ACTION_EXPORTS = ['queueAutosave', 'flushWorkoutAutosave', 'isWorkoutAutosavePending', 'queueDurationSave'];

// Binds a logger action handler's body to a mounted section; `record` sees each visible step.
function bindHandler(handlerName, workout, record) {
  const handler = loggerJsx.match(new RegExp(`const ${handlerName} = (?:async )?\\(\\) => \\{([\\s\\S]*?)\\n  \\};`));
  assert.ok(handler, `${handlerName} must be extractable`);
  return new Function('isRunning', 'setIsRunning', 'queueDurationSave', 'flushWorkoutAutosave',
    'isWorkoutAutosavePending', 'setSelectedWorkout', 'setExercisesInProgressTable', 'setActiveView', 'alert',
    `return async () => {${handler[1]}}`)(
    workout.state.isRunning,
    (value) => { workout.state.isRunning = typeof value === 'function' ? value(workout.state.isRunning) : value; },
    workout.api.queueDurationSave, workout.api.flushWorkoutAutosave, workout.api.isWorkoutAutosavePending,
    (value) => record(value),
    // The table mirror effect has run by the time the flush awaits settle.
    (value) => { workout.exercisesRef.current = typeof value === 'function' ? value(workout.exercisesRef.current) : value; },
    record, () => record('completed'),
  );
}

for (const [actionName, handlerName] of [['Pause', 'handleToggleTimer'], ['Back', 'handleBackToLanding'], ['Finish', 'handleFinishWorkout']]) {
  test(`${actionName} persists the running duration when nothing else is pending`, async () => {
    const workout = mountAutosaveSection(ACTION_EXPORTS);
    workout.state.isRunning = true;
    workout.render();
    await workout.runTimer(75);
    assert.strictEqual(workout.api.isWorkoutAutosavePending(), false, 'nothing may be pending before the action');
    const events = [];
    const action = bindHandler(handlerName, workout, (event) => events.push([event, workout.workoutPuts().length]));
    const savesBefore = workout.workoutPuts().length;
    await action();
    workout.render();
    await workout.clock.advance(2000);
    assert.strictEqual(workout.state.isRunning, false, `${actionName} must stop the timer`);
    const puts = workout.workoutPuts();
    assert.strictEqual(puts.length, savesBefore + 1, `${actionName} must save the duration once`);
    assert.deepStrictEqual(puts.at(-1).payload, { title: 'Leg day', gym_id: 'home-gym', startTime: WORKOUT_START, endTime: WORKOUT_START + 75 });
    // Finish marks every set completed, an edit that must reach the full save; the others edit nothing.
    assert.deepStrictEqual(workout.writes.filter((write) => write.kind === 'exercise' || write.kind === 'refetch')
      .map(({ kind, id, payload, action }) => kind === 'exercise' ? [id, payload.complete] : action),
    actionName === 'Finish' ? [['personal-a', true], 'pullWorkouts', 'pullPersonalExercises'] : []);
    // Reopening the workout restores its time from the cache, so the cache must carry the saved duration.
    const cached = workout.writes.filter((write) => write.kind === 'cache').map(({ action }) => action.cachedWorkout);
    // The cache reducer finds the entry by `_id`.
    assert.deepStrictEqual([cached.at(-1)?._id, cached.at(-1)?.endTime], ['workout', WORKOUT_START + 75],
      'the cached workout must carry the saved duration');
    // Back clears the workout, so its duration must be saved before any visible step.
    assert.deepStrictEqual(events, {
      Pause: [], Back: [[null, savesBefore + 1], ['landing', savesBefore + 1]], Finish: [['completed', savesBefore + 1]],
    }[actionName]);
  });
}

for (const pendingEdit of [false, true]) {
  test(`Back stays on the workout while its ${pendingEdit ? 'pending edit' : 'duration'} save fails`, async () => {
    let failNext = false;
    let status = 'idle';
    const workout = mountAutosaveSection(ACTION_EXPORTS, {
      updateWorkout: async (id, payload) => {
        if (failNext) { failNext = false; throw new Error('Save failed'); }
        workout.writes.push({ kind: 'workout', id, payload });
      },
      setSaveStatus: (update) => { status = typeof update === 'function' ? update(status) : update; },
    });
    workout.state.isRunning = true;
    workout.render();
    await workout.runTimer(75);
    if (pendingEdit) workout.api.queueAutosave();
    const events = [];
    const back = bindHandler('handleBackToLanding', workout, (event) => events.push(event));
    failNext = true;
    await back();
    // A failed save must keep the workout open and pending: Back clears it only after clean settlement.
    assert.deepStrictEqual(events, [], 'Back must not leave the workout after a failed save');
    assert.strictEqual(workout.api.isWorkoutAutosavePending(), true, 'the failed save must stay pending');
    assert.strictEqual(status, 'error', 'a failed save must show the error status');
    await workout.clock.advance(2000);
    assert.strictEqual(workout.workoutPuts().at(-1).payload.endTime, WORKOUT_START + 75, 'the retry must save the duration');
    assert.strictEqual(workout.api.isWorkoutAutosavePending(), false);
  });
}

test('A failed full save retries as a full save', async () => {
  let attempts = 0;
  const workout = mountAutosaveSection(['queueAutosave', 'isWorkoutAutosavePending'], {
    updatePersonalExercise: async (id, payload) => {
      if (++attempts === 1) throw new Error('Save failed');
      workout.writes.push({ kind: 'exercise', id, payload });
    },
  });
  workout.api.queueAutosave();
  await workout.clock.advance(2000);
  assert.strictEqual(workout.api.isWorkoutAutosavePending(), true, 'the failed full save must stay pending');
  await workout.clock.advance(2000);
  // The retry must still carry the edit, not just the workout fields.
  assert.deepStrictEqual(workout.writes.filter((write) => write.kind === 'exercise').map((write) => write.id), ['personal-a']);
  assert.deepStrictEqual(workout.writes.filter((write) => write.kind === 'refetch').map((write) => write.action),
    ['pullWorkouts', 'pullPersonalExercises']);
  assert.strictEqual(workout.api.isWorkoutAutosavePending(), false);
});

test('Finish with a pending edit runs one full save carrying the completed sets', async () => {
  const workout = mountAutosaveSection(ACTION_EXPORTS);
  workout.state.isRunning = true;
  workout.render();
  await workout.runTimer(75);
  workout.api.queueAutosave();
  const events = [];
  await bindHandler('handleFinishWorkout', workout, (event) => events.push(event))();
  await workout.clock.advance(2000);
  assert.deepStrictEqual(events, ['completed']);
  assert.deepStrictEqual(workout.writes.filter((write) => write.kind === 'exercise').map(({ id, payload }) => [id, payload.complete]),
    [['personal-a', true]], 'Finish must not repeat the full save');
  assert.strictEqual(workout.workoutPuts().at(-1).payload.endTime, WORKOUT_START + 75);
});

test('Leaving a workout saves nothing when its time is already saved', async () => {
  const select = loggerJsx.match(/const handleSelectWorkout = useCallback\(\s*async \(workout\) => \{([\s\S]*?)\n {4}\},\n {4}\[cachedPersonalExercises, loadMissingExerciseNames\]/);
  assert.ok(select, 'handleSelectWorkout must be extractable');
  const workout = mountAutosaveSection([...ACTION_EXPORTS, 'persistedTimeRef']);
  const open = new Function('setSelectedWorkout', 'setWorkoutTitle', 'setSelectedGymId', 'setTime', 'persistedTimeRef',
    'setIsRunning', 'setSaveStatus', 'setPersonalExToRemove', 'cachedPersonalExercises', 'setExercisesInProgressTable',
    'loadMissingExerciseNames', 'setActiveView', `return async (workout) => {${select[1]}}`)(
    () => {}, () => {}, () => {},
    (value) => { workout.state.time = value; workout.timeRef.current = value; },
    workout.api.persistedTimeRef, (value) => { workout.state.isRunning = value; }, () => {}, () => {}, [], () => {}, () => {}, () => {},
  );
  const events = [];
  const back = async () => {
    workout.render();
    await bindHandler('handleBackToLanding', workout, (event) => events.push(event))();
  };
  await open({ _id: 'workout', title: 'Leg day', gym_id: 'home-gym', startTime: WORKOUT_START, endTime: WORKOUT_START + 5 });
  await back();
  assert.deepStrictEqual(events, [null, 'landing']);
  assert.deepStrictEqual(workout.workoutPuts(), [], 'opening and leaving a workout without running time must not save');
  // After the pause has saved the time, Back has nothing more to save.
  await open({ _id: 'workout', title: 'Leg day', gym_id: 'home-gym', startTime: WORKOUT_START, endTime: WORKOUT_START + 5 });
  workout.state.isRunning = true;
  workout.render();
  await workout.runTimer(10);
  await bindHandler('handleToggleTimer', workout, () => {})();
  workout.render();
  await workout.clock.advance(2000);
  await back();
  workout.unmount();
  await settleMicrotasks();
  assert.deepStrictEqual(workout.workoutPuts().map((put) => put.payload.endTime), [WORKOUT_START + 15],
    'only the pause may save the time');
});

test('Leaving the logger while the timer runs saves the current duration', async () => {
  const workout = mountAutosaveSection([]);
  workout.state.isRunning = true;
  workout.render();
  await workout.runTimer(110);
  const savesBefore = workout.workoutPuts().length;
  workout.unmount();
  await settleMicrotasks();
  const puts = workout.workoutPuts();
  assert.strictEqual(puts.length, savesBefore + 1, 'unmounting must save the running duration');
  assert.strictEqual(puts.at(-1).payload.endTime, WORKOUT_START + 110);
  assert.deepStrictEqual(workout.writes.filter((write) => write.kind === 'exercise' || write.kind === 'refetch'), []);
});

test('Workout autosave preserves queued edits and schedules a follow-up after an active save', async () => {
  const request = deferred();
  let saves = 0;
  const autosave = createAutosave(() => ++saves === 1 ? request.promise : { ok: true });
  autosave.trigger();
  const saving = autosave.flush();
  await settleMicrotasks();
  autosave.trigger();
  autosave.runTimers(); // Both edit deadlines can elapse before the first request settles.
  await settleMicrotasks();
  try {
    assert.strictEqual(saves, 1, 'queued edits must not overlap the active request');
    request.resolve({ ok: true });
    assert.strictEqual(await saving, true);
    assert.strictEqual(autosave.isPending(), true, 'queued edits must survive success');
    assert.ok(autosave.timers.size > 0, 'queued edits must get another save deadline');
    autosave.runTimers();
    await settleMicrotasks();
    assert.strictEqual(saves, 2, 'queued edits must reach a follow-up save');
    assert.strictEqual(autosave.isPending(), false);
    assert.strictEqual(autosave.timers.size, 0);
  } finally {
    request.resolve({ ok: true });
    await saving;
  }
});
