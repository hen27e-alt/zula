from fastapi.testclient import TestClient

from zoula_engine.main import app
from zoula_engine.providers.text_generation import ProviderNotConfigured

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["service"] == "zoula"


def test_capabilities_are_reported():
    response = client.get("/v1/capabilities")
    assert response.status_code == 200
    capabilities = response.json()["capabilities"]
    assert "creative.story" in capabilities
    assert "creative.scene" in capabilities


def test_generation_rejects_unknown_task():
    response = client.post(
        "/v1/generations",
        json={"task": "poem", "brief": "Write something", "language": "Hebrew"},
    )
    assert response.status_code == 422


def test_generation_returns_clear_error_without_provider(monkeypatch):
    import zoula_engine.main as api

    def missing_provider(*args, **kwargs):
        raise ProviderNotConfigured("missing key")

    monkeypatch.setattr(api, "generate_text", missing_provider)
    response = client.post(
        "/v1/generations",
        json={"task": "story", "brief": "A story about a lost city"},
    )
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "provider_not_configured"


def test_generation_returns_structured_content(monkeypatch):
    import zoula_engine.main as api

    monkeypatch.setattr(
        api,
        "generate_text",
        lambda system, prompt, json_mode=False: {
            "text": '{"title":"העיר שנעלמה","logline":"אדם מחפש עיר שנמחקה מהמפה.","premise":"מסע בעקבות זיכרון.","beginning":"הגיבור מגלה מפה.","middle":"המסע חושף סוד.","ending":"העיר נמצאת בזיכרון הקהילה.","themes":["זיכרון","שייכות"]}',
            "provider": "openai",
            "model": "test-model",
        },
    )
    response = client.post(
        "/v1/generations",
        json={"task": "story", "brief": "סיפור על עיר שנעלמה", "language": "Hebrew"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["structured"]["title"] == "העיר שנעלמה"
    assert '"title": "העיר שנעלמה"' in body["content"]
    assert body["schema"] == "StoryDocument"
    assert body["provider"] == "openai"
    assert body["task"] == "story"



def test_generation_rejects_invalid_structured_output(monkeypatch):
    import zoula_engine.main as api

    monkeypatch.setattr(
        api,
        "generate_text",
        lambda system, prompt, json_mode=False: {
            "text": '{"title":"Incomplete"}',
            "provider": "openai",
            "model": "test-model",
        },
    )
    response = client.post(
        "/v1/generations",
        json={"task": "story", "brief": "סיפור על עיר שנעלמה", "language": "Hebrew"},
    )
    assert response.status_code == 502
    assert response.json()["detail"]["code"] == "invalid_structured_output"


def test_generation_supports_logline_schema(monkeypatch):
    import zoula_engine.main as api

    monkeypatch.setattr(
        api,
        "generate_text",
        lambda system, prompt, json_mode=False: {
            "text": '{"title":"לילה אחרון","logline":"שוטרת מחפשת את אחיה לפני שהעיר תיסגר.","protagonist":"שוטרת","objective":"למצוא את אחיה","central_conflict":"העיר מסתירה מידע","stakes":"חיי האח","thematic_question":"מה נשאר ממשפחה?"}',
            "provider": "gemini",
            "model": "test-model",
        },
    )
    response = client.post(
        "/v1/generations",
        json={"task": "logline", "brief": "מותחן על שוטרת", "language": "Hebrew"},
    )
    assert response.status_code == 200
    assert response.json()["structured"]["protagonist"] == "שוטרת"
    assert response.json()["schema"] == "LoglineDocument"
