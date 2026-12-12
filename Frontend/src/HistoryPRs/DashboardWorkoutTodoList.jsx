import React, { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { DashboardWorkoutTodoItem } from "./DashboardWorkoutTodoItem";
import { selectWorkouts } from "../WorkoutLogger/PullWorkoutSlice.js";

export function DashboardWorkoutTodoList() {
  const workouts = useSelector(selectWorkouts);

  return (
    <div className="ahful-todo-list">
      <h3 className="ahful-todo-title">Recent Workouts</h3>
      {workouts.length === 0 ? (
        <div className="ahful-todo-empty">No workouts yet</div>
      ) : (
        <div className="ahful-todo-items">
          {workouts.map((workout) => (
            <DashboardWorkoutTodoItem key={workout._id} workout={workout} />
          ))}
        </div>
      )}
      <div className="ahful-todo-footer">
        <Link to="/WorkoutLogger" className="ahful-view-more-link">View More →</Link>
      </div>
    </div>
  );
}
