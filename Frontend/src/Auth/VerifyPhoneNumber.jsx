import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import "./Auth.css";

export function VerifyPhoneNumber() {
  // ----- Verification STATE MANAGEMENT ---------------------------------------------------------------------------
  //Redux Site Wide Auth State
  const dispatch = useDispatch();
  const navigate = useNavigate();

// ----- Verification Page HTML ---------------------------------------------------------------------------
  return (
    <div className="auth-phone-verification-page">
      <div className="auth-verification-card">
        <div>
          <h1>Phone Number Verification</h1>
        </div>
        <div>
          <h3>
            Your phone number was successfully verified! You can leave this page or proceed to login
          </h3>
          <a href="/Login" className="auth-primary-cta">Log In</a>
        </div>
      </div>
    </div>
  );
}
