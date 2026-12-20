import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import * as reduxPersist from 'redux-persist';
import pullWorkoutReducer, { pullWorkouts, selectWorkouts } from '../src/WorkoutLogger/PullWorkoutSlice.js';

const readSource = (file) => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const loggerJsx = readSource('WorkoutLogger/WorkoutLogger.jsx');
const landingJsx = readSource('WorkoutLogger/WorkoutLandingView.jsx');
const historyJsx = readSource('HistoryPRs/HistoryPRs.jsx');
const calendarJsx = readSource('Calendar/CalendarButton.jsx');
const storeJsx = readSource('store.jsx');

const NO_GYM = '0'.repeat(24);
const GYM_A = 'a1'.repeat(12);
const GYM_B = 'b2'.repeat(12);
const GYM_OPEN_BEFORE = 'c3'.repeat(12);
const gyms = [GYM_OPEN_BEFORE, GYM_A, GYM_B].map((_id) => ({ _id, name: `Gym ${_id.slice(0, 2)}` }));
const serverWorkout = (id, gym) => ({ _id: id, user_id: 'user', title: id, startTime: 100, endTime: 160, ...gym });

const flushPromises = () => new Promise((resolve) => setImmediate(resolve));

async function fetchInto(store, workouts) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ status: 200, ok: true, json: async () => workouts });
  try {
    await store.dispatch(pullWorkouts()).unwrap();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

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
  const setSelectedGymId = (gymId) => { selectedGymIdRef.current = gymId; };
  setSelectedGymId(new Function('workout', `return ${openedGym}`)(workout));
  return {
    selected: () => selectedGymIdRef.current,
    pick: (gymId) => new Function('gymId', 'setSelectedGymId', 'queueAutosave', changeGym)(gymId, setSelectedGymId, () => {}),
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
  logger.pick('');
  assert.strictEqual(logger.save(), NO_GYM, 'clearing the gym must not fall back to the saved one');
});

test('Workouts persisted without a gym are dropped, and persisted gyms survive a reload', async () => {
  const entries = new Map();
  const storage = {
    getItem: async (key) => entries.get(key) ?? null,
    setItem: async (key, value) => { entries.set(key, value); },
    removeItem: async (key) => { entries.delete(key); },
  };
  const config = new Function('storage', 'createMigrate', `return ${
    storeJsx.match(/pullWorkout: persistReducer\([^{]*(\{[^\n]*\}),\s*withSessionReset\(pullWorkoutReducer\)/)[1]
  }`)(storage, reduxPersist.createMigrate);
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

  await fetchInto(upgraded.store, [serverWorkout('first', { gym_id: GYM_A })]);
  await upgraded.persistor.flush();
  upgraded.persistor.pause();
  const reloaded = await loadPage();
  reloaded.persistor.pause();
  const [workout] = selectWorkouts(reloaded.store.getState());
  assert.strictEqual(workout?.gym_id, GYM_A);
  assert.strictEqual(openLogger(workout).save(), GYM_A);
});

for (const [page, source] of [['History', historyJsx], ['Calendar', calendarJsx]]) {
  test(`${page} workout details show the gym of a cached workout only when it has one`, async () => {
    const effect = source.match(/useEffect\(\(\) => \{(\s*if \(selectedWorkout\?\.gym[\s\S]*?)\n\s*\}, \[selectedWorkout\]\);/)[1];
    const isShown = source.match(/\{(selectedWorkout\.gym\w+) && \(/)[1];
    const [withGym, withoutGym] = await cacheWorkouts([
      serverWorkout('first', { gym_id: GYM_A }),
      serverWorkout('second', { gym_id: NO_GYM }),
    ]);
    for (const [workout, gym] of [[withGym, GYM_A], [withoutGym, undefined]]) {
      let gymInfo = null;
      new Function('selectedWorkout', 'fetchGym', 'setGymInfo', 'setGymLoading', effect)(
        workout, async (gymId) => gyms.find((g) => g._id === gymId), (value) => { gymInfo = value; }, () => {}
      );
      await flushPromises();
      assert.strictEqual(gymInfo?._id, gym);
      assert.strictEqual(Boolean(new Function('selectedWorkout', `return ${isShown}`)(workout)), Boolean(gym));
    }
  });
}

test('History rows do not print a raw gym id', () => {
  assert.ok(!historyJsx.includes('{workout.gym_id}'));
});
