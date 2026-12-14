import React from "react";
import "./StreakCounter.css";

export function StreakCounter({ count, type, loading }) {
  const icon = type === "workout" ? "🏋️" : "🍎";
  const label = type === "workout" ? "Workout Streak" : "Food Log Streak";
  const period = type === "workout" ? "days" : "days";

  if (loading) {
    return (
      <div className="dash-streak-counter dash-streak-loading">
        <div className="dash-streak-icon-loading">🏃</div>
        <div className="dash-streak-value-loading"></div>
        <div className="dash-streak-label-loading"></div>
      </div>
    );
  }

  return (
    <div className={`dash-streak-counter dash-streak-${type}`}>
      <div className="dash-streak-icon">{icon}</div>
      <div className="dash-streak-value">
        <span className="dash-streak-number">{count}</span>
        <span className="dash-streak-period">{period}</span>
      </div>
      <div className="dash-streak-label">{label}</div>
      {count > 0 && (
        <div className="dash-streak-flame">🔥</div>
      )}
    </div>
  );
}
