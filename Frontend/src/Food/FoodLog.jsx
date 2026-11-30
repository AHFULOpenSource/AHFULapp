//@author Jonathan Torrence & AuGust Ringelstetter
//updated 8/2/2026

import React, {useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import "./FoodLog.css";
import DateNavigation from "../Calendar/DateNavigation";
import { selectSelectedDateOrToday } from "../Calendar/CalendarSlicer";
import { toLocalDateString } from "../Calendar/UseCalendar";
import {
  toggleFoodFavorite,
  searchUSDAFoods,
  createFood,
  fetchFoodById,
  updateFood as updateFoodAPI,
  deleteFood
} from "../Food/QueryFunctions-Food";
import { GetFirebaseUser } from "../Auth/GetFirebaseUser.js";
import {
  selectNormalizedFood,
  selectFoodLoading,
  selectFoodError,
  addFood,
  updateFood as updateFoodCache,
  removeFood as removeFoodCache,
} from "./PullUserFoodSlice.js";



export function FoodLog() {
    const dispatch = useDispatch();
    const { user, loading: authLoading } = GetFirebaseUser();
    const userID = useSelector((state) => state.setting.user_id);


    //Define Variables for Date Range Filtering based off of the Current Selected Date on the Calendar.
    const selectedDate = useSelector(selectSelectedDateOrToday);
    const [year, month, day] = selectedDate.split("-").map(Number);
    const startOfDay = new Date(year, month - 1, day); // month is 0-indexed    //Start of currently selected Week
    const weekStart = new Date(startOfDay);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    //End of currently selected Week
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 7);


    const foods = useSelector(selectNormalizedFood);   // replaces normalizeFood + local `foods` state
    const foodsLoading = useSelector(selectFoodLoading);
    const foodsError = useSelector(selectFoodError);
    const [foodName, setFoodName] = useState("");
    const [calories, setCalories] = useState("");
    const [servings, setServings] = useState("1");
    const [mealType, setMealType] = useState("Lunch");
    const [errors, setErrors] = useState("");
    const [timePeriod, setTimePeriod] = useState("daily");
    const [searchTerm, setSearchTerm] = useState("");
    const [macroCarbs, setMacroCarbs] = useState("");
    const [macroFat, setMacroFat] = useState("");
    const [macroProtein, setMacroProtein] = useState("");
    const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

    // USDA Food Search States
    const [usda_searchInput, setUsda_searchInput] = useState("");
    const [usda_searchResults, setUsda_searchResults] = useState([]);
    const [usda_searching, setUsda_searching] = useState(false);
    const [showUsda_dropdown, setShowUsda_dropdown] = useState(false);
    const [usda_searchTimeout, setUsda_searchTimeout] = useState(null);
    const [selectedUSDAFood, setSelectedUSDAFood] = useState(null);

    // USDA Food Search - with debouncing
    const searchUSDAFoodsWrapper = async (query) => {
        if (!query || query.length < 2) {
            setUsda_searchResults([]);
            setShowUsda_dropdown(false);
            return;
        }

        setUsda_searching(true);
        const { data, error } = await searchUSDAFoods(query);
        if (error) {
            console.error("USDA Search error:", error);
            setUsda_searchResults([]);
        } else {
            setUsda_searchResults(data);
            setShowUsda_dropdown(true);
        }
        setUsda_searching(false);
    };

    // Handle USDA Search Input with Debouncing
    const handleUsda_searchInputChange = (value) => {
        setUsda_searchInput(value);

        // Clear previous timeout
        if (usda_searchTimeout) {
            clearTimeout(usda_searchTimeout);
        }

        // Set new timeout to debounce search
        const newTimeout = setTimeout(() => {
            searchUSDAFoodsWrapper(value);
        }, 500);

        setUsda_searchTimeout(newTimeout);
    };

    // Select a USDA Food and populate the form
    const selectUSDAFood = (food) => {
        setFoodName(food.name || "");
        if (food.calories != null) {
            setCalories(Math.round(food.calories).toString());
        } else {
            setCalories("");
        }
        setSelectedUSDAFood(food);
        setMacroCarbs(food.carbs != null ? String(food.carbs) : "");
        setMacroFat(food.fat != null ? String(food.fat) : "");
        setMacroProtein(food.protein != null ? String(food.protein) : "");
        setServings("1");
        setUsda_searchInput("");
        setUsda_searchResults([]);
        setShowUsda_dropdown(false);
    };

    const foodsInPeriod = foods.filter((food) => {
        const foodDate = food.loggedAt;

        if (timePeriod === "daily") {
            const selectedStart = new Date(selectedDate);
            const selectedEnd = new Date(selectedStart);
            selectedEnd.setDate(selectedEnd.getDate() + 1);
            return foodDate >= selectedStart && foodDate < selectedEnd;
        }

        if (timePeriod === "weekly") {
            return foodDate >= weekStart && foodDate < weekEnd;
        }

        if (timePeriod === "monthly") {
            return (
                foodDate.getFullYear() === startOfDay.getFullYear() &&
                foodDate.getMonth() === startOfDay.getMonth()
            );
        }

        if (timePeriod === "yearly") {
            return foodDate.getFullYear() === startOfDay.getFullYear();
        }

        return true;
    });

    // Apply search only within the selected date range
    const filteredFoods = foodsInPeriod.filter((food) =>
        food.name.toLowerCase().includes(searchTerm.toLowerCase()) &&
        (!showFavoritesOnly || food.favorite)
    );

    const [editingId, setEditingId] = useState(null);
    const [editFood, setEditFood] = useState(null);

    const addFoodFromPage = async (e) => {
        e.preventDefault();
        setErrors("");

        if(!foodName.trim()) {
            setErrors("Please enter a food name");
            return;
        }

        if (!calories.trim() || parseInt(calories) <= 0) {
            setErrors("Please enter a valid calorie amount");
            return;
        }

        if (parseInt(servings) <= 0) {
            setErrors("Please enter a valid number of servings");
            return;
        }

        // Validate macros — must be non-negative if provided
        if (macroCarbs !== "" && parseFloat(macroCarbs) < 0) {
            setErrors("Carbs cannot be negative");
            return;
        }
        if (macroFat !== "" && parseFloat(macroFat) < 0) {
            setErrors("Fat cannot be negative");
            return;
        }
        if (macroProtein !== "" && parseFloat(macroProtein) < 0) {
            setErrors("Protein cannot be negative");
            return;
        }

        // If editing, call update instead
        if (editingId) {
            await saveEdit();
            return;
        }

        try {
            const payload = {
                name: foodName,
                calories: parseInt(calories),
                servings: parseInt(servings),
                type: mealType,
                carbs: macroCarbs !== "" ? parseFloat(macroCarbs) : null,
                fat: macroFat !== "" ? parseFloat(macroFat) : null,
                protein: macroProtein !== "" ? parseFloat(macroProtein) : null,
                fdcId: selectedUSDAFood?.fdcId ?? null,
                servingSize: selectedUSDAFood?.servingSize ?? null,
                servingUnit: selectedUSDAFood?.servingUnit ?? null,
            };

            const { data: createResult, error: createError } = await createFood(payload);
            if (createError) {
                setErrors(createError);
                return;
            }

            // IMPORTANT: dispatch the server's response, not the local payload.
            // The server assigns _id and time — without them, the item fails the
            // date-range filter below (Invalid Date never matches a range) and
            // silently doesn't appear, even though it's correctly in Redux state.
            const { data: newDoc, error: fetchError } = await fetchFoodById(createResult.food_id);

            if (createResult && !fetchError && newDoc) {
                dispatch(addFood(newDoc));
            }
        } catch (err) {
            setErrors("Network error — could not add food");
            console.error(err);
            return;
        }

        setFoodName("");
        setCalories("");
        setServings("1");
        setMealType("Lunch");
        setMacroCarbs("");
        setMacroFat("");
        setMacroProtein("");
        setSelectedUSDAFood(null);
    };

    const removeFood = async (id) => {
        const { error } = await deleteFood(id);
        if (error) {
            console.error("Failed to delete food:", error);
            return;
        }
        dispatch(removeFoodCache(id));
    };

    const toggleFavorite = async (id) => {
        const { data, error } = await toggleFoodFavorite(id);
        if (!error && data) {
            dispatch(updateFoodCache(data));
        } else {
            console.error("Failed to toggle favorite:", error);
        }
    };

    const startEdit = (food) => {
        setEditingId(food.id);
        setEditFood({...food});
        setFoodName(food.name);
        setCalories(String(food.calories));
        setServings(String(food.servings));
        setMealType(food.mealType);
        setMacroCarbs(food.carbs != null ? String(food.carbs) : "");
        setMacroFat(food.fat != null ? String(food.fat) : "");
        setMacroProtein(food.protein != null ? String(food.protein) : "");
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditFood(null);
        setFoodName("");
        setCalories("");
        setServings("1");
        setMealType("Lunch");
        setMacroCarbs("");
        setMacroFat("");
        setMacroProtein("");
        setSelectedUSDAFood(null);
    };

    const saveEdit = async () => {
        const payload = {
            name: foodName,
            calories: parseInt(calories),
            servings: parseInt(servings),
            type: mealType,
            carbs: macroCarbs !== "" ? parseFloat(macroCarbs) : null,
            fat: macroFat !== "" ? parseFloat(macroFat) : null,
            protein: macroProtein !== "" ? parseFloat(macroProtein) : null,
            fdcId: editFood?.fdcId ?? null,
            servingSize: editFood?.servingSize ?? null,
            servingUnit: editFood?.servingUnit ?? null,
        };

        const { data: updated, error } = await updateFoodAPI(editingId, payload);
        if (error) {
            setErrors(error);
            return;
        }
        if (updated) {
            dispatch(updateFoodCache(updated));
        }
        cancelEdit();
    };

    const periodTotalCalories = filteredFoods.reduce((sum, food) => sum + food.totalCalories, 0);

    // Sum macros — only count foods that actually have the field (non-null)
    const periodTotalCarbs = filteredFoods.reduce((sum, food) => sum + (food.carbs != null ? food.carbs * food.servings : 0), 0);
    const periodTotalFat = filteredFoods.reduce((sum, food) => sum + (food.fat != null ? food.fat * food.servings : 0), 0);
    const periodTotalProtein = filteredFoods.reduce((sum, food) => sum + (food.protein != null ? food.protein * food.servings : 0), 0);
    const hasMacroData = filteredFoods.some((food) => food.carbs != null || food.fat != null || food.protein != null);



    const rangeLabel = (() => {

        if (timePeriod === "daily") {
            return selectedDate;
        }

        if (timePeriod === "weekly") {
            const endInclusive = new Date(weekEnd);
            endInclusive.setDate(endInclusive.getDate() -1 );
            
            return `${weekStart.toLocaleString('en-US').slice(0, 10)} - ${endInclusive.toLocaleString('en-US').slice(0, 10)}`;
        }

        if (timePeriod === "monthly") {
            return `${startOfDay.getMonth()}-${startOfDay.getFullYear()}`;
        }

        return `${startOfDay.getFullYear()}`;
    })();

    // Group foods by meal type
    const groupedFoods = () => {
        const meals = ["Breakfast", "Lunch", "Dinner", "Snack"];
        const grouped = {};

        meals.forEach(meal => {
            grouped[meal] = filteredFoods.filter(food => food.mealType === meal);
        });

        return grouped;
    };

    const mealGroups = groupedFoods();
    return (
        <div className="food-log-container">
            <h1>Food Log</h1>

            <div className="food-log-content">


                {/* Add Food Form -------------------------------------------- */}
                <div className="add-food-section">
                    <h2>Log New Food</h2>
                    <form onSubmit={addFoodFromPage} className="food-form">
                        {/* USDA Food Search */}
                        <div className="form-group usda-search-container">
                            <label htmlFor="usdaSearch">Search USDA Database (Optional)</label>
                            <div className="usda-search-wrapper">
                                <input
                                    id="usdaSearch"
                                    type="text"
                                    placeholder="Search USDA foods... (e.g., 'Apple', 'Chicken Breast')"
                                    value={usda_searchInput}
                                    onChange={(e) => handleUsda_searchInputChange(e.target.value)}
                                    onFocus={() => usda_searchResults.length > 0 && setShowUsda_dropdown(true)}
                                    className="usda-search-input"
                                />
                                {usda_searching && <span className="search-spinner">🔍 Searching...</span>}
                            </div>

                            {/* USDA Search Results Dropdown */}
                            {showUsda_dropdown && usda_searchResults.length > 0 && (
                                <ul className="usda-dropdown-list">
                                    {usda_searchResults.map((food, idx) => (
                                        <li key={idx} className="usda-dropdown-item" onClick={() => selectUSDAFood(food)}>
                                            <div className="food-item-name">{food.name}</div>
                                            {food.calories !== null && (
                                                <div className="food-item-detail">
                                                    Serving Size: {food.servingSize && ` (${food.servingSize}${food.servingUnit || ""})`} 
                                                    <br />
                                                    {Math.round(food.calories)} calories
                                                    <br />
                                                    {food.carbs != null ? `Carbs: ${food.carbs}g , ` : ""}{food.fat != null ? `Fat: ${food.fat}g , ` : ""}{food.protein != null ? `Protein: ${food.protein}g` : ""}

                                                </div>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <p className="usda-info-text">💡 Search above to auto-populate food info from USDA FoodData Central, or enter manually below</p>
                        </div>

                        <div className="form-group">
                            <label htmlFor="foodName"> Food Name </label>
                            <input
                                id="foodName"
                                type="text"
                                placeholder="e.g., Apple, Chicken Breast"
                                value={foodName}
                                onChange={(e) => setFoodName(e.target.value)}
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="calories"> Calories per Serving </label>
                            <input
                                id="calories"
                                type="number"
                                placeholder="e.g., 95"
                                value={calories}
                                onChange={(e) => setCalories(e.target.value)}
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="servings"> Servings </label>
                            <input
                                id="servings"
                                type="number"
                                placeholder="1"
                                min="1"
                                value={servings}
                                onChange={(e) => setServings(e.target.value)}
                            />
                        </div>
                        {/* Macro Nutrients (optional) */}
                        <div className="form-group macros-group">
                            <label>Macros per Serving <span className="macro-optional">(optional)</span></label>
                            <div className="macros-row">
                                <div className="macro-input-wrapper">
                                    <label htmlFor="macroCarbs" className="macro-label">Carbs (g)</label>
                                    <input
                                        id="macroCarbs"
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        placeholder="0"
                                        value={macroCarbs}
                                        onChange={(e) => setMacroCarbs(e.target.value)}
                                    />
                                </div>
                                <div className="macro-input-wrapper">
                                    <label htmlFor="macroFat" className="macro-label">Fat (g)</label>
                                    <input
                                        id="macroFat"
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        placeholder="0"
                                        value={macroFat}
                                        onChange={(e) => setMacroFat(e.target.value)}
                                    />
                                </div>
                                <div className="macro-input-wrapper">
                                    <label htmlFor="macroProtein" className="macro-label">Protein (g)</label>
                                    <input
                                        id="macroProtein"
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        placeholder="0"
                                        value={macroProtein}
                                        onChange={(e) => setMacroProtein(e.target.value)}
                                    />
                                </div>
                            </div>
                        </div>
                        {errors && <div className="error-message">{errors}</div>}
                        <div className="form-group">
                            <label htmlFor="mealType">Meal Category</label>
                            <select
                                id="mealType"
                                value={mealType}
                                onChange={(e) => setMealType(e.target.value)}
                                className="meal-select"
                                >
                                <option value="Breakfast">Breakfast</option>
                                <option value="Lunch">Lunch</option>
                                <option value="Dinner">Dinner</option>
                                <option value="Snack">Snack</option>
                            </select>
                        </div>
                        <button type="submit" className="btn-add">
                            {editingId ? "Update Food" : "Add Food"}
                        </button>
                        {editingId && <button type="button" className="btn-cancel" onClick={cancelEdit}>Cancel</button>}
                    </form>
                </div>



               {/* Time Period Selector -------------------------------------------- */}
               <div className="time-period-selector">
                <button
                    className={`period-btn ${timePeriod === 'daily' ? 'active' : ''}`}
                    onClick={() => setTimePeriod('daily')}
                >
                    Daily
                </button>
                <button
                    className={`period-btn ${timePeriod === 'weekly' ? 'active' : ''}`}
                    onClick={() => setTimePeriod('weekly')}
                >
                    Weekly
                </button>
                <button
                    className={`period-btn ${timePeriod === 'monthly' ? 'active' : ''}`}
                    onClick={() => setTimePeriod('monthly')}
                >
                    Monthly
                </button>
                <button
                    className={`period-btn ${timePeriod === 'yearly' ? 'active' : ''}`}
                    onClick={() => setTimePeriod('yearly')}
                >
                    Yearly
                </button>
                <button
                    className={`favorite-filter-btn ${showFavoritesOnly ? 'active' : ''}`}
                    onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                    title="Show favorites only"
                >
                    {showFavoritesOnly ? '⭐ Favorites' : '☆ All'}
                </button>
               </div>

                <DateNavigation />

                {/* Nutrition Summary -------------------------------------------- */}
                <div className="daily-summary">
                    <h2>
                        {timePeriod === 'daily' && 'Daily Summary'}
                        {timePeriod === 'weekly' && 'Weekly Summary'}
                        {timePeriod === 'monthly' && 'Monthly Summary'}
                        {timePeriod === 'yearly' && 'Yearly Summary'}
                    </h2>

                    <div className="calorie-totals">
                      <div className="total-display">
                        <span className="label">Total Calories:</span>
                        <span className="value">
                            {periodTotalCalories}
                        </span>
                      </div>
                    </div>

                    {hasMacroData && (
                        <div className="macro-totals-row">
                            <div className="macro-total-item">
                                <span className="macro-total-label">Carbs</span>
                                <span className="macro-total-value">{Math.round(periodTotalCarbs)}g</span>
                            </div>
                            <div className="macro-total-item">
                                <span className="macro-total-label">Fat</span>
                                <span className="macro-total-value">{Math.round(periodTotalFat)}g</span>
                            </div>
                            <div className="macro-total-item">
                                <span className="macro-total-label">Protein</span>
                                <span className="macro-total-value">{Math.round(periodTotalProtein)}g</span>
                            </div>
                        </div>
                    )}

                    </div>
                    <div className="food-count">
                        <span className="label">Items Logged:</span>
                        <span className="value">{filteredFoods.length}</span>
                    </div>
                </div>



        {/* Logged Foods List */}
        <div className="logged-foods-section">
            <div className="search-box">
                <input
                    type="text"
                    placeholder="Search foods..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                />
            </div>
            <h2>{rangeLabel} Logged Foods</h2>
            {filteredFoods.length === 0 ? (
                <p className="empty-message">No foods logged for this date range yet. Try another day or add a food item.</p>
            ) : (
                <div className="foods-list">
                    {["Breakfast", "Lunch", "Dinner", "Snack"].map((meal) => (
                        mealGroups[meal].length > 0 && (
                        <div key={meal} className="meal-section">
                            <h3 className="meal-header">{meal}</h3>
                            <div className="meal-items">
                            {mealGroups[meal].map((food) => (
                                <div key={food.id} className="food-item">
                                    <div className="food-details">
                                        <h3>{food.name}</h3>
                                        <p className="food-meta">
                                            {food.servings} serving{food.servings > 1 ? "s" : ""} x {food.calories} cal/serving
                                        </p>
                                        {(food.carbs != null || food.fat != null || food.protein != null) && (
                                            <p className="food-macros">
                                                {food.carbs != null && <span>Carbs: {food.carbs}g</span>}
                                                {food.fat != null && <span> Fat: {food.fat}g</span>}
                                                {food.protein != null && <span> Protein: {food.protein}g</span>}
                                            </p>
                                        )}
                                        {food.servingSize != null && (
                                            <p className="food-serving">Serving: {food.servingSize}{food.servingUnit || ""}</p>
                                        )}
                                    </div>
                            <div className="food-info">
                                <span className="calories-badge">{food.totalCalories} cal</span>
                                <span className="time-badge">{food.timestamp}</span>
                            </div>
                            <button
                                className="btn-favorite"
                                onClick={() => toggleFavorite(food.id)}
                                title={food.favorite ? "Remove from favorites" : "Add to favorites"}
                            >
                                {food.favorite ? '⭐' : '☆'}
                            </button>
                            <button
                                className="btn-edit"
                                onClick={() => startEdit(food)}
                            >
                                Edit
                            </button>
                            <button
                                className="btn-remove"
                                onClick={() => removeFood(food.id)}
                            >
                                X
                            </button>
                        </div>))}
                    </div>
                </div>)))}
            </div>)}
        </div>
     </div>
    );
}