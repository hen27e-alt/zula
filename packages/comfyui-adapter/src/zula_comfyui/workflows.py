"""Workflow templates: ComfyUI API-format graphs with a declared parameter contract.

A template file holds the graph plus two reserved keys:

  "_meta":   {"id", "task", "tasks"?, "engine": "image"|"video", "title", "output": "image"|"video",
              "quality", "models": [[folder, file], ...]}
  "_params": {name: {"node": "5", "input": "seed", "type": "string|int|float|seed|image",
                     "min"?, "max"?, "step"?, "offset"?, "optional"?, "detach"?: [[node, input], ...]}}

An optional image that is not supplied has its "detach" links removed; nodes that then no
longer feed an output node are pruned from the graph.
"""
from __future__ import annotations

import copy
import json
import os
import random
from dataclasses import dataclass, field

WORKFLOW_DIR = os.path.join(os.path.dirname(__file__), "workflows")
TYPES = {"string", "int", "float", "seed", "image"}
SEED_MAX = 2**53 - 1


class WorkflowError(ValueError):
    """A template is malformed or a caller passed invalid parameters."""


def is_link(value) -> bool:
    return (isinstance(value, list) and len(value) == 2
            and isinstance(value[0], str) and isinstance(value[1], int))


def output_nodes(graph: dict) -> list[str]:
    return [nid for nid, n in graph.items() if n["class_type"].startswith(("Save", "Preview"))]


def check_links(graph: dict) -> None:
    for nid, node in graph.items():
        for key, value in node.get("inputs", {}).items():
            if is_link(value) and value[0] not in graph:
                raise WorkflowError(f"node {nid}.{key} links to missing node {value[0]}")


def prune(graph: dict) -> dict:
    """Keep only nodes that feed an output node."""
    keep, stack = set(), output_nodes(graph)
    while stack:
        nid = stack.pop()
        if nid in keep:
            continue
        keep.add(nid)
        for value in graph[nid].get("inputs", {}).values():
            if is_link(value):
                stack.append(value[0])
    return {nid: n for nid, n in graph.items() if nid in keep}


@dataclass
class Workflow:
    id: str
    meta: dict
    params: dict
    graph: dict = field(repr=False)

    @property
    def task(self) -> str:
        return self.meta["task"]

    @property
    def tasks(self) -> list[str]:
        return list(self.meta.get("tasks") or [self.meta["task"]])

    @property
    def engine(self) -> str:
        return self.meta.get("engine", "image" if self.meta.get("output") == "image" else "video")

    @property
    def required_models(self) -> list[tuple[str, str]]:
        return [tuple(m) for m in self.meta.get("models", [])]

    def image_params(self) -> list[str]:
        return [k for k, p in self.params.items() if p["type"] == "image"]

    def describe(self) -> dict:
        return {"id": self.id, **{k: v for k, v in self.meta.items() if k != "id"},
                "params": {k: {kk: vv for kk, vv in p.items() if kk not in ("node", "input", "detach")}
                           for k, p in self.params.items()}}

    def validate(self) -> None:
        if self.meta.get("task") is None or self.meta.get("output") not in ("image", "video"):
            raise WorkflowError(f"{self.id}: _meta needs task and output image|video")
        check_links(self.graph)
        if not output_nodes(self.graph):
            raise WorkflowError(f"{self.id}: no output node")
        for name, p in self.params.items():
            if p.get("type") not in TYPES:
                raise WorkflowError(f"{self.id}.{name}: unknown type {p.get('type')}")
            node = self.graph.get(p["node"])
            if node is None or p["input"] not in node["inputs"]:
                raise WorkflowError(f"{self.id}.{name}: {p['node']}.{p['input']} does not exist")
            for dn, di in p.get("detach", []):
                if dn not in self.graph or di not in self.graph[dn]["inputs"]:
                    raise WorkflowError(f"{self.id}.{name}: detach target {dn}.{di} does not exist")

    def _coerce(self, name: str, p: dict, value):
        t = p["type"]
        try:
            if t in ("int", "seed"):
                if isinstance(value, bool) or float(value) != int(float(value)):
                    raise ValueError
                value = int(float(value))
            elif t == "float":
                value = float(value)
            elif t in ("string", "image"):
                if not isinstance(value, str):
                    raise ValueError
        except (TypeError, ValueError):
            raise WorkflowError(f"parameter '{name}' must be {t}, got {value!r}") from None
        if "min" in p and value < p["min"]:
            raise WorkflowError(f"parameter '{name}' must be >= {p['min']}, got {value}")
        if "max" in p and value > p["max"]:
            raise WorkflowError(f"parameter '{name}' must be <= {p['max']}, got {value}")
        if "step" in p and (value - p.get("offset", 0)) % p["step"]:
            raise WorkflowError(f"parameter '{name}' must be {p.get('offset', 0)} + a multiple of {p['step']}, got {value}")
        return value

    def build(self, values: dict | None = None) -> tuple[dict, dict]:
        """Return (graph ready to submit, effective parameter values).

        Image parameters take the name ComfyUI gave the uploaded file.
        A seed left out is chosen at random and reported in the effective values.
        """
        values = dict(values or {})
        unknown = set(values) - set(self.params)
        if unknown:
            raise WorkflowError(f"{self.id} has no parameter(s) {sorted(unknown)}; "
                                f"available: {sorted(self.params)}")
        graph = copy.deepcopy(self.graph)
        effective = {}
        for name, p in self.params.items():
            if name in values and values[name] is not None:
                v = self._coerce(name, p, values[name])
            elif p["type"] == "seed":
                v = random.randint(0, SEED_MAX)
            elif p["type"] == "image":
                if not p.get("optional"):
                    raise WorkflowError(f"{self.id} needs image parameter '{name}'")
                for dn, di in p.get("detach", []):
                    graph[dn]["inputs"].pop(di, None)
                continue
            else:
                effective[name] = graph[p["node"]]["inputs"][p["input"]]
                continue
            graph[p["node"]]["inputs"][p["input"]] = v
            effective[name] = v
        graph = prune(graph)
        check_links(graph)
        return graph, effective


def load(path: str) -> Workflow:
    with open(path, encoding="utf-8") as f:
        raw = json.load(f)
    meta, params = raw.pop("_meta", {}), raw.pop("_params", {})
    wid = meta.get("id") or os.path.splitext(os.path.basename(path))[0]
    wf = Workflow(id=wid, meta={**meta, "id": wid}, params=params, graph=raw)
    wf.validate()
    return wf


def load_all(directory: str = WORKFLOW_DIR) -> dict[str, Workflow]:
    out = {}
    for name in sorted(os.listdir(directory)):
        if name.endswith(".json"):
            wf = load(os.path.join(directory, name))
            if wf.id in out:
                raise WorkflowError(f"duplicate workflow id {wf.id}")
            out[wf.id] = wf
    return out
