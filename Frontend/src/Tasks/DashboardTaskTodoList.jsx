import React, { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { DashboardTaskTodoItem } from "./DashboardTaskTodoItem";
import { updateTask, toggleTaskFavorite } from "./QueryFunctions-Tasks";
import { API_BASE_URL } from "../ApiConfig.js";

export function DashboardTaskTodoList() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const userId = useSelector((state) => state.setting.user_id);


  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    const fetchTasks = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/AHFULtasks/user/${userId}`, {credentials: "include"});
        if (res.ok) {
          const data = await res.json();
          const sorted = (Array.isArray(data) ? data : [])
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .slice(0, 15);
          setTasks(sorted);
        }
      } catch (err) {
        console.error("Failed to fetch tasks:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchTasks();
  }, [userId]);

  const handleToggleComplete = async (taskId, currentCompleted) => {
    const newCompleted = !currentCompleted;
    const result = await updateTask(taskId, { completed: newCompleted });
    if (result.success) {
      setTasks(tasks.map(t => 
        t._id === taskId ? { ...t, completed: newCompleted } : t
      ));
    }
  };

  const handleToggleFavorite = async (taskId) => {
    const { data, error } = await toggleTaskFavorite(taskId);
    if (!error) {
      setTasks(tasks.map(t =>
        t._id === taskId ? { ...t, favorite: !t.favorite } : t
      ));
    }
  };

  if (loading) {
    return (
      <div className="ahful-todo-list">
        <h3 className="ahful-todo-title">Tasks</h3>
        <div className="ahful-todo-loading">Loading...</div>
      </div>
    );
  }

  return (
    <div className="ahful-todo-list">
      <h3 className="ahful-todo-title">Tasks</h3>
      {tasks.length === 0 ? (
        <div className="ahful-todo-empty">No tasks yet</div>
      ) : (
        <div className="ahful-todo-items">
          {tasks.map((task) => (
            <DashboardTaskTodoItem 
              key={task._id} 
              task={task}
              onToggleComplete={handleToggleComplete}
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </div>
      )}
      <div className="ahful-todo-footer">
        <Link to="/ExploreTasks" className="ahful-view-more-link">View More →</Link>
      </div>
    </div>
  );
}
