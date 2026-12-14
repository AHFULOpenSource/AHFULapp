import "./ExploreTasks.css";

export function DashboardTaskTodoItem({ task, onToggleComplete, onToggleFavorite }) {
  const formatDate = (timestamp) => {
    if (!timestamp) return "";
    return new Date(timestamp * 1000).toLocaleDateString();
  };

  const formatDueDate = (timestamp) => {
    if (!timestamp || timestamp === 0) return "No due date";
    try {
      return new Date(timestamp * 1000).toLocaleString();
    } catch {
      return "Invalid date";
    }
  };

  return (
    <div className={`ahful-todo-item tasks-todo-item-row ${task.completed ? 'tasks-item-completed' : ''}`}>
      <button
        type="button"
        className="tasks-complete-btn"
        onClick={() => onToggleComplete && onToggleComplete(task._id, task.completed)}
        title={task.completed ? "Mark as incomplete" : "Mark as complete"}
      >
        {task.completed ? "✅" : "❌"}
      </button>
      <button
        type="button"
        className="tasks-favorite-btn"
        onClick={() => onToggleFavorite && onToggleFavorite(task._id)}
        title={task.favorite ? "Remove from favorites" : "Add to favorites"}
      >
        {task.favorite ? "⭐" : "☆"}
      </button>
      <div className="tasks-todo-item-content">
        <div className="ahful-todo-item-main">
          <span className={`ahful-todo-item-title ${task.completed ? 'tasks-completed-title' : ''}`}>
            {task.name || "Untitled Task"}
          </span>
          {task.completed && <span className="tasks-status-badge">✓</span>}
        </div>
        {task.note && (
          <div className="ahful-todo-item-meta">{task.note}</div>
        )}
        {task.recurring && (
          <div className="ahful-todo-item-meta tasks-recurring-badge">🔄 Repeats {task.recurrenceType || "daily"}</div>
        )}
        <div className="ahful-todo-item-sub">
          <span>Due: {formatDueDate(task.dueTime)}</span>
          <span className="ahful-todo-item-date">{formatDate(task.created_at)}</span>
        </div>
      </div>
    </div>
  );
}
