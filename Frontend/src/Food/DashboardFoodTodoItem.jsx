export function DashboardFoodTodoItem({ food }) {
  const formatDate = (timestamp) => {
    if (!timestamp) return "";
    return new Date(timestamp * 1000).toLocaleDateString();
  };

  const totalCalories = ((food.calories) || 0) * (food.servings || 1);

  return (
    <div className="ahful-todo-item">
      <div className="ahful-todo-item-main">
        <span className="ahful-todo-item-title">{food.name || "Untitled Food"}</span>
        <span className="ahful-todo-item-meta">{food.type || ""}</span>
      </div>
      <div className="ahful-todo-item-sub">
        <span>{Math.round(totalCalories)} cal</span>
        <span className="ahful-todo-item-date">{formatDate(food.time)}</span>
      </div>
    </div>
  );
}
