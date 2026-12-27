"""Headless Blender 5.0.1. Dimensions in the application's Y-up millimeters."""
import json
import sys
from math import pi, sin, cos
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
V1 = ROOT / "assets/blender"
sys.path[:0] = [str(V1), str(V1 / "materials")]
from models.geometry import Batch, export_model, link
from lab_materials import material

OUT = ROOT / ".cache/assets/v2"
OUT.mkdir(parents=True, exist_ok=True)
WHITE = "#F6F1DB"
INK = "#252938"
BRASS = "#EDBA5B"
RED = "#ED442B"
PITCH = 2.54
X = (1, 0, 0)


def capacitor(c):
    # Rolled sleeve with neck, vent cross and a cathode stripe facing pin 2.
    skin.turn((c, 1, 0), [(0, 2.22), (.2, 2.5), (.75, 2.5), (.93, 2.32),
                          (1.12, 2.32), (1.34, 2.5), (7.8, 2.5), (8, 2.25)],
              paint="#194A89", segments=28)
    metal.turn((c, 9, 0), [(-.1, 2), (.04, 2)], segments=24)
    for z in [-1, 1]:
        skin.stroke((c-1.22, z*1.22), (c+1.22, -z*1.22), 9.05, .14, INK)
    for i in range(-2, 2):
        a = (i+.5)*pi/14
        skin.block((c+2.495*cos(a), 5.6, 2.495*sin(a)), (.06, 6.4, .565),
                   .018, angle=a, paint="#C1D1D6", corners=1)
    for y in [3.4, 5.4, 7.4]:
        skin.block((c+2.54, y, 0), (.05, .28, 1), .018, paint=INK, corners=1)


def inductor(c):
    skin.turn((c, 1, 0), [(0, 3), (.2, 3.25), (.8, 3.25), (.92, 2.2),
                          (4.1, 2.2), (4.22, 3.25), (4.8, 3.25), (5, 3)],
              paint="#3D3B41", segments=24)
    for i in range(7):
        metal.turn((c, 2+i*.47, 0), [(-.18, 2.68), (0, 2.94), (.2, 2.94), (.34, 2.68)],
                   paint="#F99540", segments=20)
    for j in range(3):
        for i in range(6):
            def loop(a):
                return c-1.3+j*1.3-.65*cos(a), .4-1.1*sin(a)
            skin.stroke(loop(i*pi/6), loop((i+1)*pi/6), 6.02, .2, WHITE)


def potentiometer(c):
    skin.block((c, 2.85, 0), (7, 3.7, 5), .45, .16, paint="#176BBB")
    skin.block((c, 4.76, 0), (6.55, .18, 4.58), .3, paint="#204F8B")
    metal.turn((c, 4.8, 0), [(0, 2.04), (.3, 2.04), (.4, 1.9)], paint=BRASS)
    skin.turn((c, 5.18, 0), [(0, 1.76), (.68, 1.76), (.82, 1.62)], paint=WHITE)
    shaft = Batch(material("shell"), "wiper", (c, 6.025, 0))
    shaft.stroke((c, 1.18), (c, -1.18), 6.025, .4, INK)
    shaft.stroke((c, -.87), (c, -1.42), 6.04, .21, RED)
    shaft.finish()
    for i in range(5):
        skin.stroke((.06, -1.6+i*.8), (.35, -1.6+i*.8), 4.87, .16, WHITE)


def diode(c):
    small = name == "zener"
    w, r = (2, 1) if small else (2.5, 1.25)
    metal.turn((c, 1.8, 0), [(-c, .22), (c, .22)], X, 10)
    skin.turn((c, 1.8, 0), [(-w, r-.15), (-w+.15, r), (w-.15, r), (w, r-.15)],
              X, paint="#D85B26" if small else "#20212A")
    skin.turn((c, 1.8, 0), [(w-1, r+.014), (w-.4, r+.014)], X, paint=INK if small else WHITE)
    if small:
        metal.turn((c, 1.8, 0), [(-w-.05, .82), (-w+.36, .82)], X, paint=BRASS)


def transistor(c):
    power = name == "nmos"
    if power:
        metal.block((c, 6.8, -.7), (6.7, 7.7, 1), .4, .1)
        skin.block((c, 10.7, -.7), (2.2, .02, .8), .35, paint=INK)
    skin.block((c, 4.5, 0), (7, 5.5, 3) if power else (5, 5, 4),
               .28 if power else 1.58, .14, paint="#26282E")
    skin.stroke((c-.85, -.42), (c+.85, -.42), 7.27 if power else 7.02,
                .32, {"npn": WHITE, "pnp": RED, "nmos": BRASS}[name])
    skin.turn((c-1.45, 7.26 if power else 7.01, .52), [(0, .32), (.04, .32)], paint=WHITE)


def module(c):
    source = name in ("ac", "generator")
    width, depth = (9, 7) if source else (7, 6)
    tint = "#1F9076" if source else "#70549E" if name in ("opamp", "comparator") else "#195D83"
    if name in ("timer", "dflip", "counter"):
        tint = "#B44E23" if name == "timer" else "#117E7C"
    skin.block((c, 1.5, 0), (width, .72, depth), .38, .09, paint=tint)
    for x, _, _ in pins.values():
        pad = RED if x == 0 else INK if source else BRASS
        skin.turn((x, 1.84, depth/2-.72), [(0, .51), (.14, .51)], paint=pad, segments=10)
        metal.turn((x, 1.95, depth/2-.72), [(0, .28), (.1, .23)], segments=8)
    if source:
        metal.turn((c+2, 1.85, -.72), [(0, 1.67), (.7, 1.67)], paint=BRASS)
        skin.turn((c+2, 2.5, -.72), [(0, 1.35), (1.42, 1.35), (1.6, 1.17)], paint=INK)
        skin.stroke((c+2, -.72), (c+2.72, -1.45), 4.12, .23, WHITE)
        skin.block((c-1.99, 1.98, -.72), (4, .25, 3), .18, paint=INK)
        for i in range(16):
            def wave(j):
                return c-3.6+j*.2, -.72-.91*sin(j*pi/8)
            skin.stroke(wave(i), wave(i+1), 2.13, .18, "#3FFAD9")
        if name == "generator":
            skin.stroke((c-3.5, 1.52), (c-2.1, 1.52), 1.9, .26, WHITE)
            skin.stroke((c-2.1, 1.52), (c-2.1, .92), 1.9, .26, WHITE)
            skin.stroke((c-2.1, .92), (c-.7, .92), 1.9, .26, WHITE)
        return
    # Small signal IC soldered to a through-hole breakout carrier.
    for s in [-1, 1]:
        for i in range(4):
            metal.block((c+s*2.01, 2.12, -2+i*.89), (1.1, .49, .38), .07, .04, corners=1)
    skin.block((c, 2.72, -.67), (3.6, 1.54, 3.74), .22, .12, paint=INK)
    skin.turn((c-1.25, 3.5, -1.93), [(0, .19), (.04, .19)], paint=WHITE, segments=10)
    # Silkscreen symbols on the teaching modules.
    if name in ("opamp", "comparator", "not"):
        for a, b in [((-1, -1), (1, 0)), ((1, 0), (-1, 1)), ((-1, 1), (-1, -1))]:
            skin.stroke((c+a[0], a[1]-.67), (c+b[0], b[1]-.67), 3.51, .19, WHITE)
        if name == "not":
            skin.turn((c+1.25, 3.5, -.67), [(0, .22), (.04, .22)], paint=WHITE)
        if name == "comparator":
            skin.stroke((c-.54, -.67), (c+.12, -.67), 3.51, .17, WHITE)
    else:
        # IEC gate marks &, >=1, =1.
        if name == "timer":
            strokes = [[(x+.3, -.64), (x-.3, -.64), (x-.3, .1), (x+.3, .1),
                        (x+.3, .91), (x-.3, .91)] for x in [-.96, 0, .96]]
        elif name == "dflip":
            strokes = [[(-.49, -.9), (.36, -.9), (.93, -.31), (.93, .38),
                        (.36, .95), (-.49, .95), (-.49, -.9)],
                       [(-1.14, -.37), (-.76, .02), (-1.14, .41)]]
        elif name == "counter":
            strokes = [[(-1.33, .03), (-.79, .03)], [(-1.08, -.42), (-1.04, -.42)],
                       [(-1.08, .48), (-1.04, .48)],
                       [(-.48, -.72), (.2, -.72), (.2, .03), (-.48, .03), (-.48, .84), (.2, .84)],
                       [(.54, .84), (.54, -.72), (1.31, .84), (1.31, -.72)]]
        elif name == "and":
            strokes = [[(1, .94), (-.57, -.51), (-.34, -.95), (.12, -.95), (.36, -.52),
                        (-.9, .28), (-.9, .68), (-.54, 1), (.02, 1), (.97, -.04)]]
        else:
            left = [[(-1, -.43), (0, -.43)], [(-1, .24), (0, .24)]]
            if name == "or":
                left = [[(-1, -.74), (0, -.16), (-1, .38)], [(-1, .86), (0, .86)]]
            strokes = left + [[(.42, -.48), (.87, -.91), (.87, .89)]]
        for line in strokes:
            for a, b in zip(line, line[1:]):
                skin.stroke((c+a[0], a[1]-.67), (c+b[0], b[1]-.67), 3.51, .19, WHITE)


def supply():
    # Connector coordinates intentionally match the V1 handheld cell.
    skin.block((-1.6, 7.85, 0), (44, 15.7, 26), 1.72, .54, paint="#D1D6CF")
    skin.block((-1.6, 2.4, 0), (44.15, 1.1, 26.13), 1.68, .32, paint=INK)
    skin.block((-1.6, 13.7, 0), (44.15, .58, 26.13), 1.68, .19, paint=INK)
    skin.block((-6.6, 15.8, 0), (31, .4, 23), 1.12, .15, paint=INK)
    skin.block((-6.6, 16.1, 0), (28, .36, 17), .38, .08, paint="#102A2C")
    for i, (x, y, z) in enumerate(pins.values()):
        paint = INK if i else RED
        skin.turn((x, y, z), [(-3.25, 3.54), (-2, 3.54), (-1.7, 2.83)], X, paint=paint)
        metal.turn((x, y, z), [(-1.9, 2.3), (.1, 2.3)], X)
        skin.turn((x, y, z), [(.1, 1.71), (.28, 1.71)], X, paint=INK)
        skin.turn((14.5, 15.7, z), [(0, 4.2), (.58, 4.2)], paint=paint)
        skin.turn((14.5, 16, z), [(0, 3.5), (1.9, 3.5), (2.25, 3.1)], paint=INK)
        skin.stroke((14.5, z), (15.67, z-2.58), 18.26, .64, WHITE)
        for j in range(7):
            a = j*pi/4
            skin.stroke((14.5-4.1*cos(a), z-4.1*sin(a)), (14.5-4.63*cos(a), z-4.63*sin(a)), 15.73, .23, INK)
    for j in range(10):
        skin.stroke((-18+j*1.4, 9.98), (-18+j*1.4, 10.64), 16.02, .39, "#657787")


def bench():
    # A portable mixed-signal oscilloscope. No fabricated measurement trace.
    skin.block((0, 6.4, 0), (45, 12.8, 32), 2.1, .8, paint="#C8D0D1")
    skin.block((0, 2, 0), (45.2, 1, 32.1), 2, .2, paint=INK)
    skin.block((0, 11.2, 0), (45.1, .45, 32.1), 2, .12, paint="#808E99")
    skin.block((-6.3, 12.93, -3.1), (29.2, .42, 22), 1.1, .15, paint=INK)
    skin.block((-6.3, 13.16, -3.1), (27, .18, 18), .6, paint="#0D202D")
    for i in range(-4, 5):
        x = -6.3+i*2.7
        skin.stroke((x, -11.3), (x, 5.1), 13.26, .07, "#307279")
    for i in range(-2, 3):
        z = -3.1+i*2.7
        skin.stroke((-19.4, z), (6.8, z), 13.26, .07, "#307279")
    for x in [12, 18]:
        for z, accent in [(-10.7, WHITE), (-4.1, "#FFCB31"), (2.5, "#02DACA")]:
            skin.turn((x, 12.8, z), [(0, 2.58), (.5, 2.58)], paint=accent)
            skin.turn((x, 13, z), [(0, 2.19), (1.9, 2.19), (2.25, 1.9)], paint=INK)
            skin.stroke((x, z), (x+.7, z-1.51), 15.28, .44, WHITE)
    for i, (x, y, z) in enumerate(pins.values()):
        metal.turn((x, y, z), [(-1.6, 2.14), (.25, 2.14)], segments=16)
        skin.turn((x, y, z), [(.19, 1.67), (.39, 1.67)], paint=["#FFC331", INK, "#00CFD3", INK][i])
        skin.turn((x, y, z), [(.38, .79), (.54, .79)], paint="#0A0B0B")
    skin.block((12, 13, 11), (15, 1.2, 4.7), .26, paint=INK)
    for i in range(8):
        for z in [10, 12]:
            metal.block((6+i*1.74, 13.8, z), (.62, .6, .62), .1, paint=BRASS, corners=1)


def build(model, offsets, generate, folder="components"):
    global name, skin, metal, pins
    bpy.ops.wm.read_factory_settings(use_empty=True)
    name = model
    skin = Batch(material("shell", "#FFFFFF"))
    metal = Batch(material("metal"))
    if generate == supply:
        pins = {"pin_positive": (23.5, 8.5, -6.35), "pin_negative": (23.5, 8.5, 6.35)}
        supply()
    elif generate == bench:
        pins = {"jack_" + str(i): (x, 14, 11.4) for i, x in enumerate([-18, -12, -5, 1])}
        bench()
    else:
        pins = {"pin_" + str(i): (x*PITCH, 0, 0) for i, x in enumerate(offsets)}
        for x, _, _ in pins.values():
            metal.turn((x, 0, 0), [(-.8, .18), (.02, .24), (2.54 if generate == transistor else 1.8, .24)], segments=10)
        generate(offsets[-1]*PITCH/2)
    for key, position in pins.items():
        link(key, position)
    metal.finish()
    skin.finish()
    if name in SAVE:
        folder_path = ROOT / "assets/v2/source"
        folder_path.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(folder_path / f"{name}.blend"), copy=True)
    export_model(OUT / f"{name}.glb")
    entries[name] = {"url": f"/v2/{folder}/{name}.glb", "pins": pins}


SAVE = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
entries = {}
build("capacitor", [0, 1], capacitor)
build("inductor", [0, 2], inductor)
build("potentiometer", [0, 1, 2], potentiometer)
for key in ["diode", "zener"]:
    build(key, [0, 3], diode)
for key in ["npn", "pnp", "nmos"]:
    build(key, [0, 1, 2], transistor)
for key in ["opamp", "comparator", "and", "or", "xor", "not", "timer", "dflip", "counter"]:
    build(key, [0, 1] if key == "not" else [0, 1, 2], module)
for key in ["ac", "generator"]:
    build(key, [0, 2], module, "instruments")
build("scope", [], bench, "instruments")
build("battery", [], supply, "instruments")
(OUT / "index.json").write_text(json.dumps(entries))
if set(SAVE) - entries.keys():
    raise ValueError(f"Unknown model names: {set(SAVE) - entries.keys()}")
