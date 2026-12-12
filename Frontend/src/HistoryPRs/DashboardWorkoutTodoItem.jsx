export function DashboardWorkoutTodoItem({ workout }) {
  const formatDate = (timestamp) => {
    if (!timestamp) return "";
    return new Date(timestamp * 1000).toLocaleDateString();
  };

  return (
    <div className="ahful-todo-item">
      <div className="ahful-todo-item-main">
        <span className="ahful-todo-item-title">{workout.title || "Untitled Workout"}</span>
        <span className="ahful-todo-item-date">{formatDate(workout.startTime)}</span>
      </div>
      {workout.endTime && (
        <div className="ahful-todo-item-meta">
          Duration: {Math.round((workout.endTime - workout.startTime) / 60)} min
        </div>
      )}
    </div>
  );
}
