#!/usr/bin/env python3
"""Draws the 24 everyday faces in assets/faces/ (big round eyes, thick ink line). Needs Pillow.

Usage: python3 characters/build_faces.py [out_dir]

Each face is a transparent square that the renderer puts on the front of the head. Coordinates below go from
0 to 1, left to right and top to bottom. Change the table FACES to change a mood or add one.
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

SIZE, SUPER = 512, 4                      # final pixels, drawn this many times bigger for smooth edges
INK, WHITE = (20, 17, 20, 255), (255, 255, 255, 255)
MOUTH, TONGUE, BLUSH, TEAR = (82, 18, 32, 255), (240, 98, 120, 255), (242, 120, 140, 150), (90, 180, 250, 235)
LINE = 0.021
EYES = ((0.315, 1), (0.685, -1))          # centre x, direction toward the nose
EYE_Y, EYE_W, EYE_H = 0.45, 0.158, 0.148  # half width and half height of an open eye
MOUTH_Y = 0.755

# name: (eyes, pupil size, brows, mouth, extras)
FACES = {
    "happy": ("open", 0.05, None, "smile", ()), "neutral": ("open", 0.05, None, "flat", ()),
    "blank": ("open", 0.032, None, None, ()), "joy": ("shut_up", 0, "up", "laugh", ("blush",)),
    "grin": ("open", 0.05, "up", "teeth", ()), "love": ("heart", 0, "up", "smile", ("blush",)),
    "talk": ("open", 0.05, None, "open", ()), "shock": ("wide", 0.026, "up", "oh", ()),
    "scream": ("wide", 0.026, "up", "scream", ()), "terror": ("wide", 0.018, "sad", "wobble", ()),
    "sad": ("open", 0.05, "sad", "frown", ()), "cry": ("shut_down", 0, "sad", "scream", ("streams",)),
    "sob": ("shut_up", 0, "sad", "wobble", ("streams",)), "teary": ("open", 0.062, "sad", "wobble", ("tear",)),
    "worried": ("open", 0.036, "sad", "wobble", ()), "pain": ("squeeze", 0, "sad", "teeth", ()),
    "angry": ("angry", 0.046, "angry", "frown", ()), "furious": ("angry", 0.032, "angry", "gritted", ()),
    "evil": ("angry", 0.046, "angry", "teeth", ()), "smug": ("half", 0.05, None, "smirk", ()),
    "sus": ("half", 0.046, "one", "flat", ()), "sleep": ("shut_down", 0, None, "small_o", ()),
    "dizzy": ("spiral", 0, "up", "wobble", ()), "blushing": ("open", 0.055, "up", "smile", ("blush",)),
}


class Pen:
    def __init__(self):
        self.n = SIZE * SUPER
        self.img = Image.new("RGBA", (self.n, self.n), (255, 255, 255, 0))
        self.d = ImageDraw.Draw(self.img)

    def px(self, points):
        return [(x * self.n, y * self.n) for x, y in points]

    def line(self, points, width=LINE, color=INK):
        p, w = self.px(points), width * self.n
        self.d.line(p, fill=color, width=round(w), joint="curve")
        for x, y in (p[0], p[-1]):
            self.d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=color)

    def shape(self, points, fill, outline=LINE):
        self.d.polygon(self.px(points), fill=fill)
        if outline:
            self.line([*points, points[0]], outline)

    def finish(self):
        return self.img.resize((SIZE, SIZE), Image.LANCZOS)


def arc(cx, cy, rx, ry, a0=0.0, a1=360.0, n=60):
    """points on an ellipse; 0 degrees is right, 90 is down"""
    angles = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]
    return [(cx + rx * math.cos(a), cy + ry * math.sin(a)) for a in angles]


def wave(x0, x1, y, height, waves, n=48):
    return [(x0 + (x1 - x0) * i / n, y + height * math.sin(2 * math.pi * waves * i / n)) for i in range(n + 1)]


def lidded(pen, cx, side, kind, pupil):
    """an eye with a straight upper lid: level for `half`, falling toward the nose for `angry`"""
    slope = 0.0 if kind == "half" else 0.42 * side
    lid = lambda x: EYE_Y + (-0.01 if kind == "half" else -0.055) + slope * (x - cx)
    below = [(x, max(y, lid(x))) for x, y in arc(cx, EYE_Y, EYE_W, EYE_H)]
    pen.shape(below, WHITE)
    px, py = cx + 0.02 * side, EYE_Y + 0.05
    pen.shape([(x, max(y, lid(x))) for x, y in arc(px, py, pupil, pupil)], INK, None)
    pen.line([(x, lid(x)) for x in (cx - EYE_W, cx + EYE_W)], LINE * 1.35)


def eye(pen, cx, side, kind, pupil):
    if kind in ("open", "wide"):
        k = 1.0 if kind == "open" else 1.1
        pen.shape(arc(cx, EYE_Y, EYE_W * k, EYE_H * k), WHITE)
        px = cx + (0.018 * side if kind == "open" else 0)
        pen.shape(arc(px, EYE_Y, pupil, pupil), INK, None)
        if pupil > 0.045:
            pen.shape(arc(px + pupil * 0.35, EYE_Y - pupil * 0.4, pupil * 0.28, pupil * 0.28), WHITE, None)
    elif kind in ("half", "angry"):
        lidded(pen, cx, side, kind, pupil)
    elif kind == "shut_up":
        pen.line(arc(cx, EYE_Y + 0.06, 0.115, 0.1, 200, 340), LINE * 1.5)
    elif kind == "shut_down":
        pen.line(arc(cx, EYE_Y - 0.03, 0.115, 0.1, 20, 160), LINE * 1.5)
    elif kind == "squeeze":
        pen.line([(cx - 0.1 * side, EYE_Y - 0.08), (cx + 0.09 * side, EYE_Y), (cx - 0.1 * side, EYE_Y + 0.08)], LINE * 1.5)
    elif kind == "spiral":
        pen.shape(arc(cx, EYE_Y, EYE_W, EYE_H), WHITE)
        turns = [(t / 90, t / 90 * 6 * math.pi) for t in range(91)]
        pen.line([(cx + 0.11 * r * math.cos(a), EYE_Y + 0.11 * r * math.sin(a)) for r, a in turns], LINE * 0.8)
    elif kind == "heart":
        t = [2 * math.pi * i / 60 for i in range(60)]
        pts = [(cx + 0.0078 * 16 * math.sin(a) ** 3,
                EYE_Y - 0.0078 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))) for a in t]
        pen.shape(pts, (232, 38, 74, 255))


def brow(pen, cx, side, kind):
    inner, outer = cx + 0.1 * side, cx - 0.1 * side
    if kind == "up" or (kind == "one" and side < 0):
        pen.line(arc(cx, 0.27, 0.11, 0.07, 205, 335), LINE * 1.3)
    elif kind == "one":
        pen.line([(outer, 0.34), (inner, 0.34)], LINE * 1.5)
    elif kind == "sad":
        pen.line([(outer, 0.27), (inner, 0.2)], LINE * 1.5)
    elif kind == "angry":
        pen.line([(outer, 0.24), (inner, 0.34)], LINE * 2)


def grille(pen, half, top, bottom, bars):
    pen.shape([(0.5 - half, top), (0.5 + half, top), (0.5 + half, bottom), (0.5 - half, bottom)], WHITE)
    for i in range(1, bars):
        x = 0.5 - half + 2 * half * i / bars
        pen.line([(x, top), (x, bottom)], LINE * 0.45)


def mouth(pen, kind):
    y = MOUTH_Y
    if kind == "smile":
        pen.line(arc(0.5, y - 0.045, 0.125, 0.085, 18, 162), LINE * 1.2)
    elif kind == "flat":
        pen.line([(0.43, y + 0.004), (0.57, y - 0.008)], LINE * 1.2)
    elif kind == "smirk":
        pen.line([(0.4, y + 0.01), *arc(0.5, y - 0.055, 0.12, 0.08, 95, 15)], LINE * 1.2)
    elif kind == "frown":
        pen.line(arc(0.5, y + 0.075, 0.11, 0.085, 200, 340), LINE * 1.2)
    elif kind == "wobble":
        pen.line(wave(0.39, 0.61, y, 0.016, 2.5), LINE * 1.2)
    elif kind == "small_o":
        pen.shape(arc(0.5, y, 0.035, 0.032), MOUTH)
    elif kind == "oh":
        pen.shape(arc(0.5, y, 0.07, 0.085), MOUTH)
    elif kind == "open":
        pen.shape(arc(0.5, y, 0.095, 0.065), MOUTH)
        pen.shape(arc(0.5, y + 0.032, 0.052, 0.022), TONGUE, None)
    elif kind == "scream":
        pen.shape(arc(0.5, y + 0.02, 0.13, 0.13), MOUTH)
        pen.shape(arc(0.5, y + 0.092, 0.078, 0.042), TONGUE, None)
    elif kind in ("laugh", "teeth"):
        bowl = [(0.345, y - 0.065), *reversed(arc(0.5, y - 0.065, 0.155, 0.16, 0, 180))]
        pen.shape(bowl, WHITE if kind == "teeth" else MOUTH)
        if kind == "laugh":
            pen.shape(arc(0.5, y + 0.05, 0.08, 0.034), TONGUE, None)
        else:
            for i in range(-2, 3):
                x = 0.5 + i * 0.05
                pen.line([(x, y - 0.065), (x, y - 0.065 + 0.16 * math.sqrt(1 - (i * 0.05 / 0.155) ** 2))], LINE * 0.4)
        pen.line([bowl[0], (0.655, y - 0.065)], LINE)
    elif kind == "gritted":
        grille(pen, 0.14, y - 0.045, y + 0.05, 6)
        pen.line([(0.36, y + 0.002), (0.64, y + 0.002)], LINE * 0.45)


def extra(pen, kind):
    for cx, side in EYES:
        if kind == "blush":
            pen.shape(arc(cx - 0.02 * side, 0.645, 0.085, 0.04), BLUSH, None)
        elif kind == "streams":
            pen.shape([(cx - 0.035, 0.52), (cx + 0.035, 0.52), (cx + 0.05, 0.95), (cx - 0.05, 0.95)], TEAR, None)
        elif kind == "tear" and side > 0:
            pen.shape([(cx - 0.07, 0.56), *arc(cx - 0.07, 0.655, 0.032, 0.035, -30, 210)], TEAR, LINE * 0.5)


def draw(name):
    eyes, pupil, brows, lips, extras = FACES[name]
    pen = Pen()
    for item in extras:                       # tears and blush lie under the ink
        extra(pen, item)
    for cx, side in EYES:
        eye(pen, cx, side, eyes, pupil)
        brow(pen, cx, side, brows)
    mouth(pen, lips)
    return pen.finish()


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "assets" / "faces"
    out.mkdir(parents=True, exist_ok=True)
    for name in FACES:
        draw(name).save(out / f"{name}.png", optimize=True)
    print(f"{len(FACES)} faces -> {out}")


if __name__ == "__main__":
    main()
