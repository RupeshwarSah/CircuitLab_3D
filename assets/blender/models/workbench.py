"""Small task lamp and solder reels behind the interactive work surface."""
from math import cos, sin, tau

from mathutils import Vector

from lab_materials import material
from .geometry import Batch


def _rod(batch, start, end, radius):
    direction = Vector(end) - Vector(start)
    batch.turn(start, [(0, radius), (direction.length, radius)], axis=direction, segments=12)


def _reel(plastic, wire, center, color):
    """A hollow reel with a wound coil of solder or enamelled copper."""
    profile = [(0, 2.45), (0, 8.58), (.26, 8.85), (1.16, 8.85), (1.42, 8.58),
               (1.42, 4), (10.58, 4), (10.58, 8.58), (10.84, 8.85), (11.74, 8.85),
               (12, 8.58), (12, 2.45), (11.8, 2.25), (.2, 2.25), (0, 2.45)]
    plastic.turn(center, profile, segments=36, caps=False, paint=color)
    windings = [(1.37, 7.31)]
    for i in range(15):
        y = 1.39 + .615*i
        windings += [(y+.03, 7.36), (y+.23, 7.64), (y+.47, 7.59), (y+.61, 7.32)]
    wire.turn(center, windings, segments=36, caps=False)
    x, _, z = center
    for i in range(5):
        a = i*tau/5
        plastic.block((x+5.17*sin(a), 12.08, z-5.17*cos(a)),
                      (1.09, .28, 5.5), .52, .11, angle=a, paint=color)
    plastic.turn(center, [(11.98, 3.05), (12.39, 3.05), (12.39, 2.31), (11.98, 2.31)],
                 segments=32, caps=False, paint=color)


def workbench():
    enamel = Batch(material("enamel", color="#217c7c", metallic=.17, roughness=.3))
    plastic = Batch(material("bakelite", color="#ffffff", roughness=.45))
    steel = Batch(material("metal"))
    copper = Batch(material("copper"))
    lamp = Batch(material("diffuser", color="#fff4d2", roughness=.5,
                          emission="#ffe6a4", emission_strength=.83))
    black = "#24313a"
    # A weighted base with rubber foot, stepped collar and brass push button.
    base = (-17, 0, -4)
    plastic.turn(base, [(0, 11.9), (.56, 12.35), (.97, 12.35)], segments=48, paint=black)
    enamel.turn(base, [(.76, 12.19), (1.34, 12.37), (2.16, 12.18), (2.88, 11.4),
                       (3.38, 9.8), (3.68, 6.4), (3.79, 3.4)], segments=48)
    steel.turn(base, [(3.54, 3.25), (3.95, 3.25), (4.47, 2.89), (6.37, 2.89)])
    copper.turn((-17, 0, 3.7), [(3.17, 1.6), (4.27, 1.6), (4.58, 1.36)])
    # Two articulated pairs of chrome arms with visible hinge fasteners.
    joints = [(-17, 6.4, -4), (-17, 24.5, -15.8), (-17, 40, -.4)]
    for side in (-1, 1):
        for a, b in zip(joints, joints[1:]):
            offset = Vector((side*1.7, 0, 0))
            _rod(steel, Vector(a)+offset, Vector(b)+offset, .76)
    for joint in joints:
        plastic.turn(joint, [(-2.8, 2.15), (-2.6, 2.42), (2.6, 2.42), (2.8, 2.15)],
                     axis=(1, 0, 0), paint=black)
        copper.turn(joint, [(-3.31, .96), (-3.12, 1.28), (3.12, 1.28), (3.31, .96)],
                    axis=(1, 0, 0))
    # Vented metal shade with rolled rim and a warm opaque diffuser.
    origin = (-17, 40, 3.1)
    axis = (.2, -.77, .6)
    steel.turn(origin, [(-3.5, 1.5), (1, 1.5)], axis=axis)
    enamel.turn(origin, [(-1.8, 3.63), (-1.35, 4.45), (2.4, 4.45),
                         (2.79, 5.65), (3.68, 6.48), (5.87, 7.93), (9.76, 9.86),
                         (10.41, 10.34), (11.09, 10.34), (11.33, 10.16),
                         (11.33, 9.64), (10.61, 9.53)], axis=axis, segments=48)
    for i in range(3):
        y = -.86+i*.95
        plastic.turn(origin, [(y, 4.47), (y+.42, 4.47)], axis=axis, caps=False,
                     segments=32, paint=black)
    lamp.turn(origin, [(10.71, 9.51), (11.12, 9.51), (11.55, 6.13), (11.63, 2.62)],
              axis=axis, segments=40)
    _reel(plastic, copper, (5, 0, 7.83), black)
    _reel(plastic, steel, (19.9, 0, -7.37), "#395e79")
    for batch in (enamel, plastic, steel, copper, lamp):
        batch.finish()
