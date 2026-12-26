"""Chunky blocky hair, built in head-local coordinates (head centre 0, face towards -Z).

Keep the front hairline above y 0.27 so the eyes on the face decal always show."""
import numpy as np

from meshes import lathe, merge, move, rounded_box

R = 0.645          # just outside the head
TOP = 0.67


def _cap(front, side, back, radius=R, top=TOP):
    def edge(a):
        a = abs(a)
        if a < np.radians(48):
            return front
        if a < np.radians(78):
            return front + (side - front) * (a - np.radians(48)) / np.radians(30)
        if a < np.radians(150):
            return side
        return side + (back - side) * (a - np.radians(150)) / np.radians(30)

    bevel = 0.24
    arc = np.linspace(0, np.pi / 2, 6)
    low = min(front, side, back)
    profile = [(radius - 0.07, low), (radius, low)]
    profile += [(radius, y) for y in np.linspace(low, top - bevel, 9)[1:-1]]
    profile += [(radius - bevel + bevel * np.cos(a), top - bevel + bevel * np.sin(a)) for a in arc]
    profile += [(0.0, top)]
    return lathe(profile, 72, edge_y=edge)


def _block(size, pos, rot=(0, 0, 0), radius=0.07, taper=1.0):
    return move(rounded_box(size, radius, taper=taper), pos, rot)


def spiky():
    spikes = []
    rows = [(-0.36, 0.60, -0.55, (-0.34, 0.0, 0.34)), (0.0, 0.70, 0.0, (-0.4, -0.13, 0.14, 0.4)),
            (0.33, 0.62, 0.6, (-0.3, 0.02, 0.32))]
    for z, y, tilt, xs in rows:
        for i, x in enumerate(xs):
            size = (0.3, 0.38 + 0.07 * (i % 2), 0.3)
            spikes.append(_block(size, (x, y + 0.08, z), (tilt, 0.3 * i, -x * 0.9), 0.04, taper=0.12))
    fringe = [_block((0.26, 0.26, 0.16), (x, 0.43, -0.6), (-0.15, 0, a), 0.05, taper=0.55)
              for x, a in ((-0.28, 2.75), (0.02, 2.9), (0.3, 3.05))]
    return merge(_cap(0.4, 0.02, -0.34), *spikes, *fringe)


def short():
    swoop = [_block((0.5, 0.2, 0.24), (-0.14, 0.52, -0.52), (0, 0, 0.14), 0.09),
             _block((0.42, 0.16, 0.22), (0.24, 0.5, -0.52), (0, 0, -0.22), 0.07),
             _block((0.8, 0.16, 0.7), (-0.05, 0.68, -0.05), (0, 0.12, 0.05), 0.08)]
    sides = [_block((0.1, 0.3, 0.16), (x, 0.1, -0.26), radius=0.04) for x in (-0.6, 0.6)]
    return merge(_cap(0.41, 0.14, -0.24), *swoop, *sides)


def bob():
    fringe = _block((0.82, 0.24, 0.2), (0.0, 0.46, -0.55), (-0.1, 0, -0.07), 0.09)
    sides = [_block((0.26, 0.86, 0.66), (x, -0.05, 0.08), (0, 0, x * 0.14), 0.12) for x in (-0.6, 0.6)]
    back = _block((1.22, 0.9, 0.32), (0, -0.06, 0.48), radius=0.15)
    return merge(_cap(0.37, -0.3, -0.4, R + 0.025, 0.7), fringe, back, *sides)


def long():
    part = [_block((0.74, 0.24, 0.16), (-0.2, 0.52, -0.56), (0, 0, 0.16), 0.08),
            _block((0.52, 0.22, 0.16), (0.34, 0.52, -0.55), (0, 0, -0.24), 0.08)]
    locks = [_block((0.24, 1.25, 0.42), (x, -0.32, -0.08), (0, 0, x * 0.1), 0.11) for x in (-0.62, 0.62)]
    back = _block((1.34, 1.6, 0.34), (0, -0.45, 0.5), (-0.05, 0, 0), 0.16)
    return merge(_cap(0.4, -0.2, -0.45, R + 0.02, 0.71), *part, *locks, back)


def bun():
    knot = _block((0.62, 0.5, 0.58), (0, 0.86, 0.14), radius=0.24)
    wrap = _block((0.42, 0.12, 0.42), (0, 0.68, 0.12), radius=0.05)
    waves = [_block((0.66, 0.2, 0.16), (x, 0.52, -0.56), (0, 0, -x * 0.5), 0.08) for x in (-0.24, 0.24)]
    return merge(_cap(0.42, 0.0, -0.32), knot, wrap, *waves)


def crop():
    """Short sides and no fringe: the one to wear under a hat."""
    sides = [_block((0.1, 0.3, 0.16), (x, 0.1, -0.26), radius=0.04) for x in (-0.6, 0.6)]
    return merge(_cap(0.4, 0.05, -0.26), *sides)


def pigtails():
    fringe = [_block((0.3, 0.24, 0.18), (x, 0.47, -0.56), (0, 0, x * 0.35), 0.08) for x in (-0.3, 0.0, 0.3)]
    tails = []
    for x in (-1, 1):
        tails += [_block((0.2, 0.2, 0.2), (x * 0.68, 0.2, 0.12), radius=0.07),
                  _block((0.34, 0.74, 0.4), (x * 0.82, -0.18, 0.12), (0, 0, x * 0.36), 0.15, taper=1.25)]
    return merge(_cap(0.4, -0.05, -0.34), *fringe, *tails)


def bald():
    """A ring of hair round the sides and back, with a bare crown."""
    def edge(a):
        return -0.22 if abs(a) > np.radians(80) else 0.14

    profile = [(R - 0.07, -0.22), (R, -0.22), (R, 0.0), (R - 0.01, 0.12), (R - 0.07, 0.2)]
    ring = lathe(profile, 48, start=np.radians(75), end=np.radians(285), edge_y=edge)
    tufts = [_block((0.16, 0.3, 0.3), (x, 0.02, -0.05), radius=0.07) for x in (-0.64, 0.64)]
    return merge(ring, *tufts)


STYLES = {"spiky": spiky, "short": short, "bob": bob, "long": long, "bun": bun, "crop": crop, "pigtails": pigtails, "bald": bald}
