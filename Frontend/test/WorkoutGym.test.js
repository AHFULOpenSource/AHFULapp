import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import * as reduxPersist from 'redux-persist';
import * as workoutSlice from '../src/WorkoutLogger/PullWorkoutSlice.js';

const readSource = (file) => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const loggerJsx = readSource('WorkoutLogger/WorkoutLogger.jsx');
const landingJsx = readSource('WorkoutLogger/WorkoutLandingView.jsx');
const historyJsx = readSource('HistoryPRs/HistoryPRs.jsx');
const calendarJsx = readSource('Calendar/CalendarButton.jsx');
const storeJsx = readSource('store.jsx');

const { default: pullWorkoutReducer, pullWorkouts, selectWorkouts } = workoutSlice;

const NO_GYM = '0'.repeat(24);
const GYM_A = 'a1'.repeat(12);
const GYM_B = 'b2'.repeat(12);
const GYM_OPEN_BEFORE = 'c3'.repeat(12);
const gyms = [GYM_OPEN_BEFORE, GYM_A, GYM_B].map((_id) => ({ _id, name: `Gym ${_id.slice(0, 2)}` }));
const serverWorkout = (id, gym) => ({ _id: id, user_id: 'user', title: id, startTime: 100, endTime: 160, ...gym });

const flushPromises = () => new Promise((resolve) => setImmediate(resolve));

const okResponse = (workouts) => ({ status: 200, ok: true, json: async () => workouts });
const errorResponse = (status) => ({ status, ok: false, statusText: 'Error', text: async () => '' });

// Answers every request with the response and returns how many requests the action made.
async function countFetches(response, action) {
  const originalFetch = globalThis.fetch;
  let fetches = 0;
  globalThis.fetch = async () => {
    // A request left open ends a fetch loop, so the count fails instead of the test hanging.
    return ++fetches > 5 ? new Promise(() => {}) : response;
  };
  try {
    await action();
    await flushPromises();
    await flushPromises();
  } finally {
    globalThis.fetch = originalFetch;
  }
  return fetches;
}

const fetchInto = (store, workouts) =>
  countFetches(okResponse(workouts), () => store.dispatch(pullWorkouts()).unwrap());

// Only the names a file really imports, so a missing import fails as it would in the app.
function pickImported(source, modules) {
  const names = [...source.matchAll(/import [^;]*?\{([^}]*)\}\s*from/g)]
    .flatMap((match) => match[1].split(',').map((name) => name.trim()));
  return Object.fromEntries(Object.entries(modules).filter(([name]) => names.includes(name)));
}

const run = (body, bindings) => new Function(...Object.keys(bindings), body)(...Object.values(bindings));

// The Redux values a History render binds, read from its own declarations.
function historyBindings(store) {
  const hooks = pickImported(historyJsx, {
    ...workoutSlice, useSelector: (selector) => selector(store.getState()), useDispatch: () => store.dispatch,
  });
  const declarations = [...historyJsx.matchAll(/\n  const (\w+) = (use(?:Selector|Dispatch)\([^;]*\));/g)];
  return { ...hooks, ...Object.fromEntries(declarations.map(([, name, hook]) => [name, run(`return ${hook}`, hooks)])) };
}

// Re-renders on every store change and runs the fetch effect when its dependencies change, as React does.
function mountHistory(store) {
  const [, effect, deps] = historyJsx.match(
    /useEffect\(\(\) => \{((?:(?!useEffect)[\s\S])*?dispatch\(pullWorkouts\(\)\);\s*\}\s*)\}, (\[[^\]]*\])\);/
  ) ?? [null, '', '[]'];
  let lastDeps;
  const render = () => {
    const bindings = historyBindings(store);
    const nextDeps = run(`return ${deps}`, bindings);
    if (lastDeps && nextDeps.every((dep, idx) => Object.is(dep, lastDeps[idx]))) return;
    lastDeps = nextDeps;
    run(effect, bindings);
  };
  render();
  return store.subscribe(render);
}

const setUser = (id) => ({ type: 'setUser', id });
const settingReducer = (state = { user_id: '' }, action) => (action.type === 'setUser' ? { user_id: action.id } : state);
const createHistoryStore = () => configureStore({ reducer: { pullWorkout: pullWorkoutReducer, setting: settingReducer } });

async function cacheWorkouts(workouts) {
  const store = configureStore({ reducer: { pullWorkout: pullWorkoutReducer } });
  await fetchInto(store, workouts);
  return selectWorkouts(store.getState());
}

// Runs the logger's own expressions: open a cached workout, optionally pick a gym, then save.
function openLogger(workout) {
  const openedGym = loggerJsx.match(/setSelectedGymId\((workout\.[^;]*)\);/)[1];
  const changeGym = loggerJsx.match(/onChangeGymId=\{\(gymId\) => \{([\s\S]*?)\n {8}\}\}/)[1];
  const savedGym = loggerJsx.match(/gym_id: (selectedGymIdRef\.current[^\n]*),\n/)[1];
  const selectedGymIdRef = { current: GYM_OPEN_BEFORE };
  let queuedSaves = 0;
  const setSelectedGymId = (gymId) => { selectedGymIdRef.current = gymId; };
  setSelectedGymId(new Function('workout', `return ${openedGym}`)(workout));
  return {
    selected: () => selectedGymIdRef.current,
    pick: (gymId) => new Function('gymId', 'setSelectedGymId', 'queueAutosave', changeGym)(gymId, setSelectedGymId, () => { queuedSaves++; }),
    queuedSaves: () => queuedSaves,
    save: () => new Function('selectedGymIdRef', 'activeWorkout', `return ${savedGym}`)(selectedGymIdRef, workout),
  };
}

const rowGym = (workout) => new Function('availableGyms', 'w',
  `return ${landingJsx.match(/const gym = (availableGyms\.find[^;]*);/)[1]}`)(gyms, workout);

test('A saved workout keeps its gym through fetch, cache, list row, open, and save', async () => {
  const cached = await cacheWorkouts([
    serverWorkout('first', { gym_id: GYM_A }),
    serverWorkout('second', { gym_id: GYM_B }),
  ]);
  for (const [workout, gym] of [[cached[0], GYM_A], [cached[1], GYM_B]]) {
    assert.strictEqual(rowGym(workout)?._id, gym, 'the list row must name the gym');
    const logger = openLogger(workout);
    assert.strictEqual(logger.selected(), gym, 'the gym selector must show the gym');
    assert.strictEqual(logger.save(), gym, 'a save must not replace the gym');
  }
});

test('A workout without a gym stays No Gym / Home', async () => {
  // null reaches the client as the string "None".
  const cached = await cacheWorkouts([NO_GYM, 'None', '', null, undefined].map((gymId, idx) =>
    serverWorkout(`workout-${idx}`, gymId === undefined ? {} : { gym_id: gymId })));
  for (const workout of cached) {
    assert.strictEqual(rowGym(workout), undefined);
    const logger = openLogger(workout);
    assert.strictEqual(logger.selected(), '');
    assert.strictEqual(logger.save(), NO_GYM);
  }
});

test('Changing the gym of an opened workout saves the new choice, including No Gym / Home', async () => {
  const [workout] = await cacheWorkouts([serverWorkout('first', { gym_id: GYM_A })]);
  const logger = openLogger(workout);
  logger.pick(GYM_B);
  assert.strictEqual(logger.save(), GYM_B);
  assert.strictEqual(logger.queuedSaves(), 1, 'changing the gym must queue a save');
  logger.pick('');
  assert.strictEqual(logger.queuedSaves(), 2, 'clearing the gym must queue a save');
  assert.strictEqual(logger.save(), NO_GYM, 'clearing the gym must not fall back to the saved one');
});

test('Workouts persisted without a gym are dropped, and persisted gyms survive a reload', async () => {
  const entries = new Map();
  const storage = {
    getItem: async (key) => entries.get(key) ?? null,
    setItem: async (key, value) => { entries.set(key, value); },
    removeItem: async (key) => { entries.delete(key); },
  };
  let config;
  assert.doesNotThrow(() => {
    config = run(`return ${
      storeJsx.match(/pullWorkout: persistReducer\([^{]*(\{[\s\S]*?\}),\s*withSessionReset\(pullWorkoutReducer\)/)[1]
    }`, { storage, ...pickImported(storeJsx, reduxPersist) });
  });
  const loadPage = async () => {
    const store = configureStore({
      reducer: combineReducers({ pullWorkout: reduxPersist.persistReducer(config, pullWorkoutReducer) }),
      middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
    });
    const persistor = reduxPersist.persistStore(store);
    while (!persistor.getState().bootstrapped) await flushPromises();
    return { store, persistor };
  };

  const gymless = { _id: 'first', title: 'first', startTime: 100, endTime: 160 };
  entries.set('persist:pullWorkout', JSON.stringify({
    workouts: JSON.stringify([gymless]), loading: 'false', error: 'null', hasFetched: 'true',
    _persist: JSON.stringify({ version: -1, rehydrated: true }),
  }));
  const upgraded = await loadPage();
  // Opening such an entry would save the default gym over the real one.
  assert.deepStrictEqual(selectWorkouts(upgraded.store.getState()), []);
  assert.strictEqual(upgraded.store.getState().pullWorkout.hasFetched, false);

  // The emptied cache must not count as fetched after a reload, or pages would show no workouts for good.
  await countFetches(errorResponse(500), () => upgraded.store.dispatch(pullWorkouts()));
  await upgraded.persistor.flush();
  upgraded.persistor.pause();
  const retried = await loadPage();
  assert.strictEqual(retried.store.getState().pullWorkout.hasFetched, false, 'a failed fetch must be retried after a reload');

  // A page closed during a fetch must not reload as still fetching.
  retried.store.dispatch(pullWorkouts.pending('request'));
  await retried.persistor.flush();
  retried.persistor.pause();
  const interrupted = await loadPage();
  assert.strictEqual(interrupted.store.getState().pullWorkout.loading, false);

  await fetchInto(interrupted.store, [serverWorkout('first', { gym_id: GYM_A })]);
  await interrupted.persistor.flush();
  interrupted.persistor.pause();
  const reloaded = await loadPage();
  reloaded.persistor.pause();
  const [workout] = selectWorkouts(reloaded.store.getState());
  assert.strictEqual(workout?.gym_id, GYM_A);
  assert.strictEqual(openLogger(workout).save(), GYM_A);
});

for (const [page, source] of [['History', historyJsx], ['Calendar', calendarJsx]]) {
  const effect = source.match(/useEffect\(\(\) => \{((?:(?!useEffect)[\s\S])*?fetchGym\([\s\S]*?)\n\s*\}, \[selectedWorkout\]\);/)[1];
  // Each request stays open until its answer is given, so a test decides the order of the answers.
  const createDetails = () => {
    const state = { gymInfo: null, gymLoading: false };
    const requests = new Map();
    let cleanup;
    return {
      state,
      answer: async (gymId) => { requests.get(gymId).resolve(gyms.find((g) => g._id === gymId)); await flushPromises(); },
      fail: async (gymId) => { requests.get(gymId).reject(new Error('offline')); await flushPromises(); },
      open: (selectedWorkout) => {
        cleanup?.();
        cleanup = run(effect, {
          selectedWorkout,
          fetchGym: (gymId) => new Promise((resolve, reject) => { requests.set(gymId, { resolve, reject }); }),
          setGymInfo: (value) => { state.gymInfo = value; },
          setGymLoading: (value) => { state.gymLoading = value; },
          console: { error: () => {} },
        });
      },
    };
  };

  test(`${page} workout details show the gym of a cached workout only when it has one`, async () => {
    const isShown = source.match(/\{(selectedWorkout\.gym\w+) && \(/)[1];
    const [withGym, withoutGym] = await cacheWorkouts([
      serverWorkout('first', { gym_id: GYM_A }),
      serverWorkout('second', { gym_id: NO_GYM }),
    ]);
    const details = createDetails();
    details.open(withGym);
    assert.strictEqual(details.state.gymLoading, true);
    await details.answer(GYM_A);
    assert.deepStrictEqual(details.state, { gymInfo: gyms[1], gymLoading: false });
    assert.ok(run(`return ${isShown}`, { selectedWorkout: withGym }));
    details.open(withoutGym);
    assert.strictEqual(details.state.gymInfo, null);
    assert.ok(!run(`return ${isShown}`, { selectedWorkout: withoutGym }));
  });

  test(`${page} workout details ignore a late answer for a workout opened before`, async () => {
    const [first, second] = await cacheWorkouts([
      serverWorkout('first', { gym_id: GYM_A }),
      serverWorkout('second', { gym_id: GYM_B }),
    ]);
    for (const settle of ['answer', 'fail']) {
      const early = createDetails();
      early.open(first);
      early.open(second);
      await early[settle](GYM_A);
      assert.deepStrictEqual(early.state, { gymInfo: null, gymLoading: true }, 'the current gym is still loading');
      await early.answer(GYM_B);
      assert.deepStrictEqual(early.state, { gymInfo: gyms[2], gymLoading: false });

      const late = createDetails();
      late.open(first);
      late.open(second);
      await late.answer(GYM_B);
      await late[settle](GYM_A);
      assert.deepStrictEqual(late.state, { gymInfo: gyms[2], gymLoading: false }, 'the current gym must stay');
    }
    const failed = createDetails();
    failed.open(first);
    await failed.answer(GYM_A);
    failed.open(second);
    await failed.fail(GYM_B);
    assert.deepStrictEqual(failed.state, { gymInfo: null, gymLoading: false }, 'a failure must not keep the previous gym');
  });
}

test('History fetches workouts once when the cache has not been fetched', async () => {
  for (const [response, count] of [[okResponse([serverWorkout('first', { gym_id: GYM_A })]), 1], [errorResponse(404), 0], [errorResponse(500), 0]]) {
    const store = createHistoryStore();
    assert.strictEqual(await countFetches(response, () => mountHistory(store)), 0, 'a signed-out page must not fetch');
    // The user id can arrive after the page mounts.
    let showsLoading;
    const fetches = await countFetches(response, () => {
      store.dispatch(setUser('user'));
      showsLoading = historyBindings(store).loading;
    });
    assert.strictEqual(fetches, 1, 'the page must fetch once, without a loop');
    assert.strictEqual(showsLoading, true, 'the page must show that it is loading');
    assert.strictEqual(selectWorkouts(store.getState()).length, count);
    assert.strictEqual(await countFetches(response, () => mountHistory(store)), 0, 'a fetched cache must be reused');
  }

  const busy = createHistoryStore();
  busy.dispatch(setUser('user'));
  busy.dispatch(pullWorkouts.pending('request'));
  assert.strictEqual(await countFetches(okResponse([]), () => mountHistory(busy)), 0, 'a running fetch must not be repeated');
});

test('History refreshes the workouts on request and after a delete', async () => {
  const store = createHistoryStore();
  const refresh = historyJsx.match(/onClick=\{\(\) => (dispatch\([^}]*)\}/)[1];
  assert.strictEqual(await countFetches(okResponse([]), () => {
    assert.doesNotThrow(() => run(refresh, historyBindings(store)));
  }), 1);

  const deleteBody = historyJsx.match(/const handleDeleteWorkout = async \(\) => \{([\s\S]*?)\n  \};/)[1];
  const alerts = [];
  const fetches = await countFetches(okResponse([]), () => run(`return (async () => {${deleteBody}})()`, {
    ...historyBindings(store), selectedWorkout: { _id: 'first' }, setSelectedWorkout: () => {},
    deleteWorkout: async () => ({ ok: true }), window: { alert: (message) => alerts.push(message) },
  }));
  assert.deepStrictEqual(alerts, [], 'a successful delete must not report a failure');
  assert.strictEqual(fetches, 1);
});

test('History rows do not print a raw gym id', () => {
  assert.ok(!historyJsx.includes('{workout.gym_id}'));
});
