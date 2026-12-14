# Verification blueprint routes (admin deverification and phone verification TODO stubs).

from flask import Blueprint, request, jsonify, g
from Services.VerificationDriver import VerificationDriver
from Auth.verification import login_required_admin, login_required_unverified

verificationRouteBlueprint = Blueprint("verification", __name__, url_prefix="/AHFULverify")


# ── VERIFY phone by id (TODO: Firebase Phone Auth) ────────────────────────
@verificationRouteBlueprint.route("/verify/phone/user_id/", methods=["POST"])
@login_required_unverified
def verify_phone_by_user_id():
    # Placeholder endpoint for future Firebase Phone Auth verification.
    # TODO(phone-verification): Implement Firebase Phone Auth once phone numbers are collected.
    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    userId = data.get("user_id")
    if (userId != g.user_id) and (g.role != "Developer") and (g.role != "Admin"):
        return jsonify({"error": "You may only access your own data"}), 403

    _, err = VerificationDriver.verify_user_phone(userId)
    return jsonify({"error": err}), 501


# ── VERIFY phone token (TODO: Firebase Phone Auth) ────────────────────────
@verificationRouteBlueprint.route("/verify/phone/<token_id>/<token>", methods=["GET"])
def verify_phone_token(token_id, token):
    # Placeholder endpoint for future Firebase Phone Auth confirmation.
    # TODO(phone-verification): Replace with Firebase Phone Auth ID-token flow.
    _, err = VerificationDriver.confirm_phone_token(token_id, token)
    return jsonify({"error": err}), 501


# ── DEVERIFY email or phone by user_id (Admin only) ───────────────────────
@verificationRouteBlueprint.route("/deverify/user_id/", methods=["POST"])
@login_required_admin
def deverify_user():
    # Admin-only route to revoke email or phone verification in MongoDB and Firebase.
    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    userId = data.get("user_id")
    verificationType = data.get("type")  # expected: "email" or "phone"

    if not verificationType or verificationType not in ("email", "phone"):
        return jsonify({"error": "type must be 'email' or 'phone'"}), 400

    res, err = VerificationDriver.deverify_user(userId, verificationType)

    if err:
        if "not found" in err.lower():
            return jsonify({"error": err}), 404
        return jsonify({"error": err}), 400

    return jsonify({
        "message": f"{verificationType} verification disabled",
        "user": res,
    }), 200
