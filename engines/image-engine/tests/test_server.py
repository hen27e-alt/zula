from fastapi.testclient import TestClient
import server


class FakeAdapter:
    def __init__(self):
        self.submissions = []

    def submit(self, task, **kwargs):
        self.submissions.append((task, kwargs))
        return {"id": "test-comfy-job", "status": "pending"}

    def status(self, job_id):
        return {"id": job_id, "status": "done", "progress": 100}

    def result(self, job_id):
        return {"id": job_id, "status": "done", "outputs": [{"filename": "result.png"}]}

    def health(self, engine):
        return {"status": "ok", "engine": engine, "version": "0.1.0"}

    def capabilities(self, engine):
        return {"engine": engine, "features": [], "version": "0.1.0"}


def test_process_submits_flat_params_and_returns_async_job(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "INPUT_ROOT", tmp_path.resolve())
    fake = FakeAdapter()
    with TestClient(server.app) as client:
        monkeypatch.setattr(server, "_adapter", fake)
        response = client.post("/process", json={
            "engine": server.ENGINE_ID,
            "input": {"task": "text_to_image", "prompt": "A dramatic cinematic frame", "steps": 24},
        })
        assert response.status_code == 202
        assert response.json()["id"] == "test-comfy-job"
        task, kwargs = fake.submissions[0]
        assert task == "text_to_image"
        assert kwargs["params"]["prompt"] == "A dramatic cinematic frame"
        assert kwargs["params"]["steps"] == 24


def test_process_rejects_image_outside_managed_input_root(tmp_path, monkeypatch):
    input_root = tmp_path / "inputs"
    input_root.mkdir()
    outside = tmp_path / "outside.png"
    outside.write_bytes(b"not-an-image")
    monkeypatch.setattr(server, "INPUT_ROOT", input_root.resolve())
    fake = FakeAdapter()
    with TestClient(server.app) as client:
        monkeypatch.setattr(server, "_adapter", fake)
        response = client.post("/process", json={
            "engine": server.ENGINE_ID,
            "input": {"task": "text_to_image", "prompt": "test", "images": {"reference": str(outside)}},
        })
        assert response.status_code == 400


def test_status_and_result_routes(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "INPUT_ROOT", tmp_path.resolve())
    with TestClient(server.app) as client:
        monkeypatch.setattr(server, "_adapter", FakeAdapter())
        status = client.get("/jobs/test-comfy-job")
        result = client.get("/jobs/test-comfy-job/result")
        assert status.status_code == 200
        assert status.json()["status"] == "done"
        assert result.status_code == 200
        assert result.json()["outputs"][0]["filename"] == "result.png"
