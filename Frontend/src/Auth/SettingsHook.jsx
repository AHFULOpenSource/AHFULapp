import { useState, useRef, useEffect } from "react";

function DropdownRow({ label, options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="auth-setting-row">
      <span className="auth-setting-label">{label}</span>

      <div className="auth-setting-control" ref={ref}>
        <button
          type="button"
          className={`auth-setting-action auth-dropdown-trigger ${open ? "open" : ""}`}
          onClick={() => setOpen(!open)}
        >
          <span>{value || "Select"}</span>
          <span className="auth-dropdown-arrow">▾</span>
        </button>

        {open && (
          <div className="auth-dropdown-menu">
            {options.map((opt) => (
              <div
                key={opt}
                className={`auth-dropdown-item ${value === opt ? "selected" : ""}`}
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
              >
                {opt}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ActionRow({ label, buttonText, onClick }) {
  return (
    <div className="auth-setting-row">
      <span className="auth-setting-label">{label}</span>

      <div className="auth-setting-control">
        <button type="button" className="auth-setting-action" onClick={onClick}>
          {buttonText}
        </button>
      </div>
    </div>
  );
}

export { DropdownRow, ActionRow };
