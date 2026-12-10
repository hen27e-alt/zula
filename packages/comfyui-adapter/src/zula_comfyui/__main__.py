"""Command line for operators and smoke tests.

  python -m zula_comfyui health [image|video]
  python -m zula_comfyui capabilities image|video
  python -m zula_comfyui workflows
  python -m zula_comfyui start                      # start ComfyUI if down and wait until ready
  python -m zula_comfyui run <task|workflow_id> [key=value ...] [image_param=@path ...] [--out DIR]
"""
from __future__ import annotations

import json
import sys

from .adapter import ComfyUIAdapter
from .client import ComfyError
from .workflows import WorkflowError


def _value(v: str):
    try:
        return json.loads(v)
    except ValueError:
        return v


def main(argv: list[str]) -> int:
    a = ComfyUIAdapter()
    cmd = argv[0] if argv else "health"
    if cmd == "health":
        print(json.dumps(a.health(argv[1] if len(argv) > 1 else None), indent=2))
    elif cmd == "capabilities":
        print(json.dumps(a.capabilities(argv[1]), indent=2))
    elif cmd == "workflows":
        for w in a.workflows.values():
            print(f"{w.id:18} {w.engine:6} {','.join(w.tasks):36} {w.meta.get('quality', '')}")
    elif cmd == "start":
        a.client.ensure_running(); print("up")
    elif cmd == "run":
        target, params, images, out = argv[1], {}, {}, None
        rest = iter(argv[2:])
        for arg in rest:
            if arg == "--out":
                out = next(rest)
            elif "=" in arg:
                k, v = arg.split("=", 1)
                if v.startswith("@"):
                    images[k] = v[1:]
                else:
                    params[k] = _value(v)
        kw = {"workflow": target} if target in a.workflows else {"task": target}
        job = a.run(**kw, params=params, images=images, output_dir=out)
        print(json.dumps(job, indent=2, ensure_ascii=False))
        return 0 if job["status"] == "done" else 1
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except (ComfyError, WorkflowError) as e:
        print(f"error: {e}", file=sys.stderr)
        sys.exit(1)
