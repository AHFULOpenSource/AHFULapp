import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { resetAppSession } from "../src/Auth/AuthSlice.js";
import pullWorkoutReducer, {
  pullWorkouts,
  selectWorkoutsHasFetched,
} from "../src/WorkoutLogger/PullWorkoutSlice.js";
import pullUserFoodReducer, {
  pullUserFood,
  selectFoodHasFetched,
} from "../src/Food/PullUserFoodSlice.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createCacheTestStore() {
  const withSessionReset = (reducer) => (state, action) => {
    if (action.type === resetAppSession.type) {
      return reducer(undefined, action);
    }
    return reducer(state, action);
  };

  return configureStore({
    reducer: combineReducers({
      pullWorkout: withSessionReset(pullWorkoutReducer),
      pullUserFood: withSessionReset(pullUserFoodReducer),
    }),
  });
}

test("Dashboard chart Redux caches mark hasFetched on empty 404/204 responses", async (t) => {
  await t.test("pullWorkouts treats 404 as empty array and sets hasFetched true", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => ({
      status: 404,
      ok: false,
      statusText: "Not Found",
      text: async () => JSON.stringify({ error: "No workouts found" }),
    });

    try {
      const testStore = createCacheTestStore();
      assert.strictEqual(selectWorkoutsHasFetched(testStore.getState()), false);

      await testStore.dispatch(pullWorkouts()).unwrap();

      const state = testStore.getState();
      assert.deepStrictEqual(state.pullWorkout.workouts, []);
      assert.strictEqual(state.pullWorkout.loading, false);
      assert.strictEqual(state.pullWorkout.error, null);
      assert.strictEqual(selectWorkoutsHasFetched(state), true);

      testStore.dispatch(resetAppSession());
      assert.strictEqual(selectWorkoutsHasFetched(testStore.getState()), false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  await t.test("pullUserFood treats 404 as empty array and sets hasFetched true", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => ({
      status: 404,
      ok: false,
      statusText: "Not Found",
      text: async () => JSON.stringify({ error: "No foods found" }),
    });

    try {
      const testStore = createCacheTestStore();
      assert.strictEqual(selectFoodHasFetched(testStore.getState()), false);

      await testStore.dispatch(pullUserFood()).unwrap();

      const state = testStore.getState();
      assert.deepStrictEqual(state.pullUserFood.food, []);
      assert.strictEqual(state.pullUserFood.loading, false);
      assert.strictEqual(state.pullUserFood.error, null);
      assert.strictEqual(selectFoodHasFetched(state), true);

      testStore.dispatch(resetAppSession());
      assert.strictEqual(selectFoodHasFetched(testStore.getState()), false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

test("Dashboard chart components guard auto-fetch with hasFetched instead of empty array length", () => {
  const workoutChartSource = fs.readFileSync(
    path.join(__dirname, "../src/HistoryPRs/WorkoutChart.jsx"),
    "utf8"
  );
  const todayFoodChartSource = fs.readFileSync(
    path.join(__dirname, "../src/Food/TodayFoodChart.jsx"),
    "utf8"
  );

  assert.ok(workoutChartSource.includes("state.pullWorkout?.hasFetched"));
  assert.ok(
    workoutChartSource.includes(
      "if (!propWorkouts && userId && !reduxHasFetched && !reduxLoading)"
    )
  );
  assert.ok(
    workoutChartSource.includes(
      "[dispatch, propWorkouts, userId, reduxHasFetched, reduxLoading]"
    )
  );
  assert.ok(!workoutChartSource.includes("reduxWorkouts.length === 0"));

  assert.ok(todayFoodChartSource.includes("state.pullUserFood?.hasFetched"));
  assert.ok(
    todayFoodChartSource.includes(
      "if (userId && !foodHasFetched && !foodLoading)"
    )
  );
  assert.ok(
    todayFoodChartSource.includes(
      "[dispatch, userId, foodHasFetched, foodLoading]"
    )
  );
});
