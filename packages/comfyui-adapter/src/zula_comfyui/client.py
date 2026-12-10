"""Low-level HTTP client for one ComfyUI server. Standard library only."""
from __future__ import annotations

import json
import mimetypes
import os
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

DEFAULT_URL = "http://127.0.0.1:8188"
DEFAULT_ROOT = r"D:\ComfyUI_windows_portable_nvidia\ComfyUI_windows_portable"


class ComfyError(RuntimeError):
    """ComfyUI rejected a request or a job failed."""


class ComfyUnavailable(ComfyError):
    """ComfyUI could not be reached."""


class ComfyClient:
    def __init__(self, url: str | None = None, root: str | None = None,
                 connect_retries: int = 2, retry_delay: float = 1.0):
        self.url = (url or os.environ.get("COMFY_URL") or DEFAULT_URL).rstrip("/")
        self.root = root or os.environ.get("COMFY_ROOT") or DEFAULT_ROOT
        self.client_id = str(uuid.uuid4())
        self.connect_retries = connect_retries
        self.retry_delay = retry_delay

    # ---- transport -------------------------------------------------------
    def request(self, path, data=None, raw=False, timeout=60, headers=None, retries=None):
        body, hdrs = data, dict(headers or {})
        if data is not None and not isinstance(data, (bytes, bytearray)):
            body = json.dumps(data).encode()
            hdrs.setdefault("Content-Type", "application/json")
        attempts = 1 + (self.connect_retries if retries is None else retries)
        for attempt in range(attempts):
            req = urllib.request.Request(self.url + path, data=body, headers=hdrs)
            try:
                with urllib.request.urlopen(req, timeout=timeout) as resp:
                    b = resp.read()
                break
            except urllib.error.HTTPError as e:
                detail = e.read().decode("utf-8", "replace")
                raise ComfyError(f"HTTP {e.code} on {path}: {detail}") from None
            except (urllib.error.URLError, ConnectionError, TimeoutError, OSError) as e:
                if attempt == attempts - 1:
                    raise ComfyUnavailable(f"cannot reach ComfyUI at {self.url}: {e}") from None
                time.sleep(self.retry_delay * (2 ** attempt))
        if raw:
            return b
        return json.loads(b) if b else None

    # ---- server lifecycle ------------------------------------------------
    def is_up(self) -> bool:
        try:
            self.request("/system_stats", timeout=3, retries=0)
            return True
        except ComfyError:
            return False

    def start(self) -> int:
        """Launch the portable ComfyUI in the background. Returns its PID."""
        py = os.path.join(self.root, "python_embeded", "python.exe")
        if not os.path.exists(py):
            raise ComfyError(f"ComfyUI not found under COMFY_ROOT={self.root}")
        port = urllib.parse.urlparse(self.url).port or 8188
        log = open(os.path.join(self.root, "ComfyUI", "user", "zula_stdout.log"), "ab")
        flags = 0
        if os.name == "nt":
            flags = (subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.DETACHED_PROCESS
                     | subprocess.CREATE_NO_WINDOW)
        p = subprocess.Popen(
            [py, "-u", "-s", os.path.join("ComfyUI", "main.py"), "--windows-standalone-build",
             "--disable-auto-launch", "--listen", "127.0.0.1", "--port", str(port)],
            cwd=self.root, stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
            creationflags=flags, env=dict(os.environ, PYTHONUNBUFFERED="1"))
        return p.pid

    def ensure_running(self, timeout: float = 600) -> None:
        if self.is_up():
            return
        self.start()
        deadline = time.time() + timeout
        while time.time() < deadline:
            if self.is_up():
                return
            time.sleep(3)
        raise ComfyUnavailable(f"ComfyUI did not come up within {timeout:.0f}s "
                               "(log: ComfyUI/user/zula_stdout.log)")

    # ---- reads -----------------------------------------------------------
    def stats(self):
        return self.request("/system_stats")

    def models(self, folder: str):
        return self.request(f"/models/{folder}")

    def object_info(self):
        return self.request("/object_info", timeout=180)

    def queue(self):
        return self.request("/queue")

    def history(self, prompt_id: str):
        return self.request(f"/history/{prompt_id}").get(prompt_id)

    # ---- writes ----------------------------------------------------------
    def upload_image(self, path: str, overwrite: bool = True) -> str:
        """Upload an image to ComfyUI's input folder; returns the name for a LoadImage node."""
        boundary = uuid.uuid4().hex
        name = os.path.basename(path)
        ctype = mimetypes.guess_type(name)[0] or "application/octet-stream"
        with open(path, "rb") as f:
            content = f.read()
        body = b"".join([
            (f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"{name}\"\r\n"
             f"Content-Type: {ctype}\r\n\r\n").encode() + content + b"\r\n",
            (f"--{boundary}\r\nContent-Disposition: form-data; name=\"overwrite\"\r\n\r\n"
             f"{'true' if overwrite else 'false'}\r\n").encode(),
            f"--{boundary}--\r\n".encode(),
        ])
        r = self.request("/upload/image", body,
                         headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
        return f"{r['subfolder']}/{r['name']}" if r.get("subfolder") else r["name"]

    def submit(self, graph: dict) -> str:
        r = self.request("/prompt", {"prompt": graph, "client_id": self.client_id})
        if r.get("node_errors"):
            raise ComfyError("workflow rejected: " + json.dumps(r["node_errors"]))
        return r["prompt_id"]

    def delete_pending(self, prompt_id: str):
        self.request("/queue", {"delete": [prompt_id]})

    def interrupt(self):
        self.request("/interrupt", {})

    def free(self):
        self.request("/free", {"unload_models": True, "free_memory": True})

    def download(self, file_ref: dict) -> bytes:
        q = urllib.parse.urlencode({"filename": file_ref["filename"],
                                    "subfolder": file_ref.get("subfolder", ""),
                                    "type": file_ref.get("type", "output")})
        return self.request("/view?" + q, raw=True, timeout=600)
