import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import "./ExercisesCard.css";
import { createExercise, getDefaultNewExercise } from "./QueryFunctions-Exercises.js";
import { pullExercises } from "./PullExercise.jsx";
import {
  loadBodyParts,
  loadEquipment,
  loadTargetMuscles,
} from "../WorkoutLogger/QueryFunctions-WorkoutLogger.js";

export function ExercisesCard({ AddSelectedExercises = () => {} }) {
  const cachedExercises = useSelector((state) => state.pullExercise?.exercises);

  const [exerciseName, setExerciseName] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedExercises, setSelectedExercises] = useState([]);
  const [showNewExerciseModal, setShowNewExerciseModal] = useState(false);

  const [equipmentOptions, setEquipmentOptions] = useState([]);
  const [equipmentError, setEquipmentError] = useState(null);
  const [bodyPartOptions, setBodyPartOptions] = useState([]);
  const [bodyPartError, setBodyPartError] = useState(null);
  const [muscleOptions, setMuscleOptions] = useState([]);
  const [muscleError, setMuscleError] = useState(null);
  const [newExercise, setNewExercise] = useState(getDefaultNewExercise());
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [gifLoadFailed, setGifLoadFailed] = useState(false);

  useEffect(() => {
    let mounted = true;

    (async () => {
      const res = await loadEquipment();
      if (!mounted) return;
      if (res?.data) setEquipmentOptions(res.data);
      if (res?.error) setEquipmentError(res.error);
    })();

    (async () => {
      const res = await loadBodyParts();
      if (!mounted) return;
      if (res?.data) setBodyPartOptions(res.data);
      if (res?.error) setBodyPartError(res.error);
    })();

    (async () => {
      const res = await loadTargetMuscles();
      if (!mounted) return;
      if (res?.data) setMuscleOptions(res.data);
      if (res?.error) setMuscleError(res.error);
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const resetNewExercise = () => setNewExercise(getDefaultNewExercise());

  const openNewExerciseModal = () => {
    resetNewExercise();
    setShowNewExerciseModal(true);
  };

  const closeNewExerciseModal = () => {
    setShowNewExerciseModal(false);
  };

  const exitOnEnter = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.target.blur();
    }
  };

  const handleMultiSelectChange = (e, field) => {
    const values = Array.from(e.target.selectedOptions, (option) => option.value);
    setNewExercise((prev) => ({ ...prev, [field]: values }));
  };

  const handleSearch = () => {
    setSearchTerm(exerciseName.trim());
  };

  const filteredExercises = (Array.isArray(cachedExercises) ? cachedExercises : []).filter(
    (exercise) => {
      if (!exercise) return false;
      if (!searchTerm) return true;
      const name = exercise.name || "";
      return name.toLowerCase().includes(searchTerm.toLowerCase());
    },
  );

  const isSelected = (exerciseId) =>
    selectedExercises.some((exercise) => exercise?._id === exerciseId);

  const toggleExerciseSelection = (exercise) => {
    if (!exercise?._id) return;

    setSelectedExercises((prev) => {
      if (prev.some((item) => item._id === exercise._id)) {
        return prev.filter((item) => item._id !== exercise._id);
      }
      return [...prev, exercise];
    });
  };

  const handleAddSelectedExercises = async () => {
    if (selectedExercises.length === 0) return;

    await Promise.resolve(AddSelectedExercises([...selectedExercises]));
    setSelectedExercises([]);
    setExerciseName("");
    setSearchTerm("");
  };

  const handleNewExerciseSave = async (e) => {
    e.preventDefault();

    if (!newExercise.name.trim()) {
      alert("Please enter a name for the exercise");
      return;
    }

    setIsSaving(true);
    try {
      const result = await createExercise(newExercise);

      if (result.error) {
        alert(`Failed to save exercise: ${result.error}`);
        return;
      }

      await pullExercises();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
      closeNewExerciseModal();
      resetNewExercise();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="execar-column">
      <div className="ahful-card execar-card">
        <div className="execar-form">
          <div className="execar-dropdown-wrapper">
            <div className="execar-search-row">
              <input
                type="text"
                className="ahful-input"
                placeholder="Search exercises..."
                value={exerciseName}
                onChange={(e) => setExerciseName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleSearch();
                    exitOnEnter(e);
                  }
                }}
              />

              <button
                type="button"
                className="ahful-btn ahful-btn-primary"
                onClick={handleSearch}
              >
                Search
              </button>
            </div>

            <div className="execar-instructions">
              Click an exercise to select it
            </div>

            <div className="execar-dropdown">
              {filteredExercises.length === 0 && (
                <div className="execar-dropdown-item">No exercises found</div>
              )}
              {filteredExercises.map((exercise, index) => {
                const selected = isSelected(exercise._id);

                return (
                  <div
                    key={exercise._id || `${exercise.name}-${index}`}
                    className={`execar-dropdown-item ${selected ? "selected" : ""}`}
                    onClick={() => toggleExerciseSelection(exercise)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        toggleExerciseSelection(exercise);
                      }
                    }}
                  >
                    <span>{exercise.name || "Unnamed Exercise"}</span>
                    {selected && <span className="execar-check">✓</span>}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="execar-pending-list">
            {selectedExercises.map((exercise) => (
              <div key={exercise._id} className="execar-pending-item">
                <span>{exercise.name || "Unnamed Exercise"}</span>
                <button
                  type="button"
                  className="execar-remove-btn"
                  onClick={() =>
                    setSelectedExercises((prev) =>
                      prev.filter((item) => item._id !== exercise._id),
                    )
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="execar-add-btn-row">
            <button
              className="ahful-btn ahful-btn-primary"
              type="button"
              onClick={handleAddSelectedExercises}
              disabled={selectedExercises.length === 0}
            >
              Add Selected Exercises
            </button>
            <button
              className="ahful-btn ahful-btn-secondary"
              type="button"
              onClick={openNewExerciseModal}
            >
              Add New Exercise
            </button>
          </div>
        </div>
      </div>

      {saveSuccess && (
        <div className="execar-toast-success">
          Exercise saved successfully!
        </div>
      )}

      {showNewExerciseModal && (
        <div className="ahful-modal-overlay" onClick={closeNewExerciseModal}>
          <form
            className="ahful-modal-content ahful-form"
            onClick={(event) => event.stopPropagation()}
            onSubmit={handleNewExerciseSave}
          >
            <div className="ahful-modal-header">
              <h3 className="execar-modal-title">Add New Exercise</h3>
              <button
                type="button"
                className="ahful-modal-close"
                onClick={closeNewExerciseModal}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="ahful-form-group">
              <label className="ahful-label">Name</label>
              <input
                type="text"
                className="ahful-input"
                value={newExercise.name}
                onChange={(event) =>
                  setNewExercise((prev) => ({ ...prev, name: event.target.value }))
                }
                onKeyDown={exitOnEnter}
              />
            </div>

            <div className="ahful-form-group">
              <label className="ahful-label">
                GIF URL (optional)
              </label>
              <input
                type="text"
                className="ahful-input"
                value={newExercise.gifUrl}
                onChange={(event) => {
                  setGifLoadFailed(false);
                  setNewExercise((prev) => ({ ...prev, gifUrl: event.target.value }));
                }}
                placeholder="https://..."
                onKeyDown={exitOnEnter}
              />
              {newExercise.gifUrl && newExercise.gifUrl.startsWith("http") && !gifLoadFailed && (
                <div className="execar-gif-preview-wrap">
                  <img
                    src={newExercise.gifUrl}
                    alt="GIF Preview"
                    className="execar-gif-preview"
                    onError={() => setGifLoadFailed(true)}
                  />
                </div>
              )}
            </div>

            <div className="ahful-form-group">
              <label className="ahful-label">
                Target Muscles
              </label>
              {muscleError && (
                <div className="ahful-alert-error">{muscleError}</div>
              )}
              <select
                multiple
                className="ahful-select"
                value={newExercise.targetMuscles}
                onChange={(event) => handleMultiSelectChange(event, "targetMuscles")}
              >
                {(muscleOptions || []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ahful-form-group">
              <label className="ahful-label">Body Parts</label>
              {bodyPartError && (
                <div className="ahful-alert-error">
                  {bodyPartError}
                </div>
              )}
              <select
                multiple
                className="ahful-select"
                value={newExercise.bodyParts}
                onChange={(event) => handleMultiSelectChange(event, "bodyParts")}
              >
                {(bodyPartOptions || []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ahful-form-group">
              <label className="ahful-label">Equipment</label>
              {equipmentError && (
                <div className="ahful-alert-error">
                  {equipmentError}
                </div>
              )}
              <select
                multiple
                className="ahful-select"
                value={newExercise.equipments}
                onChange={(event) => handleMultiSelectChange(event, "equipments")}
              >
                {(equipmentOptions || []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ahful-form-group">
              <label className="ahful-label">
                Instructions
              </label>
              <textarea
                className="ahful-textarea"
                value={newExercise.instructions}
                onChange={(event) =>
                  setNewExercise((prev) => ({ ...prev, instructions: event.target.value }))
                }
              />
            </div>

            <div className="ahful-modal-actions">
              <button type="button" className="ahful-btn ahful-btn-secondary" onClick={closeNewExerciseModal}>
                Cancel
              </button>
              <button type="submit" className="ahful-btn ahful-btn-primary" disabled={isSaving}>
                {isSaving ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
