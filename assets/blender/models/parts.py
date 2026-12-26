"""Single, reusable component models. Anchors refer to the board surface."""
from math import cos, pi, sin, tau

from mathutils import Vector

from lab_materials import material
from .geometry import Batch, link


def resistor():
    link("pin_a", (0, 0, 0))
    link("pin_b", (10.16, 0, 0))
    # Rounded shoulders of the lacquered axial package.
    body = Batch(material("resistor"))
    body.turn((0, 1.83, 0), [
        (1.9, .49), (1.99, .79), (2.13, 1.01), (2.38, 1.14), (2.62, 1.17),
        (3.25, 1.17), (3.67, 1.06), (6.49, 1.06), (6.91, 1.17), (7.54, 1.17),
        (7.78, 1.14), (8.03, 1.01), (8.17, .79), (8.26, .49),
    ], axis=(1, 0, 0), segments=32)
    body.finish()
    # Four bands share a draw call. The default paint is 1 kΩ ±5%.
    bands = Batch(material("bands", color="#ffffff", roughness=.32))
    for x, radius, paint in [(3, 1.178, "#723421"), (4.15, 1.068, "#191919"),
                             (5.3, 1.068, "#c3241c"), (7.2, 1.178, "#c99e42")]:
        bands.turn((x, 1.83, 0), [(-.225, radius), (.225, radius)],
                   axis=(1, 0, 0), segments=32, caps=False, paint=paint)
    bands.finish()
    # Bend both tinned leads through 90° with tangent-continuous circular arcs.
    leads = Batch(material("metal"))
    for x, sign in [(0, 1), (10.16, -1)]:
        path = [(x, -.65, 0)] + [
            (x + sign*.75*(1-cos(a)), 1.08 + .75*sin(a), a)
            for a in (pi*i/12 for i in range(7))
        ] + [(x + sign*2.05, 1.83, pi/2)]
        rings = []
        for px, py, angle in path:
            rings.append([(px + .245*cos(angle)*cos(t), py - sign*.245*sin(angle)*cos(t),
                           -.245*sin(t)) for t in (tau*i/12 for i in range(12))])
        leads.rings(rings)
    leads.finish()


def led():
    """3 mm clear red epoxy dome with an asymmetric cathode reflector cup."""
    link("pin_anode", (0, 0, 0))
    link("pin_cathode", (2.54, 0, 0))
    legs = Batch(material("metal"))
    for x in (0, 2.54):
        legs.block((x, .63, 0), (.45, 2.6, .45), .065, corners=1)
    legs.block((.12, 2, 0), (.58, .79, .36), .065, corners=1)
    legs.block((2.05, 2.08, 0), (1.35, .76, .63), .12, .06)
    legs.turn((1.65, 0, 0), [(2.17, .37), (2.65, .76), (2.72, .76),
                            (2.72, .57), (2.52, .31)])
    legs.finish()
    lens = Batch(material("led_lens"))
    lens.turn((1.27, 0, 0), [(1.77, 1.51), (2.18, 1.51), (4.06, 1.46)] + [
        (4.06 + 1.46*sin(i*pi/20), 1.46*cos(i*pi/20)) for i in range(1, 10)
    ], segments=32)
    # The omitted arc cuts a true flat on the +X cathode side of the flange.
    angles = [.59 + (tau-1.18)*i/27 for i in range(28)]
    lens.rings([[(1.27+r*cos(a), h, -r*sin(a)) for a in angles]
                for h, r in [(1.28, 1.74), (1.36, 1.82), (1.82, 1.82), (1.9, 1.74)]])
    lens.finish()
    die = Batch(material("led_glow"))
    die.turn((1.38, 0, 0), [(2.58, .43), (2.83, .78), (3.21, .87), (3.55, .72),
                            (3.8, .44), (3.9, .14)])
    die.finish()


def switch():
    link("pin_a", (0, 0, 0))
    link("pin_b", (5.08, 0, 0))
    shell = Batch(material("graphite"))
    shell.block((2.54, 1.91, 0), (6.08, 2.9, 3.8), .4, .18)
    shell.block((2.54, .53, 0), (6.2, .31, 3.9), .38, .075)
    shell.finish()
    metal = Batch(material("metal"))
    for x in (0, 5.08):
        metal.block((x, -.01, 0), (.5, 1.47, .37), .045, corners=1)
        metal.block((x, 3.37, 0), (.76, .18, 3.76), .13, .045, corners=2)
    metal.turn((2.54, 0, 0), [(3.28, 1.44), (3.54, 1.44), (3.64, 1.31)], segments=6,
               smooth=False)
    metal.turn((2.54, 0, 0), [(3.52, 1.07), (3.8, 1.07), (3.95, .97),
                             (3.95, .76), (3.66, .76)], segments=24)
    metal.finish()
    symbols = Batch(material("legends", color="#ffffff"))
    for z, color in [(-1.4, "#3bd593"), (1.4, "#ee6741")]:
        symbols.stroke((1.68, z), (3.4, z), 3.38, .22, color)
    symbols.finish()
    pivot = (2.54, 3.9, 0)
    lever = Batch(material("lever", color="#ffffff", metallic=.4, roughness=.27),
                  name="switch_lever", pivot=pivot)
    lever.turn(pivot, [(-.58, .38), (-.24, .7), (.08, .68), (.42, .38), (1.68, .42)],
               paint="#dce4ee")
    lever.turn(pivot, [(1.18, .53), (1.28, .66), (2.75, .79), (2.9, .74),
                       (2.98, .59)], paint="#ef5935")
    lever.finish()


def battery():
    """PP3 form factor. Its adjustable voltage is displayed in the inspector."""
    link("pin_positive", (23.5, 8.5, -6.35))
    link("pin_negative", (23.5, 8.5, 6.35))
    shell = Batch(material("black"))
    shell.block((-7, 8.5, 0), (32.6, 17, 26), 2.4, .19, corners=6, axis="X")
    shell.block((20.92, 8.5, 0), (.45, 15.55, 24.6), 1.7, .13, axis="X")
    shell.finish()
    trim = Batch(material("jacket", color="#de7134", metallic=.54, roughness=.3))
    trim.block((14.96, 8.5, 0), (11.6, 17, 26), 2.4, .16, corners=6, axis="X")
    trim.finish()
    metal = Batch(material("metal"))
    metal.block((-23.26, 8.5, 0), (.48, 16.92, 25.9), 2.38, .15, axis="X")
    metal.block((20.81, 8.5, 0), (.23, 16.68, 25.67), 2.27, .09, axis="X")
    metal.turn((0, 8.5, -6.35), [(21, 2.57), (21.4, 2.57), (21.5, 2.1), (22.68, 2.1),
                                 (22.9, 2.39), (23.4, 2.39), (23.5, 2.23),
                                 (23.5, 1.95), (21.82, 1.95)], axis=(1, 0, 0))
    metal.turn((0, 8.5, 6.35), [(21, 3.6), (21.4, 3.6), (21.69, 3.2), (22.7, 3.59),
                                (23.31, 3.95), (23.5, 3.86), (23.5, 3.49),
                                (21.78, 2.74)], axis=(1, 0, 0), segments=6, smooth=False)
    metal.finish()
    ink = Batch(material("battery_print", color="#ffffff"))
    cream = "#fff4de"
    # Wide stencil lettering on the casing, plus screen-printed polarity marks.
    for path in [[(-14, 4), (-14, -4), (-9.5, -4), (-7.7, -2.23), (-7.7, 2.23),
                  (-9.5, 4), (-14, 4)],
                 [(1.45, -4), (-3.1, -4), (-4.91, -2.23), (-4.91, 2.23), (-3.1, 4), (1.45, 4)]]:
        edges = [(Vector(b)-Vector(a)).normalized() for a, b in zip(path, path[1:])]
        # Miter each corner so the white stencil stays clean at close zoom.
        sides = []
        closed = path[0] == path[-1]
        incoming = [edges[-1] if closed else edges[0]] + edges
        outgoing = edges + [edges[0] if closed else edges[-1]]
        for point, a, b in zip(path, incoming, outgoing):
            offset = Vector((-a.y-b.y, a.x+b.x)) * (.78 / (1+a.dot(b)))
            sides.append([Vector(point) - offset, Vector(point) + offset])
        for a, b in zip(sides, sides[1:]):
            ink.ink([(p.x, 17.035, p.y) for p in a + b[::-1]], cream)
    ink.stroke((5.08, -4.48), (5.08, 4.48), 17.035, .72, "#eb8941")
    for i in range(3):
        ink.stroke((6.78, i*3.5-4.55), (6.78, i*3.5-2.45), 17.035, .72, "#eb8941")
    for z in (-6.35, 6.35):
        ink.stroke((12.94, z), (17.5, z), 17.035, 1.16, "#201f22")
    ink.stroke((15.22, -8.63), (15.22, -4.07), 17.035, 1.16, "#201f22")
    ink.finish()
