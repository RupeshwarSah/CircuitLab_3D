"""Rebuild GLBs with Blender 5.0.1 --background --factory-startup
--python-exit-code 1 --python assets/blender/build.py [-- resistor ...]
"""
import random
import sys
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
SOURCE = Path(__file__).resolve().parent
OUTPUT = SOURCE.parents[1] / ".cache/assets/raw"
sys.path[:0] = [str(SOURCE), str(SOURCE / "materials")]

from models import instruments, parts, workbench
from models.geometry import export_model


def build():
    if bpy.app.version != (5, 0, 1):
        raise RuntimeError("Reproducible exports require Blender 5.0.1.")
    generators = {"resistor": parts.resistor, "led": parts.led,
                  "switch": parts.switch, "battery": parts.battery,
                  "multimeter": instruments.multimeter, "probe": instruments.probe,
                  "workbench": workbench.workbench}
    selected = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for key in selected or generators:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        random.seed(123)
        generators[key]()
        export_model(OUTPUT / f"{key}.glb")


if __name__ == "__main__":
    build()
