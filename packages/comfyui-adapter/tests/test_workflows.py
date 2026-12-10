import copy
import json
import os
import tempfile
import unittest

from zula_comfyui.workflows import (WorkflowError, check_links, is_link, load, load_all, output_nodes,
                                    prune)

ALL = load_all()


class ShippedWorkflowsTest(unittest.TestCase):
    def test_all_five_load_and_validate(self):
        self.assertEqual(sorted(ALL), ["i2v_wan22_14b", "image_edit_qwen", "txt2img_sd15",
                                       "txt2img_sdxl", "video_wan22_5b"])

    def test_meta_is_complete(self):
        for wf in ALL.values():
            with self.subTest(wf=wf.id):
                self.assertIn(wf.engine, ("image", "video"))
                self.assertIn(wf.meta["output"], ("image", "video"))
                self.assertIn(wf.meta["quality"], ("draft", "standard", "high"))
                self.assertTrue(wf.required_models)
                self.assertIn("prompt", wf.params)
                self.assertIn("seed", wf.params)

    def test_declared_models_are_the_ones_the_graph_loads(self):
        loader_inputs = ("ckpt_name", "unet_name", "clip_name", "vae_name", "lora_name")
        for wf in ALL.values():
            with self.subTest(wf=wf.id):
                in_graph = {v for n in wf.graph.values() for k, v in n["inputs"].items() if k in loader_inputs}
                self.assertEqual(in_graph, {name for _, name in wf.required_models})

    def test_every_workflow_builds_with_defaults(self):
        for wf in ALL.values():
            with self.subTest(wf=wf.id):
                images = {n: "x.png" for n in wf.image_params() if not wf.params[n].get("optional")}
                graph, eff = wf.build(images)
                check_links(graph)
                self.assertTrue(output_nodes(graph))
                self.assertNotIn("_params", graph)
                self.assertNotIn("_meta", graph)


class BuildTest(unittest.TestCase):
    sd15 = ALL["txt2img_sd15"]

    def test_sets_values_on_the_mapped_inputs(self):
        g, eff = self.sd15.build({"prompt": "a fox", "seed": 7, "width": 640})
        self.assertEqual(g["2"]["inputs"]["text"], "a fox")
        self.assertEqual(g["5"]["inputs"]["seed"], 7)
        self.assertEqual(g["4"]["inputs"]["width"], 640)
        self.assertEqual(eff["seed"], 7)
        self.assertEqual(eff["height"], 512)  # default reported

    def test_template_is_not_mutated(self):
        before = copy.deepcopy(self.sd15.graph)
        self.sd15.build({"prompt": "changed"})
        self.assertEqual(self.sd15.graph, before)

    def test_missing_seed_is_random_and_reported(self):
        seeds = {self.sd15.build()[1]["seed"] for _ in range(5)}
        self.assertGreater(len(seeds), 1)

    def test_unknown_parameter_rejected(self):
        with self.assertRaisesRegex(WorkflowError, "colour"):
            self.sd15.build({"colour": "red"})

    def test_type_and_range_checks(self):
        for bad in ({"steps": "many"}, {"steps": 2.5}, {"steps": True}, {"width": 100},
                    {"width": 4096}, {"width": 513}, {"prompt": 5}):
            with self.subTest(bad=bad), self.assertRaises(WorkflowError):
                self.sd15.build(bad)

    def test_numeric_strings_are_coerced(self):
        g, _ = self.sd15.build({"steps": "8"})
        self.assertEqual(g["5"]["inputs"]["steps"], 8)

    def test_video_length_must_be_4n_plus_1(self):
        wan = ALL["video_wan22_5b"]
        wan.build({"length": 25})
        with self.assertRaisesRegex(WorkflowError, "multiple of 4"):
            wan.build({"length": 24})

    def test_required_image_missing(self):
        with self.assertRaisesRegex(WorkflowError, "image"):
            ALL["image_edit_qwen"].build({"prompt": "x"})

    def test_optional_images_absent_are_detached_and_pruned(self):
        g, _ = ALL["image_edit_qwen"].build({"image": "a.png"})
        self.assertNotIn("12", g)
        self.assertNotIn("13", g)
        for nid in ("20", "21"):
            self.assertNotIn("image2", g[nid]["inputs"])
            self.assertNotIn("image3", g[nid]["inputs"])
        self.assertEqual(g["10"]["inputs"]["image"], "a.png")

    def test_optional_image_present_is_wired(self):
        g, _ = ALL["image_edit_qwen"].build({"image": "a.png", "ref2": "b.png"})
        self.assertEqual(g["12"]["inputs"]["image"], "b.png")
        self.assertEqual(g["20"]["inputs"]["image2"], ["12", 0])
        self.assertNotIn("13", g)

    def test_text_to_video_drops_start_image(self):
        g, _ = ALL["video_wan22_5b"].build({"prompt": "forest"})
        self.assertNotIn("7", g)
        self.assertNotIn("start_image", g["8"]["inputs"])
        g, _ = ALL["video_wan22_5b"].build({"start_image": "s.png"})
        self.assertEqual(g["8"]["inputs"]["start_image"], ["7", 0])


class GraphHelpersTest(unittest.TestCase):
    def test_is_link(self):
        self.assertTrue(is_link(["1", 0]))
        self.assertFalse(is_link(["a", "b"]))
        self.assertFalse(is_link("x"))

    def test_check_links_finds_dangling(self):
        with self.assertRaisesRegex(WorkflowError, "missing node 9"):
            check_links({"1": {"class_type": "SaveImage", "inputs": {"images": ["9", 0]}}})

    def test_prune_keeps_only_ancestors_of_outputs(self):
        g = {"1": {"class_type": "A", "inputs": {}},
             "2": {"class_type": "B", "inputs": {"x": ["1", 0]}},
             "3": {"class_type": "Orphan", "inputs": {}},
             "4": {"class_type": "SaveImage", "inputs": {"images": ["2", 0]}}}
        self.assertEqual(sorted(prune(g)), ["1", "2", "4"])


class TemplateValidationTest(unittest.TestCase):
    def _write(self, obj):
        fd, path = tempfile.mkstemp(suffix=".json")
        with os.fdopen(fd, "w") as f:
            json.dump(obj, f)
        self.addCleanup(os.remove, path)
        return path

    def base(self):
        return {"_meta": {"id": "t", "task": "text_to_image", "output": "image"},
                "_params": {"prompt": {"node": "1", "input": "text", "type": "string"}},
                "1": {"class_type": "CLIPTextEncode", "inputs": {"text": "x"}},
                "2": {"class_type": "SaveImage", "inputs": {"images": ["1", 0]}}}

    def test_valid_template_loads(self):
        self.assertEqual(load(self._write(self.base())).id, "t")

    def test_param_pointing_to_missing_input_rejected(self):
        t = self.base()
        t["_params"]["prompt"]["input"] = "nope"
        with self.assertRaisesRegex(WorkflowError, "does not exist"):
            load(self._write(t))

    def test_unknown_type_rejected(self):
        t = self.base()
        t["_params"]["prompt"]["type"] = "colour"
        with self.assertRaisesRegex(WorkflowError, "unknown type"):
            load(self._write(t))

    def test_template_without_output_rejected(self):
        t = self.base()
        del t["2"]
        with self.assertRaisesRegex(WorkflowError, "no output"):
            load(self._write(t))


if __name__ == "__main__":
    unittest.main()
