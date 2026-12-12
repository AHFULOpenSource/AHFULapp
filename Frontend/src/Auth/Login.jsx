import "./Auth.css";
import { useSelector, useDispatch } from "react-redux";
import { useState, useEffect } from "react";
import {useNavigate } from "react-router-dom";
import { onLoginCache } from "./OnLoginCache.jsx";
import { setSettings } from './SettingsSlice.jsx';
import { StreakCounter } from "../Dashboard/StreakCounter.jsx";
import { TOS } from "../TOS.jsx";
import {  HandleAHFULEmailSignUp } from "./HandleAHFULEmailSignUp.js";
import { HandleAHFULGoogleLogin } from "./HandleAHFULGoogleLogin.js";
import { HandleAHFULEmailLogin } from "./HandleAHFULEmailLogin.js";
import { clearSessionNotice, selectSessionNotice } from "./AuthSlice.js";


export function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const sessionNotice = useSelector(selectSessionNotice);
  const [statusText, setStatusText] = useState("");
  const [showContent, setShowContent] = useState(false);
  const [showScrollText, setShowScrollText] = useState(true);
  const [typedText, setTypedText] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);
  const [showTOS, setShowTOS] = useState(false);
  const [browser, setBrowser] = useState('');
  const scrollText = "∨ scroll down to learn more ∨";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 100);
      setShowScrollText(false);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const detectBrowser = () => {
      const ua = navigator.userAgent;
      if (ua.indexOf("Edg") !== -1 || ua.indexOf("Edge") !== -1) return "Microsoft Edge";
      if (ua.indexOf("Chrome") !== -1 && ua.indexOf("Edg") === -1) return "Google Chrome";
      if (ua.indexOf("Trident") !== -1 || ua.indexOf("MSIE") !== -1) return "Internet Explorer";
      return "Other";
    };
    setBrowser(detectBrowser());
  }, []);

  useEffect(() => {
    setShowContent(true);
    const scrollTimer = setTimeout(() => {
      setShowScrollText(true);
      let index = 0;
      const typeInterval = setInterval(() => {
        setTypedText(scrollText.slice(0, index + 1));
        index++;
        if (index >= scrollText.length) {
          clearInterval(typeInterval);
        }
      }, 50);
    }, 2000);
    return () => clearTimeout(scrollTimer);
  }, []);

  const handleTOSClick = (e) => {
    if (e.target === e.currentTarget) {
      setShowTOS(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError(null);
    dispatch(clearSessionNotice());

    try{
      const loggedInUser = await HandleAHFULEmailLogin(navigate, dispatch, email, password);
      if (loggedInUser?.emailVerified) {
        onLoginCache(); // Only warm protected caches once email is verified
      }
    }catch (error) {
      console.error('Login Login Page Failed:', error);
      setLoginError(error);
    }

  };

  const handleSignUpSubmit = async (e) => {
    e.preventDefault();
    setLoginError(null);
    dispatch(clearSessionNotice());

    try{
      await HandleAHFULEmailSignUp(navigate, dispatch, email, password);
    }catch (error) {
      console.error('Sign up on the Login Page Failed:', error);
      setLoginError(error);
    }

  };
  
  // ----- LOGIN Page HTML ---------------------------------------------------------------------------
  return (
    <div className={`auth-login-page ${isScrolled ? 'scrolled' : ''}`}>
      <div className="auth-login-background"></div>



      <div className="auth-login-top-overlay">
        <div className={`auth-login-content ${showContent ? 'fade-in' : ''}`}>
          <div className="auth-login-title">
            <div>
              <h1>AHFUL</h1>
              <div className="auth-login-subtitle">A Helpful Fitness Utilization Logger App</div>
            </div>
          </div>

          <div className="auth-login-card">
            {sessionNotice && (
              <div className="auth-session-notice-banner" role="alert">
                <span>{sessionNotice}</span>
                <button
                  type="button"
                  className="auth-session-notice-close"
                  onClick={() => dispatch(clearSessionNotice())}
                  aria-label="Dismiss session notice"
                >
                  ×
                </button>
              </div>
            )}
            <form onSubmit={handleLoginSubmit}>
              <input
                id="login-email"
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <input
                id="login-password"
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                className="auth-login-button"
                type="submit"
                disabled={!email.trim() || !password.trim()}
              >
                Login with Email
              </button>
            </form>

            <form onSubmit={handleSignUpSubmit}>
              <button
                className="auth-login-google-button"
                type="submit"
                disabled={!email.trim() || !password.trim()}
              >
                Sign Up with Email
              </button>
            </form>

            {loginError && <p className="auth-login-error">There was an error during login: {loginError.message}</p>}

            <button
              className="auth-login-google-button"
              type="button"
              onClick={async () => {
                setLoginError(null);
                dispatch(clearSessionNotice());
                try {
                  const loggedInUser = await HandleAHFULGoogleLogin(navigate, dispatch);
                  if (loggedInUser?.emailVerified) {
                    onLoginCache(); // Only warm protected caches once email is verified
                  }
                } catch (error) {
                  console.error('Sign in failed:', error);
                  setLoginError(error);
                }
              }}
            >
              Login with Gmail
            </button>
          </div>


          <div className={`auth-scroll-down-text ${showScrollText ? 'fade-in' : ''} ${isScrolled ? 'hidden' : ''}`}>
            {typedText}
          </div>
        </div>
      </div>
      <div className="auth-login-dashboard-content">
          <section className="auth-section">
            <div className="auth-section-container">
              <div className="auth-hero-eyebrow">Now in early access</div>
              <h1>Your Personal Fitness, Built for Habit, Now in One AHFUL App.</h1>
              <p>
                AHFUL unites workout & food tracking, body metrics, AI coaching, and
                a real community — turning miserable routines into amazing progress.
                We say it's AHFUL-ly effective.
              </p>
              <div className="auth-streaks-wrapper">
                <StreakCounter count={3} type="workout" loading={false} />
                <StreakCounter count={5} type="food" loading={false} />
              </div>
            </div>
          </section>
          <section id="features" className="auth-section">
            <div className="auth-section-container">
              <div className="auth-section-label">What AHFUL does</div>
              <div className="auth-section-title">
                Everything your fitness life needs
              </div>
              <div className="auth-section-grid">
                <div className="auth-section-card">
                  <div className="auth-section-icon">📊</div>
                  <div className="auth-section-name">Track & Log Anything</div>
                  <div className="auth-section-body">
                    Log sets, reps, weights, food, measurements and more.
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-icon">🎯</div>
                  <div className="auth-section-name">Habit Coach</div>
                  <div className="auth-section-body">
                    Micro-goals and reminders to keep momentum every day.
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-icon">🧠</div>
                  <div className="auth-section-name">Smart Programs</div>
                  <div className="auth-section-body">
                    Adaptive plans that respect your schedule and progress.
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-icon">🏋️</div>
                  <div className="auth-section-name">Workout Planning</div>
                  <div className="auth-section-body">
                    Plan, record, and track your fitness journey with precision.
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-icon">🤖</div>
                  <div className="auth-section-name">AI Coaching</div>
                  <div className="auth-section-body">
                    Get personalized workout and nutrition advice from our AI coach.
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-icon">📍</div>
                  <div className="auth-section-name">Gym Discovery</div>
                  <div className="auth-section-body">
                    Find gyms near you and connect with fitness professionals.
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-icon">👨‍🏫</div>
                  <div className="auth-section-name">Trainer Tools</div>
                  <div className="auth-section-body">
                    Personal trainers can manage clients and assign workouts.
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-icon">🔔</div>
                  <div className="auth-section-name">Real Time Task Notifications</div>
                  <div className="auth-section-body">
                    Stay on track with reminders and motivational alerts.
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
        <div className="auth-login-dashboard-content">
          <section className="auth-section">
            <div className="auth-section-container">
              <div className="auth-section-label">Who is it for?</div>
              <div className="auth-section-title">
                One app, every role
              </div>
              <div className="auth-section-grid">
                <div className="auth-section-card">
                  <div className="auth-section-name">Gym Member & Home Users</div>
                  <div className="auth-section-body">
                    Private tracking, habit streaks, body metrics, and a customizable dashboard for your goals.
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-name">Personal trainers</div>
                  <div className="auth-section-body">
                    Manage clients, assign workouts, schedule sessions, and track client progress — all in one place.
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-name">Gym owners</div>
                  <div className="auth-section-body">
                    Create events, publish workout calendars, and promote your gym to AHFUL's growing user base.
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
        <div className="auth-login-dashboard-content">
          <section className="auth-section">
            <div className="auth-section-container">
              <div className="auth-section-label">By the numbers</div>
              <div className="auth-section-title">
                Built to move with you
              </div>
              <div className="auth-section-grid">
                <div className="auth-section-card">
                  <div className="auth-section-name">Two Factor Verification</div>
                  <div className="auth-section-body">
                    Account security built in
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-name">User Roles</div>
                  <div className="auth-section-body">
                    Member, Trainer, Gym Owner, Gym Admins, Developers
                  </div>
                </div>
                <div className="auth-section-card">
                  <div className="auth-section-name">Always on</div>
                  <div className="auth-section-body">
                    Live notifications & reminders
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div> 
        <div className="auth-login-tos-button">
          <button type="button" onClick={() => setShowTOS(true)} className="auth-tos-link">Terms of Service</button>
        </div>
        <TOS isOpen={showTOS} onClose={() => setShowTOS(false)} />
        
    </div>
  );
}