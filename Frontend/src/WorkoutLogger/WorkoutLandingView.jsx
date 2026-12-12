import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar } from "../Calendar/Calendar.jsx";
import { WorkoutChart } from "../HistoryPRs/WorkoutChart.jsx";

export function WorkoutLandingView({
  selectedDate,
  dailyWorkouts = [],
  availableGyms = [],
  templates = [],
  onSelectWorkout,
  onCreateWorkout,
  onDeleteWorkout,
  onToggleFavorite,
  onStartFromTemplate,
}) {
  const navigate = useNavigate();
  const [newTitle, setNewTitle] = useState("");
  const [selectedGymId, setSelectedGymId] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateSubmit = async (e) => {
    if (e) e.preventDefault();
    if (isCreating) return;

    setIsCreating(true);
    try {
      await onCreateWorkout({
        title: newTitle.trim(),
        gym_id: selectedGymId || "000000000000000000000000",
      });
      setNewTitle("");
      setSelectedGymId("");
    } finally {
      setIsCreating(false);
    }
  };

  const formatDuration = (w) => {
    if (!w.startTime || !w.endTime || w.endTime <= w.startTime) {
      return null;
    }
    const diffMins = Math.round((w.endTime - w.startTime) / 60);
    if (diffMins < 60) return `${diffMins}m`;
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `${hours}h ${mins}m`;
  };

  return (
    <div className="worlog-landing-container">
      {/* Page Title */}
      <div className="worlog-landing-header">
        <h1>My Workouts</h1>
        <p className="worlog-landing-subtitle">
          Select a date on your calendar to view or log daily workouts.
        </p>
      </div>

      <div className="worlog-landing-columns">
        {/* Left Column: Calendar & Daily Workouts List */}
        <div className="worlog-landing-col-main">
          {/* Calendar Widget */}
          <Calendar />

          {/* Quick Create Form */}
          <div className="worlog-card worlog-quick-create-card">
            <h3>Add New Workout</h3>
            <form onSubmit={handleCreateSubmit} className="worlog-quick-create-form">
              <input
                type="text"
                id="new-workout-name-textbox"
                className="worlog-quick-create-input"
                placeholder="Enter workout name (e.g. Chest & Triceps)..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />

              <div className="worlog-quick-create-row">
                <select
                  id="select-gym-dropdown"
                  className="worlog-quick-create-select"
                  value={selectedGymId}
                  onChange={(e) => setSelectedGymId(e.target.value)}
                >
                  <option value="">No Gym / Home</option>
                  {availableGyms.map((g) => (
                    <option key={g._id} value={g._id}>
                      {g.name || g.address || "Gym"}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  id="create-new-workout-button"
                  className="worlog-quick-create-btn"
                  disabled={isCreating}
                >
                  {isCreating ? "Creating..." : "Create Workout"}
                </button>
              </div>
            </form>
          </div>

          {/* Workouts for Selected Date */}
          <div className="worlog-card worlog-workouts-list-card">
            <div className="worlog-workouts-list-header">
              <h3>Workouts for {selectedDate}</h3>
              <span className="worlog-count-badge">
                {dailyWorkouts.length} {dailyWorkouts.length === 1 ? "workout" : "workouts"}
              </span>
            </div>

            {dailyWorkouts.length === 0 ? (
              <div className="worlog-no-workouts-box">
                <p>No workouts recorded for this day.</p>
                <p className="worlog-no-workouts-sub">
                  Use the form above to start a workout, or select an existing template below.
                </p>
              </div>
            ) : (
              <div className="worlog-workouts-rows-list">
                {dailyWorkouts.map((w, idx) => {
                  const gym = availableGyms.find((g) => g._id === w.gym_id);
                  const duration = formatDuration(w);
                  return (
                    <div
                      key={w._id}
                      className="worlog-row-item"
                      onClick={() => onSelectWorkout(w)}
                    >
                      <div className="worlog-row-left">
                        <span className="worlog-index-num">#{idx + 1}</span>
                        <div className="worlog-row-info">
                          <h4 className="worlog-row-title">{w.title || `Workout #${idx + 1}`}</h4>
                          <div className="worlog-row-meta">
                            <span className="worlog-gym-tag">
                              📍 {gym?.name || "No Gym"}
                            </span>
                            {duration && (
                              <span className="worlog-duration-tag">
                                ⏱ {duration}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="worlog-row-right" onClick={(e) => e.stopPropagation()}>
                        {/* Favorite toggle */}
                        <button
                          type="button"
                          className={`worlog-row-favorite-btn ${w.favorite ? "worlog-active" : ""}`}
                          onClick={() => onToggleFavorite(w._id)}
                          title={w.favorite ? "Favorited" : "Favorite"}
                        >
                          {w.favorite ? "★" : "☆"}
                        </button>

                        {/* Open / Edit Pencil */}
                        <button
                          type="button"
                          className="worlog-row-edit-btn"
                          onClick={() => onSelectWorkout(w)}
                          title="Open Workout"
                        >
                          ✏️ Log
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          className="worlog-row-delete-btn"
                          onClick={() => {
                            if (window.confirm(`Delete "${w.title}"?`)) {
                              onDeleteWorkout(w._id);
                            }
                          }}
                          title="Delete Workout"
                        >
                          🗑
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Templates Quick-Launch & History Graph */}
        <div className="worlog-landing-col-side">
          {/* Templates Quick Start */}
          <div className="worlog-card worlog-templates-quick-card">
            <div className="worlog-templates-quick-header">
              <h3>Templates Quick Start</h3>
              <button
                type="button"
                className="worlog-templates-toggle-btn"
                onClick={() => navigate("/Templates")}
                title="Browse all workout templates"
              >
                Browse All ↗
              </button>
            </div>

            <div className="worlog-templates-chip-list">
              {templates.length === 0 ? (
                <p className="worlog-templates-empty-text">
                  No workout templates saved yet. You can save any active workout as a template!
                </p>
              ) : (
                templates.map((tpl) => (
                  <button
                    key={tpl._id}
                    type="button"
                    className="worlog-template-chip-item"
                    onClick={() => onStartFromTemplate(tpl)}
                  >
                    <span className="worlog-template-chip-title">{tpl.title || "Template"}</span>
                    <span className="worlog-template-chip-action">+ Start</span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Graph of History */}
          <div className="worlog-card worlog-graph-card-wrapper">
            <div className="worlog-graph-card-header">
              <h3>Workout History</h3>
              <span className="worlog-graph-card-desc">Weekly consistency</span>
            </div>
            <WorkoutChart defaultWeeks={6} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default WorkoutLandingView;
