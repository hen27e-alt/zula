"""Adapter behaviour against a fake ComfyUI server (no GPU needed)."""
import hashlib
import json
import os
import shutil
import tempfile
import unittest

from fake_comfy import MP4, PNG, FakeComfy
from zula_comfyui import ComfyClient, ComfyError, ComfyUIAdapter, ComfyUnavailable, WorkflowError, load_all

WORKFLOWS = load_all()
ALL_MODELS: dict[str, list[str]] = {}
for _wf in WORKFLOWS.values():
    for _folder, _name in _wf.required_models:
        ALL_MODELS.setdefault(_folder, []).append(_name)

HEALTH_KEYS = {"status", "version", "engine", "uptime", "checked_at"}       # packages/contracts/src/health.ts
JOB_KEYS = {"id", "engine", "status", "input", "created_at", "updated_at"}   # packages/contracts/src/jobs.ts
CAP_KEYS = {"engine", "version", "features", "languages"}                    # packages/contracts/src/engines.ts


class AdapterTestCase(unittest.TestCase):
    models = ALL_MODELS

    def setUp(self):
        self.fake = FakeComfy(models={k: list(v) for k, v in self.models.items()}).__enter__()
        self.addCleanup(self.fake.__exit__, None, None, None)
        self.out = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.out, True)
        self.adapter = ComfyUIAdapter(client=ComfyClient(url=self.fake.url, connect_retries=0),
                                      output_dir=self.out)

    def image(self, name="in.png"):
        path = os.path.join(self.out, name)
        with open(path, "wb") as f:
            f.write(b"\x89PNG input")
        return path


class HealthTest(AdapterTestCase):
    def test_ok_when_every_model_is_present(self):
        h = self.adapter.health()
        self.assertTrue(HEALTH_KEYS <= set(h))
        self.assertEqual(h["status"], "ok")
        self.assertEqual(h["details"]["device"], "fake-gpu")
        self.assertTrue(all(w["runnable"] for w in h["details"]["workflows"].values()))

    def test_per_engine_health(self):
        h = self.adapter.health("video")
        self.assertEqual(h["engine"], "video")
        self.assertEqual(sorted(h["details"]["workflows"]), ["i2v_wan22_14b", "video_wan22_5b"])

    def test_degraded_when_a_model_is_missing(self):
        self.fake.models["checkpoints"].remove("juggernautXL_ragnarokBy.safetensors")
        h = self.adapter.health("image")
        self.assertEqual(h["status"], "degraded")
        self.assertEqual(h["details"]["workflows"]["txt2img_sdxl"]["missing_models"],
                         ["checkpoints/juggernautXL_ragnarokBy.safetensors"])

    def test_down_when_no_workflow_can_run(self):
        self.fake.models = {}
        self.assertEqual(self.adapter.health("video")["status"], "down")

    def test_down_when_server_unreachable(self):
        a = ComfyUIAdapter(client=ComfyClient(url="http://127.0.0.1:9", connect_retries=0))
        h = a.health()
        self.assertEqual(h["status"], "down")
        self.assertTrue(HEALTH_KEYS <= set(h))
        self.assertIn("cannot reach", h["details"]["error"])


class CapabilitiesTest(AdapterTestCase):
    def test_shape_and_features(self):
        c = self.adapter.capabilities("image")
        self.assertTrue(CAP_KEYS <= set(c))
        self.assertEqual(c["features"], ["character_consistency", "image_edit", "text_to_image"])
        self.assertEqual(c["languages"], ["en"])

    def test_features_drop_when_models_missing(self):
        self.fake.models["diffusion_models"] = []
        self.assertEqual(self.adapter.capabilities("video")["features"], [])

    def test_choose_workflow_by_quality(self):
        self.assertEqual(self.adapter.choose_workflow("text_to_image").id, "txt2img_sdxl")
        self.assertEqual(self.adapter.choose_workflow("text_to_image", "draft").id, "txt2img_sd15")
        self.assertEqual(self.adapter.choose_workflow("image_to_video").id, "i2v_wan22_14b")
        with self.assertRaises(WorkflowError):
            self.adapter.choose_workflow("lipsync")


class JobLifecycleTest(AdapterTestCase):
    def test_submit_status_result(self):
        job = self.adapter.submit("text_to_image", quality="draft", params={"prompt": "a fox", "seed": 5},
                                  context={"project_id": "p1", "scene_id": "s3"})
        self.assertTrue(JOB_KEYS <= set(job))
        self.assertEqual(job["status"], "pending")
        self.assertEqual(job["engine"], "image")
        self.assertEqual(self.fake.submitted[job["id"]]["2"]["inputs"]["text"], "a fox")

        self.fake.start(job["id"])
        self.assertEqual(self.adapter.status(job["id"])["status"], "running")

        self.fake.finish(job["id"], files=("zula/sd15_00001_.png", "zula/sd15_00002_.png"))
        self.assertEqual(self.adapter.status(job["id"])["status"], "done")

        done = self.adapter.result(job["id"])
        arts = done["output"]["artifacts"]
        self.assertEqual([os.path.basename(a["file"]) for a in arts], ["sd15_00001_.png", "sd15_00002_.png"])
        self.assertEqual(arts[0]["sha256"], hashlib.sha256(PNG).hexdigest())
        self.assertEqual(done["output"]["duration_s"], 12.5)

        with open(done["output"]["metadata"], encoding="utf-8") as f:
            meta = json.load(f)
        self.assertEqual(meta["workflow"], "txt2img_sd15")
        self.assertEqual(meta["params"]["seed"], 5)
        self.assertEqual(meta["context"], {"project_id": "p1", "scene_id": "s3"})
        self.assertEqual(meta["comfyui_version"], "0.0-fake")
        self.assertIn("checkpoints/realisticVisionV60B1_v51HyperVAE.safetensors", meta["models"])
        self.assertEqual(len(meta["artifacts"]), 2)  # temp previews excluded

    def test_video_artifact_kind(self):
        job = self.adapter.submit("text_to_video", params={"length": 25})
        self.fake.finish(job["id"], files=("zula/wan5b_00001_.mp4",))
        art = self.adapter.result(job["id"])["output"]["artifacts"][0]
        self.assertEqual(art["kind"], "video")
        self.assertEqual(art["sha256"], hashlib.sha256(MP4).hexdigest())

    def test_images_are_uploaded_and_recorded(self):
        src = self.image("hero.png")
        job = self.adapter.submit("image_edit", params={"prompt": "add a hat"}, images={"image": src})
        self.assertEqual(self.fake.uploads, ["hero.png"])
        self.assertEqual(self.fake.submitted[job["id"]]["10"]["inputs"]["image"], "hero.png")
        self.assertEqual(job["input"]["images"]["image"]["file"], "hero.png")

    def test_invalid_params_fail_before_upload(self):
        src = self.image()
        with self.assertRaises(WorkflowError):
            self.adapter.submit("image_edit", params={"steps": 999}, images={"image": src})
        with self.assertRaises(WorkflowError):
            self.adapter.submit("image_edit", images={"nope": src})
        self.assertEqual(self.fake.uploads, [])
        self.assertEqual(self.fake.submitted, {})

    def test_failed_execution_reports_node_and_message(self):
        job = self.adapter.submit(workflow="txt2img_sdxl")
        self.fake.fail(job["id"], "CUDA out of memory")
        st = self.adapter.status(job["id"])
        self.assertEqual(st["status"], "failed")
        self.assertIn("KSampler", st["error"])
        self.assertIn("out of memory", st["error"])
        with self.assertRaises(ComfyError):
            self.adapter.result(job["id"])

    def test_lost_job_is_failed(self):
        job = self.adapter.submit(workflow="txt2img_sd15")
        self.fake.pending.clear()  # e.g. ComfyUI restarted
        st = self.adapter.status(job["id"])
        self.assertEqual(st["status"], "failed")
        self.assertIn("not found", st["error"])

    def test_rejected_workflow_raises(self):
        self.fake.reject_with = {"5": {"errors": [{"message": "bad value"}]}}
        with self.assertRaisesRegex(ComfyError, "bad value"):
            self.adapter.submit(workflow="txt2img_sd15")

    def test_cancel_pending_and_running(self):
        a = self.adapter.submit(workflow="txt2img_sd15")
        self.assertEqual(self.adapter.cancel(a["id"])["error"], "cancelled")
        self.assertEqual(self.fake.deleted, [a["id"]])
        b = self.adapter.submit(workflow="txt2img_sd15")
        self.fake.start(b["id"])
        self.assertEqual(self.adapter.cancel(b["id"])["status"], "failed")
        self.assertEqual(self.fake.interrupted, 1)

    def test_status_of_unknown_id_from_history(self):
        """A worker that restarted can still look a job up by id."""
        job = self.adapter.submit(workflow="txt2img_sd15")
        self.fake.finish(job["id"])
        fresh = ComfyUIAdapter(client=ComfyClient(url=self.fake.url, connect_retries=0), output_dir=self.out)
        self.assertEqual(fresh.status(job["id"])["status"], "done")
        self.assertEqual(len(fresh.result(job["id"])["output"]["artifacts"]), 1)

    def test_run_raises_after_retries_when_unreachable(self):
        a = ComfyUIAdapter(client=ComfyClient(url="http://127.0.0.1:9", connect_retries=0))
        with self.assertRaises(ComfyUnavailable):
            a.run("text_to_image", retries=0)


if __name__ == "__main__":
    unittest.main()
