"""Handheld meter assembly, with live display and controls in the client."""
from math import cos, pi, sin, tau

from lab_materials import material
from .geometry import Batch, link


def probe():
    link("probe_tip", (0, 0, 0))
    link("probe_tail", (0, 32, 0))
    tip = Batch(material("metal"))
    tip.turn((0, 0, 0), [(0, .026), (1, .28), (4.1, .28), (4.4, .55), (4.7, .55)],
             segments=12)
    tip.finish()
    grip = Batch(material("probe_grip", color="#ce2924", roughness=.51))
    profile = [
        (4.5, .44), (4.64, .6), (9.8, .9), (10.5, 1.28), (10.6, 1.7),
        (10.7, 1.8), (11.28, 1.8), (11.4, 1.7), (11.63, 1.31), (12, 1.22),
    ]
    for i in range(5):
        profile.extend([(12.1+i, 1.27), (12.65+i, 1.27), (12.8+i, 1.16), (13+i, 1.16)])
    profile.extend([(17.2, 1.24), (24.8, 1.12), (25.14, 1.24), (25.8, 1.24),
                    (26.1, 1.01), (26.3, .91), (31.7, .73), (32, .57)])
    grip.turn((0, 0, 0), profile, segments=16)
    grip.finish()


# Compact industrial lettering. Each glyph is a polyline in a 4 x 6 cell.
_GLYPHS = {
    "A": ("06 20 46", "14 34"),
    "C": ("41 30 10 01 05 16 36 45",),
    "D": ("00 30 41 45 36 06 00",),
    "M": ("06 00 23 40 46",),
    "O": ("10 30 41 45 36 16 05 01 10",),
    "V": ("00 26 40",),
    "Ω": ("06 16 04 01 10 30 41 44 36 46",),
    "0": ("10 30 41 45 36 16 05 01 10",),
    "3": ("00 30 41 42 33 13", "33 44 45 36 06"),
}


def label(ink, x, y, z, text, size, paint):
    """Print small flat legends without fonts or runtime texture downloads."""
    step = size/6
    for i, char in enumerate(text):
        cx = x + (i-(len(text)-1)/2)*size*1.1
        for path in _GLYPHS.get(char, ()):
            points = [(cx + (int(p[0])-2)*step, z + (int(p[1])-3)*step)
                      for p in path.split()]
            for a, b in zip(points, points[1:]):
                ink.stroke(a, b, y, step*.96, paint)


def multimeter():
    link("display", (0, 10.9, -20.5))
    link("jack_red", (9, 12, 28))
    link("jack_black", (-9, 12, 28))
    yellow, deep, red = "#ffb929", "#d8890b", "#ed3927"
    charcoal, black, pearl = "#2a323b", "#13191d", "#eeeede"
    body = Batch(material("overmold", color="#ffffff", roughness=.51))
    body.block((0, 5, 0), (48, 10, 78), 6, 1.65, corners=8, paint=yellow)
    body.block((0, 4.75, 0), (48.09, .48, 78.09), 6, .08, corners=6, paint=deep)
    for side in (-1, 1):
        for z in (-25, 23):
            for i in range(5):
                body.block((23.58*side, 5, z+2.4*i), (1.21, 7.5, 1.36),
                           .56, .26, corners=1, paint=deep)
    body.block((0, 9.98, 0), (42.4, 1.81, 71.4), 3.9, .61, corners=6, paint=black)
    body.block((0, 10.88, 11.5), (41.3, .42, 46), 2.5, .14, corners=4, paint=charcoal)
    body.finish()
    bezel = Batch(material("rubber"))
    # Raised bezel highlights the recessed LCD. A separate plane receives live digits.
    for side in (-1, 1):
        bezel.block((18.32*side, 10.99, -20.5), (1.6, 1, 14.9), .6, .25)
        bezel.block((0, 10.99, -20.5+7.16*side), (36.4, 1, 1.18), .5, .25)
    bezel.turn((0, 0, 5), [(10.9, 11.4), (11.32, 11.4), (11.58, 11.08)], segments=48)
    bezel.finish()
    glass = Batch(material("lcd", color="#b9c9ad", roughness=.22))
    glass.block((0, 10.86, -20.5), (35, .08, 13), .3, .015)
    glass.finish()
    metal = Batch(material("metal"))
    trim = Batch(material("trim", color="#ffffff", roughness=.36))
    for x in (-16, 16):
        for z in (-32, 31.5):
            metal.turn((x, 0, z), [(10.81, .86), (11.22, .86), (11.41, .64)], segments=12)
            trim.stroke((x-.45, z), (x+.45, z), 11.425, .22, black)
    for x, color in [(-9, "#0b0d11"), (9, red)]:
        trim.turn((x, 0, 28), [(11, 4.22), (11.7, 4.22), (12, 3.93),
                               (12, 2.76), (11.65, 2.5)], segments=32, paint=color, caps=False)
        metal.turn((x, 0, 28), [(11.7, 2.58), (11.78, 2.58), (11.78, 1.93),
                                (11.37, 1.93)], segments=24)
        trim.turn((x, 0, 28), [(11.25, 1.94), (11.44, 1.94)], segments=24, paint=black)
    metal.finish()
    for x, color in [(-14.8, yellow), (14.8, "#6f848e")]:
        trim.block((x, 11.35, -7), (6.6, 1.01, 3.31), 1.56, .38, paint=color)
    trim.finish()
    ink = Batch(material("meter_print", color="#ffffff"))
    label(ink, -5, 10.92, -32, "DMM", 2.3, pearl)
    label(ink, 5, 10.92, -32, "03", 2.3, yellow)
    label(ink, -9, 11.13, 21.8, "COM", 2, pearl)
    label(ink, 9, 11.13, 21.8, "VΩA", 2, pearl)
    label(ink, -16, 11.13, 5, "V", 3.64, yellow)
    label(ink, 0, 11.13, -9, "Ω", 2.87, yellow)
    label(ink, 16, 11.13, 5, "A", 3.64, yellow)
    for i in range(25):
        a = i*pi/12
        size = 13.3 if i % 3 == 0 else 12.68
        if i == 0:
            continue
        ink.stroke((11.95*sin(a), 5-11.95*cos(a)), (size*sin(a), 5-size*cos(a)),
                   11.13, .54 if i % 3 == 0 else .28, pearl)
    ink.finish()

    # One local pivot carries the finger grip, knurling and index marking together.
    dial = Batch(material("selector", color="#ffffff", roughness=.39),
                 name="dial_pivot", pivot=(0, 11.2, 5))
    dial.turn((0, 0, 5), [(11.51, 9.97), (11.8, 10.41), (13.1, 10.41),
                          (13.85, 9.7), (14, 9.25)], segments=48, paint="#414952")
    for i in range(32):
        a = i*tau/32
        dial.block((10.38*sin(a), 12.45, 5-10.38*cos(a)), (.81, 1.5, .78),
                   .25, .14, corners=1, angle=a, paint=charcoal)
    dial.block((0, 14.87, 5), (5.76, 3.12, 17.7), 1.85, .73, corners=5, paint=black)
    dial.block((0, 16.44, -.6), (1.6, .11, 4.37), .23, .025, paint=yellow)
    for z in range(4, 12, 2):
        dial.block((0, 16.45, z), (4, .28, .49), .18, .08, corners=1, paint=charcoal)
    dial.finish()
