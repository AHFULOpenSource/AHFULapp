import React, { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import "./Dashboard.css";
import { DashboardFoodTodoList } from "../Food/DashboardFoodTodoList";
import { DashboardWorkoutTodoList } from "../HistoryPRs/DashboardWorkoutTodoList";
import { DashboardTaskTodoList } from "../Tasks/DashboardTaskTodoList";
import { WorkoutChart } from "../HistoryPRs/WorkoutChart";
import { TodayFoodChart } from "../Food/TodayFoodChart";
import { Calendar } from "../Calendar/Calendar.jsx";
import { StreakCounter } from "./StreakCounter";
import { auth } from "../firebase.js";
import { GetFirebaseUser } from "../Auth/GetFirebaseUser.js";
import { API_BASE_URL } from "../ApiConfig.js";

export function Dashboard() {
  const [workoutStreak, setWorkoutStreak] = useState({
    streak: 0,
    loading: true,
  });
  const [foodStreak, setFoodStreak] = useState({ streak: 0, loading: true });
  const { user, loading: authLoading } = GetFirebaseUser();
  const userID = useSelector((state) => state.setting.user_id);

  useEffect(() => {
    if (userID) {
      const fetchStreaks = async () => {
        try {
          const [workoutRes, foodRes] = await Promise.all([
            fetch(`${API_BASE_URL}/AHFULworkouts/streak/${userID}`, {credentials: "include"}),
            fetch(`${API_BASE_URL}/AHFULfoods/streak/${userID}`, {credentials: "include"}),
          ]);

          const workoutData = await workoutRes.json();
          const foodData = await foodRes.json();

          setWorkoutStreak({ streak: workoutData.streak || 0, loading: false });
          setFoodStreak({ streak: foodData.streak || 0, loading: false });
        } catch (error) {
          console.error("Error fetching streaks:", error);
          setWorkoutStreak({ streak: 0, loading: false });
          setFoodStreak({ streak: 0, loading: false });
        }
      };
      fetchStreaks();
    }
  }, [userID]);

  return (
    <div className="dash-internal">
      <div className="dash-grid">
        <div className="dash-main-content">
          <div className="dash-widget dash-widget-streaks">
            <div className="dash-streaks-wrapper">
              <StreakCounter
                count={workoutStreak.streak}
                type="workout"
                loading={workoutStreak.loading}
              />
              <StreakCounter
                count={foodStreak.streak}
                type="food"
                loading={foodStreak.loading}
              />
            </div>
          </div>

          <div className="dash-widget dash-widget-calendar">
            <Calendar />
          </div>

          <div className="dash-tasks-subrow">
            <div className="dash-widget dash-widget-food-todo">
              <DashboardFoodTodoList />
            </div>
            <div className="dash-widget dash-widget-workout-todo">
              <DashboardWorkoutTodoList />
            </div>
          </div>

          <div className="dash-widget dash-widget-tasks">
            <DashboardTaskTodoList />
          </div>
        </div>

        <div className="dash-side-content">
          <div className="dash-widget dash-widget-food-chart">
            <TodayFoodChart />
          </div>
          <div className="dash-widget dash-widget-workout-chart">
            <WorkoutChart defaultWeeks={6} />
          </div>
        </div>
      </div>
    </div>
  );
}
