"""Runs against a real ComfyUI. Skipped unless ZULA_COMFY_LIVE=1 (it needs the GPU and models)."""
import json
import os
import shutil
import tempfile
import unittest

from zula_comfyui import ComfyUIAdapter

LIVE = os.environ.get("ZULA_COMFY_LIVE") == "1"


@unittest.skipUnless(LIVE, "set ZULA_COMFY_LIVE=1 to run against a real ComfyUI")
class LiveComfyTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.out = tempfile.mkdtemp()
        cls.adapter = ComfyUIAdapter(output_dir=cls.out)
        cls.adapter.client.ensure_running(timeout=900)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.out, True)

    def test_health_ok_with_all_workflows_runnable(self):
        h = self.adapter.health()
        self.assertEqual(h["status"], "ok", h["details"])

    def test_draft_image_end_to_end(self):
        job = self.adapter.run("text_to_image", quality="draft",
                               params={"prompt": "a red apple on a wooden table, photo", "seed": 1,
                                       "width": 384, "height": 384, "steps": 4},
                               timeout=900)
        self.assertEqual(job["status"], "done", job.get("error"))
        art = job["output"]["artifacts"][0]
        with open(art["file"], "rb") as f:
            self.assertEqual(f.read(8), b"\x89PNG\r\n\x1a\n")
        with open(job["output"]["metadata"], encoding="utf-8") as f:
            self.assertEqual(json.load(f)["params"]["seed"], 1)


if __name__ == "__main__":
    unittest.main()
