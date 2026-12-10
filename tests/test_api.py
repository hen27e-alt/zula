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
