import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { applyActionCode } from "firebase/auth";
import { auth } from "../firebase.js";
import { GetFirebaseUser } from "./GetFirebaseUser.js";
import { refreshAndCompleteVerification } from "./CompleteBackendLogin.js";
import "./Auth.css";

/**
 * Handles Firebase email verification landings for both custom action URLs
 * (?mode=verifyEmail&oobCode=...) and hosted redirect returns (?status=success).
 */
export function VerifyEmail() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, loading: authLoading } = GetFirebaseUser();

  const mode = params.get("mode");
  const oobCode = params.get("oobCode");
  const statusParam = params.get("status");
  const messageParam = params.get("message");

  const [state, setState] = useState({
    phase: "processing", // "processing" | "verified" | "error"
    message: "",
  });

  useEffect(() => {
    if (mode && mode !== "verifyEmail" && oobCode) {
      // Forward non-verification Firebase auth actions (such as resetPassword)
      // to Firebase Hosting's hosted action handler on the custom domain.
      window.location.replace(`/__/auth/action${window.location.search}`);
      return;
    }

    if (authLoading) {
      return;
    }

    let cancelled = false;

    async function processVerification() {
      if (statusParam === "error") {
        if (!cancelled) {
          setState({
            phase: "error",
            message: messageParam || "Your verification link may be invalid or expired.",
          });
        }
        return;
      }

      try {
        if (mode === "verifyEmail" && oobCode) {
          await applyActionCode(auth, oobCode);
        } else if (statusParam !== "success") {
          if (!cancelled) {
            setState({
              phase: "error",
              message: "Invalid or incomplete email verification link.",
            });
          }
          return;
        }

        const activeUser = user || auth.currentUser;
        if (activeUser) {
          const synced = await refreshAndCompleteVerification(
            activeUser,
            dispatch,
            navigate
          );
          if (synced) {
            return;
          }
        }

        if (!cancelled) {
          setState({
            phase: "verified",
            message:
              "Your email has been verified. Return to your original tab or sign in below to continue.",
          });
        }
      } catch (error) {
        if (!cancelled) {
          setState({
            phase: "error",
            message:
              error?.message || "Your verification link may be invalid or expired.",
          });
        }
      }
    }

    processVerification();

    return () => {
      cancelled = true;
    };
  }, [
    mode,
    oobCode,
    statusParam,
    messageParam,
    authLoading,
    user,
    dispatch,
    navigate,
  ]);

  return (
    <div className="auth-email-verification-page">
      <div className="auth-verification-card">
        {state.phase === "processing" && (
          <>
            <span className="auth-verification-eyebrow">Verifying</span>
            <h1>Confirming your email...</h1>
            <p className="auth-verification-subtitle">
              Please wait a moment while we verify your email and unlock your account.
            </p>
          </>
        )}

        {state.phase === "verified" && (
          <>
            <span className="auth-verification-eyebrow">Email Verified</span>
            <h1>Email verified successfully!</h1>
            <p className="auth-verification-subtitle">{state.message}</p>
            <div className="auth-verification-actions">
              <button
                type="button"
                className="auth-login-button"
                onClick={() => navigate(user || auth.currentUser ? "/Dashboard" : "/")}
              >
                {user || auth.currentUser ? "Continue to Dashboard" : "Continue to Sign In"}
              </button>
            </div>
          </>
        )}

        {state.phase === "error" && (
          <>
            <span className="auth-verification-eyebrow">Verification Failed</span>
            <h1>Verification link expired or invalid</h1>
            <div className="auth-verification-status error">{state.message}</div>
            <div className="auth-verification-actions">
              <button
                type="button"
                className="auth-login-button"
                onClick={() => navigate(user || auth.currentUser ? "/NotVerified" : "/")}
              >
                {user || auth.currentUser
                  ? "Back to Verification Page"
                  : "Go to Sign In"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
