"""In-process fake of the ComfyUI HTTP API, for tests that must run without a GPU."""
from __future__ import annotations

import json
import re
import threading
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PNG = b"\x89PNG\r\n\x1a\nfake-image-bytes"
MP4 = b"\x00\x00\x00\x18ftypmp42fake-video-bytes"


class FakeComfy:
    """Start with `with FakeComfy() as fake:`; fake.url is the base URL.

    fake.models maps folder -> list of files. Each submitted job waits in fake.pending until
    the test calls fake.start(id), fake.finish(id) or fake.fail(id, message)."""

    def __init__(self, models: dict[str, list[str]] | None = None):
        self.models = models or {}
        self.submitted: dict[str, dict] = {}
        self.pending: list[str] = []
        self.running: list[str] = []
        self.history: dict[str, dict] = {}
        self.deleted: list[str] = []
        self.interrupted = 0
        self.uploads: list[str] = []
        self.reject_with: dict | None = None
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _send(self, obj, status=200, raw=None, ctype="application/json"):
                body = raw if raw is not None else json.dumps(obj).encode()
                self.send_response(status)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def _body(self):
                n = int(self.headers.get("Content-Length", 0))
                return self.rfile.read(n) if n else b""

            def do_GET(self):
                p = self.path
                if p == "/system_stats":
                    return self._send({"system": {"comfyui_version": "0.0-fake"},
                                       "devices": [{"name": "fake-gpu", "vram_total": 12 * 2**30,
                                                    "vram_free": 8 * 2**30}]})
                if p.startswith("/models/"):
                    folder = p.split("/", 2)[2]
                    if folder not in fake.models:
                        return self._send({"error": "not found"}, 404)
                    return self._send(fake.models[folder])
                if p.startswith("/history/"):
                    pid = p.split("/", 2)[2]
                    return self._send({pid: fake.history[pid]} if pid in fake.history else {})
                if p == "/queue":
                    return self._send({"queue_running": [[0, i, {}, {}, []] for i in fake.running],
                                       "queue_pending": [[1, i, {}, {}, []] for i in fake.pending]})
                if p.startswith("/view?"):
                    name = re.search(r"filename=([^&]+)", p).group(1)
                    return self._send(None, raw=MP4 if name.endswith(".mp4") else PNG,
                                      ctype="application/octet-stream")
                return self._send({"error": "not found"}, 404)

            def do_POST(self):
                p, body = self.path, self._body()
                if p == "/prompt":
                    if fake.reject_with:
                        return self._send({"error": "invalid prompt", "node_errors": fake.reject_with}, 400)
                    pid = str(uuid.uuid4())
                    fake.submitted[pid] = json.loads(body)["prompt"]
                    fake.pending.append(pid)
                    return self._send({"prompt_id": pid, "number": 1, "node_errors": {}})
                if p == "/queue":
                    ids = json.loads(body).get("delete", [])
                    fake.deleted += ids
                    fake.pending = [i for i in fake.pending if i not in ids]
                    return self._send({})
                if p == "/interrupt":
                    fake.interrupted += 1
                    return self._send({})
                if p == "/upload/image":
                    name = re.search(rb'filename="([^"]+)"', body).group(1).decode()
                    fake.uploads.append(name)
                    return self._send({"name": name, "subfolder": "", "type": "input"})
                return self._send({"error": "not found"}, 404)

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}"

    def __enter__(self):
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        return self

    def __exit__(self, *exc):
        self.server.shutdown()
        self.server.server_close()

    # ---- test controls ----
    def start(self, pid):
        self.pending.remove(pid)
        self.running.append(pid)

    def finish(self, pid, files=("zula/out_00001_.png",)):
        for q in (self.pending, self.running):
            if pid in q:
                q.remove(pid)
        outputs = {"9": {"images": [{"filename": f.split("/")[-1], "subfolder": "/".join(f.split("/")[:-1]),
                                     "type": "output"} for f in files]},
                   "10": {"images": [{"filename": "preview.png", "subfolder": "", "type": "temp"}]}}
        self.history[pid] = {"outputs": outputs, "status": {
            "status_str": "success", "completed": True,
            "messages": [["execution_start", {"timestamp": 1000}], ["execution_success", {"timestamp": 13500}]]}}

    def fail(self, pid, message="CUDA out of memory"):
        for q in (self.pending, self.running):
            if pid in q:
                q.remove(pid)
        self.history[pid] = {"outputs": {}, "status": {
            "status_str": "error", "completed": False,
            "messages": [["execution_error", {"node_id": "5", "node_type": "KSampler",
                                              "exception_message": message}]]}}
