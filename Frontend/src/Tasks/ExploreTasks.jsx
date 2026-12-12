import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import "./ExploreTasks.css";
import { updateTask, toggleTaskFavorite } from "./QueryFunctions-Tasks";
import { API_BASE_URL } from "../ApiConfig.js";

export function ExploreTasks() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  // Form state
  const [taskName, setTaskName] = useState("");
  const [taskNote, setTaskNote] = useState("");
  const [taskDueDateTime, setTaskDueDateTime] = useState("");
  const [formError, setFormError] = useState("");

  // Recurrence state
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceType, setRecurrenceType] = useState("daily"); // daily, weekly, monthly, yearly
  const [recurrenceEndDate, setRecurrenceEndDate] = useState("");

  const userId = useSelector((state) => state.setting.user_id);

  const fetchTasks = async () => {
    setLoading(true);
    setError(null);
    try {
      if (!userId) {
        throw new Error("User ID not found. Please log in to view your tasks.");
      }

      const res = await fetch(`${API_BASE_URL}/AHFULtasks/user/${userId}`, {credentials: "include"});

      if (!res.ok) {
        let bodyText = "";
        try {
          bodyText = await res.text();
        } catch (e) {}
        throw new Error(`Server returned ${res.status} ${res.statusText} ${bodyText}`);
      }

      const data = await res.json();
      const sorted = (Array.isArray(data) ? data : [])
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setTasks(sorted);
    } catch (err) {
      console.error("Failed to fetch tasks:", err);
      const friendly = err && err.name ? `${err.name}: ${err.message}` : String(err);
      setError(friendly || "Unknown error");
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  const createTask = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!taskName.trim()) {
      setFormError("Task name is required");
      return;
    }

    if (!userId) {
      setFormError("You must be logged in to create a task");
      return;
    }

    // Convert datetime-local to Unix timestamp
    let dueTime = null;
    if (taskDueDateTime) {
      const dateObj = new Date(taskDueDateTime);
      dueTime = Math.floor(dateObj.getTime() / 1000);
    }

    // Convert recurrence end date to Unix timestamp
    let recEndTime = null;
    if (isRecurring && recurrenceEndDate) {
      const endDateObj = new Date(recurrenceEndDate);
      recEndTime = Math.floor(endDateObj.getTime() / 1000);
    }

    try {
      const res = await fetch(`${API_BASE_URL}/AHFULtasks/create/${userId}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: taskName,
          note: taskNote,
          dueTime: dueTime,
          recurring: isRecurring,
          recurrenceType: isRecurring ? recurrenceType : null,
          recurrenceEndDate: recEndTime
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setFormError(errData.error || "Failed to create task");
        return;
      }

      // Clear form and refresh task list
      setTaskName("");
      setTaskNote("");
      setTaskDueDateTime("");
      setIsRecurring(false);
      setRecurrenceType("daily");
      setRecurrenceEndDate("");
      fetchTasks();
    } catch (err) {
      setFormError("Network error - could not create task");
      console.error(err);
    }
  };

  const toggleTaskCompletion = async (taskId, currentCompleted) => {
    const newCompleted = !currentCompleted;
    const result = await updateTask(taskId, { completed: newCompleted });
    if (result.success) {
      setTasks(tasks.map(t =>
        t._id === taskId ? { ...t, completed: newCompleted } : t
      ));
    } else {
      console.error("Failed to update task:", result.error);
    }
  };

  const handleToggleFavorite = async (taskId) => {
    const { data, error } = await toggleTaskFavorite(taskId);
    if (!error) {
      setTasks(tasks.map(t =>
        t._id === taskId ? { ...t, favorite: !t.favorite } : t
      ));
    } else {
      console.error("Failed to toggle favorite:", error);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [userId]);

  // Helper to format due date display
  const formatDueDate = (dueTime) => {
    if (!dueTime || dueTime === 0) return "No due date";
    try {
      return new Date(dueTime * 1000).toLocaleString();
    } catch {
      return "Invalid date";
    }
  };

  return (
    <div className="tasks-root">
      <header className="tasks-header">
        <h1>Explore Tasks</h1>
        <div className="tasks-header-controls">
          <button type="button" onClick={fetchTasks} disabled={loading} className="ahful-btn ahful-btn-success">
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </header>

      {/* Create Task Form */}
      {userId && (
        <div className="ahful-card tasks-add-section">
          <h2>Create New Task</h2>
          <form onSubmit={createTask} className="ahful-form">
            <div className="ahful-form-group">
              <label className="ahful-label" htmlFor="taskName">Task Name</label>
              <input
                id="taskName"
                className="ahful-input"
                type="text"
                value={taskName}
                onChange={(e) => setTaskName(e.target.value)}
                placeholder="e.g., Morning Workout"
              />
            </div>
            <div className="ahful-form-group">
              <label className="ahful-label" htmlFor="taskNote">Note (optional)</label>
              <textarea
                id="taskNote"
                className="ahful-textarea"
                value={taskNote}
                onChange={(e) => setTaskNote(e.target.value)}
                placeholder="Additional details..."
                rows={2}
              />
            </div>
            <div className="ahful-form-group">
              <label className="ahful-label" htmlFor="taskDueDateTime">Due Date (optional)</label>
              <input
                id="taskDueDateTime"
                className="ahful-input"
                type="datetime-local"
                value={taskDueDateTime}
                onChange={(e) => setTaskDueDateTime(e.target.value)}
              />
            </div>

            {/* Recurring Task Options */}
            <div className="ahful-form-group">
              <label className="tasks-checkbox-label" htmlFor="isRecurring">
                <input
                  id="isRecurring"
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                />
                <span>Make this a repeating task</span>
              </label>
            </div>

            {isRecurring && (
              <>
                <div className="ahful-form-group">
                  <label className="ahful-label" htmlFor="recurrenceType">Repeat</label>
                  <select
                    id="recurrenceType"
                    className="ahful-select"
                    value={recurrenceType}
                    onChange={(e) => setRecurrenceType(e.target.value)}
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <div className="ahful-form-group">
                  <label className="ahful-label" htmlFor="recurrenceEndDate">End Date (optional)</label>
                  <input
                    id="recurrenceEndDate"
                    className="ahful-input"
                    type="date"
                    value={recurrenceEndDate}
                    onChange={(e) => setRecurrenceEndDate(e.target.value)}
                  />
                </div>
              </>
            )}

            {formError && <div className="ahful-alert-error">{formError}</div>}
            <button type="submit" className="ahful-btn ahful-btn-primary tasks-submit-btn">Create Task</button>
          </form>
        </div>
      )}

      <div className="tasks-content">
        <div className="tasks-main-col">
          {error && <div className="ahful-alert-error">Error: {error}</div>}

          {!error && (
            <>
              <div className="tasks-filter-section">
                <button
                  type="button"
                  className={`tasks-filter-btn ${showFavoritesOnly ? 'active' : ''}`}
                  onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                  title="Show favorites only"
                >
                  {showFavoritesOnly ? '⭐ Favorites' : '☆ All'}
                </button>
              </div>
              <div className="tasks-list">
                {loading && tasks.length === 0 ? (
                  <div className="ahful-empty-state">Loading tasks…</div>
                ) : (showFavoritesOnly ? tasks.filter(t => t.favorite) : tasks).length === 0 ? (
                  <div className="ahful-empty-state">
                    {showFavoritesOnly ? "No favorite tasks. Star a task to add it here!" : "No tasks found. Create a task to see it here!"}
                  </div>
                ) : (
                  (showFavoritesOnly ? tasks.filter(t => t.favorite) : tasks).map((task, idx) => {
                    const key = task.id || task._id || task.name || `task-${idx}`;
                    return (
                      <div key={key} className={`tasks-item ${task.completed ? 'tasks-item-completed' : ''}`}>
                        <div className="tasks-item-main">
                          <button
                            type="button"
                            className="tasks-complete-btn"
                            onClick={() => toggleTaskCompletion(task._id, task.completed)}
                            title={task.completed ? "Mark as incomplete" : "Mark as complete"}
                          >
                            {task.completed ? "✅" : "❌"}
                          </button>
                          <button
                            type="button"
                            className="tasks-favorite-btn"
                            onClick={() => handleToggleFavorite(task._id)}
                            title={task.favorite ? "Remove from favorites" : "Add to favorites"}
                          >
                            {task.favorite ? "⭐" : "☆"}
                          </button>
                          <div className={`tasks-name ${task.completed ? 'tasks-completed-title' : ''}`}>
                            {task.name || "Untitled Task"}
                          </div>
                          <div className="tasks-meta">
                            {task.note && <span>{task.note}</span>}
                            {task.recurring && <span className="tasks-recurring-badge">🔄 {task.recurrenceType || "Repeating"}</span>}
                            {task.dueTime !== undefined && (
                              <span> • Due: {formatDueDate(task.dueTime)}</span>
                            )}
                          </div>
                        </div>
                        <div className="tasks-timestamps">
                          Created: {task.created_at ? new Date(task.created_at).toLocaleString() : "Unknown"}
                          {task.updated_at && ` • Updated: ${new Date(task.updated_at).toLocaleString()}`}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
