import { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import "./Templates.css";
import { selectPersonalExercises } from "../HistoryPRs/PullPersonalExerciseSlice.js";
import {pullTemplates, selectTemplates} from "./PullTemplateSlice.js";
import { API_BASE_URL } from "../ApiConfig.js";


export function Templates() {

  // ─── Template States
  const [templateSearch, setTemplateSearch] = useState("");
  const [templateModal, setTemplateModal] = useState(null);
  const [exerciseNames, setExerciseNames] = useState({});

  //Redux Cache for Templates.
  const dispatch = useDispatch();
  const cachedPersonalExercises = useSelector(selectPersonalExercises);
  const templates = useSelector(selectTemplates);
  
  const exitOnEnter = (e) => {
      if (e.key === "Enter") {
          e.preventDefault();
          e.target.blur();
      }
  };

  async function handleApplyTemplate(template) {
    try {
      // Get template exercises from cache (personal exercises with template's workout_id)
      const templateExercises = cachedPersonalExercises?.filter((pe) => pe?.workout_id === template._id) || [];

      // TODO: hook this into the apply flow if needed
      setTemplateModal({
        ...template,
        exercises: template.exercises || templateExercises,
      });
    } catch (err) {
      console.error(err);
      alert("Failed to load template exercises.");
    }
  }

  const formatTemplateDate = (dateValue) => {
    if (!dateValue) return "N/A";
    const raw = dateValue?.$date ?? dateValue;
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return String(raw);
    return parsed.toLocaleString();
  };

  useEffect(() => {
    if (!templateModal?.exercises?.length) return;

    const missingIds = templateModal.exercises
      .map((exercise) => exercise?.exercise_id)
      .filter((id) => id && !exerciseNames[id]);

    if (missingIds.length === 0) return;

    const loadNames = async () => {
      const results = {};
      for (const id of missingIds) {
        try {
          const response = await fetch(
            `${API_BASE_URL}/AHFULexercises/id/${id}`,
            { credentials: "include" }
          );
          if (!response.ok) {
            results[id] = "Unknown Exercise";
            continue;
          }
          const data = await response.json();
          results[id] = data?.name || "Unknown Exercise";
        } catch (err) {
          console.error("Error fetching exercise name for", id, err);
          results[id] = "Unknown Exercise";
        }
      }

      setExerciseNames((prev) => ({ ...prev, ...results }));
    };

    loadNames();
  }, [templateModal, exerciseNames]);

    return (
      <div className="templ-root">
        <div className="ahful-card templ-card">
          <div className="templ-search-wrap">
            <input
              type="text"
              className="ahful-input"
              placeholder="Search templates..."
              value={templateSearch}
              onChange={(e) => setTemplateSearch(e.target.value)}
              onKeyDown={exitOnEnter}
            />
          </div>

          <div className="templ-instructions">
            Select a template to apply
          </div>

          <div className="templ-list">
            {templates.length === 0 && (
              <div className="ahful-empty-state">No templates found</div>
            )}

            {templates
              .filter((t) => {
                const title = t?.title ?? "";

                return title
                  .toLowerCase()
                  .includes(templateSearch.toLowerCase());
              })
              .map((t, i) => (
                <div
                  key={t._id ?? i}
                  className="templ-item"
                  onClick={() => {
                    handleApplyTemplate(t);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      handleApplyTemplate(t);
                    }
                  }}
                >
                  <span className="templ-item-title">{t.title ?? "Unnamed Template"}</span>
                  <span className="templ-item-meta">Created: {t.created_at ?? "Unknown Date"}</span>
                  <span className="templ-item-meta">Notes: {t.notes ?? "No Notes"}</span>
                </div>
              ))}
          </div>
        </div>

        {templateModal && (
          <div className="ahful-modal-overlay" onClick={() => setTemplateModal(null)}>
            <div className="ahful-modal-content templ-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="ahful-modal-header">
                <h2 className="templ-modal-title">{templateModal.title || "Untitled Template"}</h2>
                <button
                  type="button"
                  className="ahful-modal-close"
                  onClick={() => setTemplateModal(null)}
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>

              <div className="ahful-modal-body">
                <div className="templ-detail-section">
                  <label className="templ-detail-label">Template Name</label>
                  <p className="templ-detail-value">{templateModal.title || "N/A"}</p>
                </div>

                <div className="templ-detail-section">
                  <label className="templ-detail-label">Created</label>
                  <p className="templ-detail-value">
                    {formatTemplateDate(templateModal.created_at)}
                  </p>
                </div>

                <div className="templ-detail-section">
                  <label className="templ-detail-label">Notes</label>
                  <p className="templ-detail-value">{templateModal.notes || "No Notes"}</p>
                </div>

                <div className="templ-detail-section">
                  <label className="templ-detail-label">Exercises</label>
                  {templateModal.exercises?.length ? (
                    <div className="templ-exercises-list">
                      {templateModal.exercises.map((exercise, idx) => (
                        <div key={exercise.exercise_id || idx} className="templ-exercise-item">
                          <div className="templ-exercise-name">
                            {exerciseNames[exercise.exercise_id] || "Unknown Exercise"}
                          </div>
                          {exercise.weight != null && Number(exercise.weight) > 0 && (
                            <div className="templ-exercise-detail">
                              <span className="templ-exercise-detail-label">Weight:</span>{" "}
                              <span>{exercise.weight} lbs</span>
                            </div>
                          )}
                          {exercise.sets != null && Number(exercise.sets) > 0 && (
                            <div className="templ-exercise-detail">
                              <span className="templ-exercise-detail-label">Sets:</span>{" "}
                              <span>{exercise.sets}</span>
                            </div>
                          )}
                          {exercise.reps != null && Number(exercise.reps) > 0 && (
                            <div className="templ-exercise-detail">
                              <span className="templ-exercise-detail-label">Reps:</span>{" "}
                              <span>{exercise.reps}</span>
                            </div>
                          )}
                          {exercise.duration != null && Number(exercise.duration) > 0 && (
                            <div className="templ-exercise-detail">
                              <span className="templ-exercise-detail-label">Duration:</span>{" "}
                              <span>{exercise.duration}s</span>
                            </div>
                          )}
                          {exercise.distance != null && Number(exercise.distance) > 0 && (
                            <div className="templ-exercise-detail">
                              <span className="templ-exercise-detail-label">Distance:</span>{" "}
                              <span>{exercise.distance}m</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="ahful-empty-state">No exercises recorded for this template</p>
                  )}
                </div>
              </div>

              <div className="ahful-modal-actions">
                <button
                  type="button"
                  className="ahful-btn ahful-btn-primary"
                  onClick={() => handleApplyTemplate(templateModal)}
                >
                  Apply Template
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
}