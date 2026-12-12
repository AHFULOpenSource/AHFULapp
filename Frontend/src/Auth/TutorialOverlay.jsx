import { useEffect, useRef } from 'react';
import './TutorialOverlay.css';

export function TutorialOverlay({ step, totalSteps, title, message, highlightSelector, onNext, onSkip, onComplete }) {
  const highlightRef = useRef(null);

  useEffect(() => {
    // Apply highlight for the provided selector whenever highlightSelector or step changes
    if (highlightRef.current) {
      // remove previous highlight
      highlightRef.current.classList.remove('auth-tutorial-highlight');
      highlightRef.current = null;
    }

    if (highlightSelector) {
      const element = document.querySelector(highlightSelector);
      if (element) {
        element.classList.add('auth-tutorial-highlight');
        highlightRef.current = element;
      }
    }

    return () => {
      if (highlightRef.current) {
        highlightRef.current.classList.remove('auth-tutorial-highlight');
        highlightRef.current = null;
      }
    };
  }, [highlightSelector, step]);

  const isLastStep = step === totalSteps - 1;
  const rawPct = totalSteps > 0 ? ((step + 1) / totalSteps) * 100 : 0;
  const progressBucket = Math.min(100, Math.max(0, Math.round(rawPct / 5) * 5));

  return (
    <div className="auth-tutorial-overlay">
      <div className="auth-tutorial-progress-bar">
        <div className={`auth-tutorial-progress-fill auth-tutorial-w-${progressBucket}`} />
      </div>
      <div className="auth-tutorial-tooltip">
        <div className="auth-tutorial-step-indicator">
          Step {step + 1} of {totalSteps}
        </div>
        <h3 className="auth-tutorial-title">{title}</h3>
        <p className="auth-tutorial-message">{message}</p>
        <div className="auth-tutorial-buttons">
          <button type="button" className="ahful-btn ahful-btn-ghost" onClick={onSkip}>
            Skip Tutorial
          </button>
          <button type="button" className="ahful-btn ahful-btn-success" onClick={isLastStep ? onComplete : onNext}>
            {isLastStep ? 'Finish' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
