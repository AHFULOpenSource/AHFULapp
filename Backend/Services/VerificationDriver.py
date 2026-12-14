# Session validation, role guards, and account verification status drivers.

from datetime import datetime
from bson import ObjectId, errors as bson_errors
from firebase_admin import auth as firebaseAuth
from DataModels.UserObject import UserObject


# Handles session/role verification and admin deverification sync.
class VerificationDriver:

    @staticmethod
    def _validate_obj_id(rawId, name):
        try:
            return ObjectId(str(rawId)), None
        except (bson_errors.InvalidId, TypeError, ValueError):
            return None, f"Invalid {name} format; must be a 24-hex string"

    # Validate session cookies for users who may still be unverified.
    @staticmethod
    def confirm_user_unverified(user_id, bits):
        if not user_id:
            return None, "user_id is required"
        if not bits:
            return None, "bits is required"

        _, err = VerificationDriver._validate_obj_id(user_id, "user_id")
        if err:
            return None, err

        try:
            user = UserObject.find_by_id(user_id)
            if not user:
                return None, "User not found"
            if user["deactivated"] is True:
                return None, "Your account has been deactivated :("
            if user["magic_bits"] != bits:
                return None, "These bits don't match :("
            if datetime.now().timestamp() - user["last_login_expire"] > 0:
                return None, "These bits are too old :,("
            return user, None
        except Exception as exc:
            return None, str(exc)

    # Validate session cookies and require a verified email address.
    @staticmethod
    def confirm_user_login(user_id, bits):
        if not user_id:
            return None, "user_id is required"
        if not bits:
            return None, "bits is required"

        _, err = VerificationDriver._validate_obj_id(user_id, "user_id")
        if err:
            return None, err

        try:
            user = UserObject.find_by_id(user_id)
            if not user:
                return None, "User not found"
            if user["deactivated"] is True:
                return None, "Your account has been deactivated :("
            if user["email_verified"] is False:
                return None, "Your email has not been verified, who are you? >:["
            if user["magic_bits"] != bits:
                return None, "These bits don't match :("
            if datetime.now().timestamp() - user["last_login_expire"] > 0:
                return None, "These bits are too old :,("
            return user, None
        except Exception as exc:
            return None, str(exc)

    # Validate active login and Developer or Admin role.
    @staticmethod
    def confirm_user_developer(user_id, bits):
        user, err = VerificationDriver.confirm_user_login(user_id, bits)
        if err:
            return None, err
        if ("Admin" not in user["roles"]) and ("Developer" not in user["roles"]):
            return None, "User does not have permission"
        return user, None

    # Validate active login and Admin role.
    @staticmethod
    def confirm_user_admin(user_id, bits):
        user, err = VerificationDriver.confirm_user_login(user_id, bits)
        if err:
            return None, err
        if "Admin" not in user["roles"]:
            return None, "User does not have permission"
        return user, None

    # Validate active login and Gym Owner role.
    @staticmethod
    def confirm_user_gym_owner(user_id, bits):
        user, err = VerificationDriver.confirm_user_login(user_id, bits)
        if err:
            return None, err
        if "Gym Owner" not in user["roles"]:
            return None, "User does not have permission"
        return user, None

    # Placeholder for future Firebase Phone Auth verification flow.
    @staticmethod
    def verify_user_phone(user_id):
        # TODO(phone-verification): Collect phone numbers in onboarding/Profile and migrate
        # verification to Firebase Phone Auth (RecaptchaVerifier + SMS OTP).
        return None, (
            f"Phone verification for user {user_id} is not enabled yet; "
            "planned for Firebase Phone Auth."
        )

    # Placeholder for future Firebase Phone Auth token confirmation.
    @staticmethod
    def confirm_phone_token(token_id, token):
        # TODO(phone-verification): Replace with Firebase Phone Auth ID-token / link verification.
        _ = (token_id, token)
        return None, "Phone verification is not enabled yet; planned for Firebase Phone Auth."

    # Reset email_verified=False on Firebase Auth so future logins stay gated.
    @staticmethod
    def _sync_firebase_email_deverify(user):
        firebaseUid = user.get("firebase_id")
        if firebaseUid:
            firebaseAuth.update_user(firebaseUid, email_verified=False)
            return

        userEmail = user.get("email")
        if userEmail:
            try:
                fbUser = firebaseAuth.get_user_by_email(userEmail)
                firebaseAuth.update_user(fbUser.uid, email_verified=False)
            except firebaseAuth.UserNotFoundError:
                pass

    # Disable email or phone verification in MongoDB and sync Firebase Auth.
    @staticmethod
    def deverify_user(user_id, verificationType):
        if not user_id:
            return None, "user_id is required"

        _, err = VerificationDriver._validate_obj_id(user_id, "user_id")
        if err:
            return None, err

        user = UserObject.find_by_id(user_id)
        if not user:
            return None, "User not found"

        try:
            if verificationType == "email":
                VerificationDriver._sync_firebase_email_deverify(user)

            updatedUser = UserObject.disable_verification(user["_id"], verificationType)
            if not updatedUser:
                return None, "Error disabling verification"
            return updatedUser, None
        except ValueError as ve:
            return None, str(ve)
        except Exception as exc:
            return None, f"Failed to disable verification: {exc}"
