import { auth } from "../firebase.js";
import { createUserWithEmailAndPassword, sendEmailVerification } from "firebase/auth";
import { setLoggingIn } from "./AuthSlice.js";
import {
  completeBackendLogin,
  getVerificationActionCodeSettings,
} from "./CompleteBackendLogin.js";

/**
 * Creates a user with provided email and password, sends Firebase verification email,
 * and registers their backend session.
 * @param {Function} navigate
 * @param {Function} dispatch
 * @param {string} email
 * @param {string} password
 */
export const HandleAHFULEmailSignUp = async (navigate, dispatch, email, password) => {
  dispatch(setLoggingIn(true));
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);

    let initialEmailSent = false;
    let initialEmailError = null;
    try {
      await sendEmailVerification(
        userCredential.user,
        getVerificationActionCodeSettings()
      );
      initialEmailSent = true;
    } catch (verifyErr) {
      initialEmailError = verifyErr?.code || verifyErr?.message || "send_failed";
      console.warn("Initial verification email failed to send:", verifyErr);
    }

    await completeBackendLogin(userCredential.user, dispatch, navigate, {
      unverifiedState: {
        fromSignUp: true,
        initialEmailSent,
        initialEmailError,
        email: userCredential.user.email || email,
      },
    });
    return userCredential.user;
  } catch (error) {
    console.error("Error during HandleAHFULEmailSignUp Sign up:", error);
    throw error;
  } finally {
    dispatch(setLoggingIn(false));
  }
};