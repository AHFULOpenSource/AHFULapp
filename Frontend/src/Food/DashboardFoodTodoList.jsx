import React, { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { DashboardFoodTodoItem } from "./DashboardFoodTodoItem";
import { selectFood } from "./PullUserFoodSlice.js";

export function DashboardFoodTodoList() {
  const foods = useSelector(selectFood);

  return (
    <div className="ahful-todo-list">
      <h3 className="ahful-todo-title">Recent Foods</h3>
      {foods.length === 0 ? (
        <div className="ahful-todo-empty">No foods logged yet</div>
      ) : (
        <div className="ahful-todo-items">
          {foods.map((food) => (
            <DashboardFoodTodoItem key={food._id} food={food} />
          ))}
        </div>
      )}
      <div className="ahful-todo-footer">
        <Link to="/FoodLog" className="ahful-view-more-link">View More →</Link>
      </div>
    </div>
  );
}
