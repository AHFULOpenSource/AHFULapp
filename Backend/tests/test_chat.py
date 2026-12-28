import pytest
from flask import Flask
from google.adk.models.base_llm import BaseLlm
from google.adk.models.llm_response import LlmResponse
from google.genai import types

import character
from APIRoutes.ChatRoutes import chatRouteBlueprint
from DataModels.UserSettingsObject import UserSettingsObject
from Services.VerificationDriver import VerificationDriver


# Answers in place of Gemini and keeps the instruction of each request.
class FakeModel(BaseLlm):
    instructions: list[str] = []

    async def generate_content_async(self, llm_request, stream=False):
        self.instructions.append(llm_request.config.system_instruction)
        yield LlmResponse(content=types.Content(role="model", parts=[types.Part(text="ok")]))


# Sends one chat message for each entry of storedSettings, as one user, and gives the instruction the model got with each.
@pytest.fixture
def instructions_with(monkeypatch):
    def send(userId, *storedSettings):
        model = FakeModel(model="fake", instructions=[])
        monkeypatch.setattr(character.root_agent, "model", model)
        monkeypatch.setattr(VerificationDriver, "confirm_user_login", lambda *_: ({"roles": ["User"]}, None))
        app = Flask(__name__)
        app.register_blueprint(chatRouteBlueprint)
        client = app.test_client()
        client.set_cookie("session_id", userId)
        client.set_cookie("magic_bits", "m" * 32)
        for settings in storedSettings:
            monkeypatch.setattr(UserSettingsObject, "find_by_user_id", lambda _, settings=settings: settings)
            response = client.post("/AHFULchats/", json={"message": "Hi"})
            assert response.get_json() == {"response": "ok"}
        return model.instructions
    return send


def test_coach_knows_the_goal_and_equipment_of_the_user_as_they_are_now(instructions_with):
    first, second = instructions_with(
        "a" * 24,
        {"goals": "lose_fat", "availableEquipment": "dumbbells", "dateOfBirth": "1990-05-17", "user_bio": "private"},
        {"goals": "build_muscle", "availableEquipment": "full_gym"},
    )
    assert "lose fat" in first and "dumbbells" in first
    assert "build muscle" in second and "full gym" in second
    assert "lose fat" not in second and "dumbbells" not in second
    # Only what the coach needs goes to the model.
    assert "1990-05-17" not in first and "private" not in first


def test_coach_asks_for_what_the_user_has_not_set(instructions_with):
    # "basic" is what a new account starts with; the profile page has no such choice.
    onlyGoal, nothing = instructions_with("b" * 24, {"goals": "maintain", "availableEquipment": "basic"}, None)
    assert "maintain" in onlyGoal and "basic" not in onlyGoal
    assert "profile" not in nothing
