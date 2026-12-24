import React, { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import "./FavoritesHub.css";
import { createWorkout, toggleWorkoutFavorite } from "../QueryFunctions";
import { getWorkoutFavorites} from "./QueryFunctions-Favorties.js";
import { toggleTaskFavorite, getTaskFavorites } from "../Tasks/QueryFunctions-Tasks";
import { getFoodFavorites, toggleFoodFavorite, createFood } from "../Food/QueryFunctions-Food";
import { GetFirebaseUser } from "../Auth/GetFirebaseUser.js";
import { API_BASE_URL } from "../ApiConfig.js";

export function FavoritesHub() {
  const { user, loading: authLoading } = GetFirebaseUser();
  const userId = useSelector((state) => state.setting.user_id);
  const [activeTab, setActiveTab] = useState("foods"); // foods, workouts, tasks

  const [favoriteFoods, setFavoriteFoods] = useState([]);
  const [favoriteWorkouts, setFavoriteWorkouts] = useState([]);
  const [favoriteTasks, setFavoriteTasks] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [addedToday, setAddedToday] = useState(new Set()); // Track items added today

  // Check if an item was added today
  const wasAddedToday = (itemId) => {
    const storageKey = `favorite_add_${itemId}`;
    const lastAddedDate = localStorage.getItem(storageKey);
    if (!lastAddedDate) return false;

    const lastAdded = new Date(lastAddedDate);
    const today = new Date();
    return (
      lastAdded.getFullYear() === today.getFullYear() &&
      lastAdded.getMonth() === today.getMonth() &&
      lastAdded.getDate() === today.getDate()
    );
  };

  // Mark an item as added today
  const markAsAddedToday = (itemId) => {
    const storageKey = `favorite_add_${itemId}`;
    localStorage.setItem(storageKey, new Date().toISOString());
    setAddedToday((prev) => new Set([...prev, itemId]));
  };

  // Load all items added today on mount
  useEffect(() => {
    const todayAdded = new Set();
    const allFavoriteIds = [
      ...favoriteFoods.map((f) => f._id),
      ...favoriteWorkouts.map((w) => w._id),
      ...favoriteTasks.map((t) => t._id),
    ];
    allFavoriteIds.forEach((id) => {
      if (wasAddedToday(id)) {
        todayAdded.add(id);
      }
    });
    setAddedToday(todayAdded);
  }, [favoriteFoods, favoriteWorkouts, favoriteTasks]);


  useEffect(() => {
    if (!userId) return;
    fetchFavorites();
  }, [userId]);

  const fetchFavorites = async () => {
    setLoading(true);
    setError(null);
    try {
      const [foodRes, workoutRes, taskRes] = await Promise.all([
        getFoodFavorites(userId),
        getWorkoutFavorites(userId),
        getTaskFavorites(userId),
      ]);

      if (foodRes.data) {
        setFavoriteFoods(Array.isArray(foodRes.data) ? foodRes.data : []);
      }
      if (workoutRes.data) {
        setFavoriteWorkouts(Array.isArray(workoutRes.data) ? workoutRes.data : []);
      }
      if (taskRes.data) {
        setFavoriteTasks(Array.isArray(taskRes.data) ? taskRes.data : []);
      }
    } catch (err) {
      console.error("Error fetching favorites:", err);
      setError("Failed to load favorites");
    } finally {
      setLoading(false);
    }
  };

  const addFavoriteFoodToLog = async (food) => {
    // Check if already added today
    if (wasAddedToday(food._id)) {
      alert("You've already added this food today. Come back tomorrow! 🚫");
      return;
    }

    try {
      const { error } = await createFood({
        name: food.name,
        calories: food.calories,
        servings: food.servings,
        type: food.type,
        carbs: food.carbs ?? null,
        fat: food.fat ?? null,
        protein: food.protein ?? null,
        fdcId: food.fdcId ?? null,
        servingSize: food.servingSize ?? null,
        servingUnit: food.servingUnit ?? null,
      });

      if (!error) {
        markAsAddedToday(food._id);
        alert(`✅ Added "${food.name}" to today's food log!`);
      } else {
        alert("Failed to add food");
      }
    } catch (err) {
      console.error("Error adding food:", err);
      alert("Error adding food to log");
    }
  };

  const addFavoriteWorkoutToToday = async (workout) => {
    // Check if already added today
    if (wasAddedToday(workout._id)) {
      alert("You've already added this workout today. Come back tomorrow! 🚫");
      return;
    }

    try {
      const now = Math.floor(Date.now() / 1000);
      const res = await fetch(`${API_BASE_URL}/AHFULworkouts/create`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${workout.title} (from favorites)`,
          startTime: now,
          endTime: now,
          gymId: workout.gymId || null,
          exercises: workout.exercises || [],
          template: false,
        }),
      });

      if (res.ok) {
        markAsAddedToday(workout._id);
        alert(`✅ Added "${workout.title}" to today's workouts!`);
      } else {
        alert("Failed to add workout");
      }
    } catch (err) {
      console.error("Error adding workout:", err);
      alert("Error adding workout");
    }
  };

  const addFavoriteTaskToList = async (task) => {
    // Check if already added today
    if (wasAddedToday(task._id)) {
      alert("You've already added this task today. Come back tomorrow! 🚫");
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/AHFULtasks/create/${userId}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: task.name,
          note: task.note,
          dueTime: Math.floor(Date.now() / 1000) + 86400, // Due tomorrow
          recurring: task.recurring || false,
          recurrenceType: task.recurrenceType || null,
          recurrenceEndDate: task.recurrenceEndDate || null,
        }),
      });

      if (res.ok) {
        markAsAddedToday(task._id);
        alert(`✅ Added "${task.name}" to your tasks!`);
      } else {
        alert("Failed to add task");
      }
    } catch (err) {
      console.error("Error adding task:", err);
      alert("Error adding task");
    }
  };

  const removeFavoriteFood = async (foodId) => {
    try {
      const { data, error } = await toggleFoodFavorite(foodId);
      if (error) {
        alert(`Failed to remove favorite: ${error}`);
      } else {
        setFavoriteFoods(favoriteFoods.filter(f => f._id !== foodId));
        alert("✅ Removed from favorites!");
      }
    } catch (err) {
      console.error("Error removing favorite:", err);
      alert("Error removing favorite");
    }
  };

  const removeFavoriteWorkout = async (workoutId) => {
    try {
      const { data, error } = await toggleWorkoutFavorite(workoutId);
      if (error) {
        alert(`Failed to remove favorite: ${error}`);
      } else {
        setFavoriteWorkouts(favoriteWorkouts.filter(w => w._id !== workoutId));
        alert("✅ Removed from favorites!");
      }
    } catch (err) {
      console.error("Error removing favorite:", err);
      alert("Error removing favorite");
    }
  };

  const removeFavoriteTask = async (taskId) => {
    try {
      const { data, error } = await toggleTaskFavorite(taskId);
      if (error) {
        alert(`Failed to remove favorite: ${error}`);
      } else {
        setFavoriteTasks(favoriteTasks.filter(t => t._id !== taskId));
        alert("✅ Removed from favorites!");
      }
    } catch (err) {
      console.error("Error removing favorite:", err);
      alert("Error removing favorite");
    }
  };

  return (
    <div className="fav-hub">
      <div className="fav-header">
        <h1>Favorites Hub</h1>
        <button className="fav-refresh-btn" onClick={fetchFavorites} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && <div className="ahful-alert-error">{error}</div>}

      <div className="fav-tabs">
        <button
          className={`fav-tab-btn ${activeTab === "foods" ? "fav-active" : ""}`}
          onClick={() => setActiveTab("foods")}
        >
          🍎 Foods ({favoriteFoods.length})
        </button>
        <button
          className={`fav-tab-btn ${activeTab === "workouts" ? "fav-active" : ""}`}
          onClick={() => setActiveTab("workouts")}
        >
          💪 Workouts ({favoriteWorkouts.length})
        </button>
        <button
          className={`fav-tab-btn ${activeTab === "tasks" ? "fav-active" : ""}`}
          onClick={() => setActiveTab("tasks")}
        >
          ✓ Tasks ({favoriteTasks.length})
        </button>
      </div>

      <div className="fav-content">
        {/* Foods Tab */}
        {activeTab === "foods" && (
          <div className="fav-tab-content">
            {favoriteFoods.length === 0 ? (
              <div className="fav-empty-state">
                <p>No favorite foods yet</p>
                <small>Star foods from your food log to add them here</small>
              </div>
            ) : (
              <div className="fav-list">
                {favoriteFoods.map((food) => (
                  <div key={food._id} className="fav-item">
                    <div className="fav-info">
                      <h3>{food.name}</h3>
                      <p className="fav-food-meta">
                        {(food.calories)} cal/serving × {food.servings} servings = {Math.round(food.calories * food.servings)} cal
                      </p>
                      <span className="fav-food-type">{food.type}</span>
                    </div>
                    <div className="fav-button-group">
                      <button
                        className="fav-quick-add-btn"
                        onClick={() => addFavoriteFoodToLog(food)}
                        disabled={addedToday.has(food._id)}
                        title={addedToday.has(food._id) ? "Already added today" : "Add this food to today's log"}
                      >
                        {addedToday.has(food._id) ? "✓ Added Today" : "+ Add Today"}
                      </button>
                      <button
                        className="fav-remove-btn"
                        onClick={() => removeFavoriteFood(food._id)}
                        title="Remove from favorites"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Workouts Tab */}
        {activeTab === "workouts" && (
          <div className="fav-tab-content">
            {favoriteWorkouts.length === 0 ? (
              <div className="fav-empty-state">
                <p>No favorite workouts yet</p>
                <small>Star workouts from your workout logger to add them here</small>
              </div>
            ) : (
              <div className="fav-list">
                {favoriteWorkouts.map((workout) => (
                  <div key={workout._id} className="fav-item">
                    <div className="fav-info">
                      <h3>{workout.title}</h3>
                      {workout.exercises && Array.isArray(workout.exercises) && (
                        <p className="fav-exercise-count">
                          {workout.exercises.length} exercise{workout.exercises.length !== 1 ? "s" : ""}
                        </p>
                      )}
                    </div>
                    <div className="fav-button-group">
                      <button
                        className="fav-quick-add-btn"
                        onClick={() => addFavoriteWorkoutToToday(workout)}
                        disabled={addedToday.has(workout._id)}
                        title={addedToday.has(workout._id) ? "Already added today" : "Add this workout to today"}
                      >
                        {addedToday.has(workout._id) ? "✓ Added Today" : "+ Add Today"}
                      </button>
                      <button
                        className="fav-remove-btn"
                        onClick={() => removeFavoriteWorkout(workout._id)}
                        title="Remove from favorites"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tasks Tab */}
        {activeTab === "tasks" && (
          <div className="fav-tab-content">
            {favoriteTasks.length === 0 ? (
              <div className="fav-empty-state">
                <p>No favorite tasks yet</p>
                <small>Star tasks from your task list to add them here</small>
              </div>
            ) : (
              <div className="fav-list">
                {favoriteTasks.map((task) => (
                  <div key={task._id} className="fav-item">
                    <div className="fav-info">
                      <h3>{task.name}</h3>
                      {task.note && <p className="fav-task-note">{task.note}</p>}
                      {task.recurring && (
                        <span className="fav-recurring-badge">🔄 Repeats {task.recurrenceType}</span>
                      )}
                    </div>
                    <div className="fav-button-group">
                      <button
                        className="fav-quick-add-btn"
                        onClick={() => addFavoriteTaskToList(task)}
                        disabled={addedToday.has(task._id)}
                        title={addedToday.has(task._id) ? "Already added today" : "Add this task to your list"}
                      >
                        {addedToday.has(task._id) ? "✓ Added Today" : "+ Add"}
                      </button>
                      <button
                        className="fav-remove-btn"
                        onClick={() => removeFavoriteTask(task._id)}
                        title="Remove from favorites"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
