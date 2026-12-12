import { NavLink, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { updateSetting, setSettings, settingsInitialState } from "./Auth/SettingsSlice";
import { updateUserSettings } from "./Auth/QueryFunctions-Auth.js";
import { HandleAHFULSignOut } from "./Auth/HandleAHFULLogout.js";
import { auth } from "./firebase.js";

export function Header({ onMenuToggle = null, isMenuOpen = false, onNavClick = null }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useSelector((state) => state.setting?.theme || "light");
  const userID = useSelector((state) => state.setting.user_id);

  const handleThemeToggle = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    dispatch(updateSetting({ key: "theme", value: newTheme }));
    
    if (userID) {
      updateUserSettings(userID, { 
        theme: newTheme === "dark" ? "dark" : "light" 
      }).catch(err => console.error("Failed to save theme:", err));
    }
  };

  const handleLogout = async () => {
    try {
      await HandleAHFULSignOut();
      navigate("/");
    } catch (err) {
      console.error("Failed to sign out:", err);
    }
  };

  return (
    <div className="ahful-header">
      <button
        type="button"
        className={`ahful-hamburger ${isMenuOpen ? "active" : ""}`}
        onClick={onMenuToggle}
        aria-label="Toggle menu"
        aria-expanded={isMenuOpen}
      >
        <span></span>
        <span></span>
        <span></span>
      </button>
      <NavLink to="/Dashboard" className="ahful-logo" onClick={() => { if (onNavClick) onNavClick(); }}>AHFUL</NavLink>
      <div className="ahful-header-right">
        <button
          type="button"
          className="ahful-theme-toggle"
          onClick={handleThemeToggle}
          aria-label="Toggle theme"
          title={`Switch to ${theme === "light" ? "Dark" : "Light"} mode`}
        >
          {theme === "light" ? "🌙" : "☀️"}
        </button>
        <NavLink to="/Profile" className="ahful-profile-link" onClick={() => { if (onNavClick) onNavClick(); }}>Profile</NavLink>
        <button
          type="button"
          className="ahful-header-logout-btn"
          onClick={handleLogout}
          aria-label="Log out"
        >
          Logout
        </button>
      </div>
    </div>
  );
}
