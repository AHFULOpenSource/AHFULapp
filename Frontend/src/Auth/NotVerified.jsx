import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { sendEmailVerification } from "firebase/auth";
import { auth } from "../firebase.js";
import { GetFirebaseUser } from "./GetFirebaseUser.js";
import {
  getVerificationActionCodeSettings,
  refreshAndCompleteVerification,
} from "./CompleteBackendLogin.js";
import { HandleAHFULSignOut } from "./HandleAHFULLogout.js";
import "./Auth.css";

const RESEND_COOLDOWN_SECONDS = 60;
const AUTO_POLL_INTERVAL_MS = 5000;

/**
 * Post-signup and unverified-session gate that keeps unverified accounts out of
 * protected features while letting users resend verification or sync automatically.
 */
export function NotVerified() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = GetFirebaseUser();

  const fromSignUp = Boolean(location.state?.fromSignUp);
  const initialEmailSent = Boolean(location.state?.initialEmailSent);
  const displayEmail = user?.email || location.state?.email || "";

  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(
    fromSignUp && initialEmailSent ? RESEND_COOLDOWN_SECONDS : 0
  );
  const [statusMessage, setStatusMessage] = useState(() => {
    if (fromSignUp && initialEmailSent) {
      return {
        type: "success",
        text: "A verification link has been sent to your email. Check your inbox or spam folder and click it to unlock AHFUL.",
      };
    }
    if (fromSignUp && !initialEmailSent) {
      return {
        type: "info",
        text: "Your account was created, but we couldn't send the email automatically. Click Resend Verification Email below.",
      };
    }
    return null;
  });

  const checkInFlightRef = useRef(false);

  const checkVerification = useCallback(
    async ({ silent = false } = {}) => {
      const targetUser = user || auth.currentUser;
      if (!targetUser || checkInFlightRef.current) {
        return;
      }

      checkInFlightRef.current = true;
      if (!silent) {
        setChecking(true);
        setStatusMessage(null);
      }

      try {
        const verified = await refreshAndCompleteVerification(
          targetUser,
          dispatch,
          navigate
        );
        if (!verified && !silent) {
          setStatusMessage({
            type: "info",
            text: "Your email is not verified yet. Open the verification link in your inbox (or spam folder), then try Continue again.",
          });
        }
      } catch (error) {
        if (!silent) {
          setStatusMessage({
            type: "error",
            text: error?.message || "Unable to refresh verification status right now.",
          });
        }
      } finally {
        checkInFlightRef.current = false;
        if (!silent) {
          setChecking(false);
        }
      }
    },
    [user, dispatch, navigate]
  );

  // Cooldown timer for Resend Verification Email
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Automatically check verification when user returns to this tab or every 5s while visible
  useEffect(() => {
    if (authLoading || !user) return;

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        checkVerification({ silent: true });
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    const pollInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        checkVerification({ silent: true });
      }
    }, AUTO_POLL_INTERVAL_MS);

    return () => {
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      clearInterval(pollInterval);
    };
  }, [authLoading, user, checkVerification]);

  const handleResendEmail = async () => {
    const targetUser = user || auth.currentUser;
    if (!targetUser || sending || cooldown > 0) return;

    setSending(true);
    setStatusMessage(null);

    try {
      await sendEmailVerification(targetUser, getVerificationActionCodeSettings());
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStatusMessage({
        type: "success",
        text: "Verification email sent! Please check your inbox or spam folder, then click the link.",
      });
    } catch (error) {
      const code = error?.code || "";
      const friendlyText =
        code === "auth/too-many-requests"
          ? "Too many verification emails requested recently. Please wait a minute before trying again."
          : error?.message || "Failed to send verification email. Please try again.";
      setStatusMessage({ type: "error", text: friendlyText });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="auth-not-verified-page">
      <div className="auth-verification-card">
        <span className="auth-verification-eyebrow">
          {fromSignUp ? "Account Created" : "Verification Required"}
        </span>
        <h1>
          {fromSignUp
            ? "Thank you for signing up to AHFUL!"
            : "Verify your email to continue"}
        </h1>
        <p className="auth-verification-subtitle">
          {fromSignUp
            ? "Your account is ready, and access to AHFUL workouts, nutrition, and social features will unlock as soon as you verify your email."
            : "Access to AHFUL features is restricted until your email address is verified."}
        </p>

        {displayEmail && (
          <div className="auth-verification-email-pill">{displayEmail}</div>
        )}

        {statusMessage && (
          <div className={`auth-verification-status ${statusMessage.type}`}>
            {statusMessage.text}
          </div>
        )}

        <div className="auth-verification-actions">
          <button
            type="button"
            className="auth-login-button"
            onClick={() => checkVerification({ silent: false })}
            disabled={checking || authLoading}
          >
            {checking ? "Checking verification..." : "I've Verified My Email — Continue"}
          </button>

          <button
            type="button"
            className="auth-login-google-button"
            onClick={handleResendEmail}
            disabled={sending || cooldown > 0 || authLoading}
          >
            {sending
              ? "Sending email..."
              : cooldown > 0
                ? `Resend Verification Email (${cooldown}s)`
                : fromSignUp && !initialEmailSent
                  ? "Send Verification Email"
                  : "Resend Verification Email"}
          </button>

          <button
            type="button"
            className="auth-verification-signout-link"
            onClick={() => HandleAHFULSignOut()}
          >
            Sign out or use a different account
          </button>
        </div>
      </div>
    </div>
  );
}
