"""Head and torso accessories: glasses, hats, moustache, hair bow, apron. Each returns a mesh."""
import numpy as np

from meshes import lathe, merge, mesh, move, rounded_box


def _block(size, pos, rot=(0, 0, 0), radius=0.03, taper=1.0):
    return move(rounded_box(size, radius, taper=taper), pos, rot)


def _rim(cx, cy, z, rx, ry, thick=0.022, segments=28, sides=8):
    """An oval torus facing the front."""
    verts, normals, faces = [], [], []
    for i in range(segments):
        a = 2 * np.pi * i / segments
        out = np.array([np.cos(a), np.sin(a), 0])
        centre = np.array([cx + rx * np.cos(a), cy + ry * np.sin(a), z])
        for k in range(sides):
            b = 2 * np.pi * k / sides
            nrm = out * np.cos(b) + np.array([0, 0, -1]) * np.sin(b)
            verts.append(centre + nrm * thick)
            normals.append(nrm)
            p, q = i * sides + k, i * sides + (k + 1) % sides
            r, t = (i + 1) % segments * sides + k, (i + 1) % segments * sides + (k + 1) % sides
            faces += [(p, r, t), (p, t, q)]
    return mesh(verts, normals, np.full((len(verts), 2), 0.5), faces)


def glasses():
    z = -0.655
    pieces = [_rim(x, 0.04, z, 0.195, 0.18) for x in (-0.207, 0.207)]
    pieces.append(_block((0.07, 0.035, 0.035), (0, 0.09, z), radius=0.012))
    for x in (-1, 1):
        pieces.append(_block((0.04, 0.035, 0.3), (x * 0.49, 0.09, -0.54), (0, x * -0.95, 0), 0.012))
        pieces.append(_block((0.035, 0.035, 0.45), (x * 0.65, 0.09, -0.24), radius=0.012))
    return merge(*pieces)


def moustache():
    return merge(*(_block((0.27, 0.11, 0.1), (x * 0.14, -0.2, -0.61), (0, x * -0.25, x * -0.28), 0.045, 0.8)
                   for x in (-1, 1)))


def top_hat():
    brim = lathe([(0.0, 0.56), (0.9, 0.56), (0.94, 0.6), (0.9, 0.65), (0.0, 0.65)], 40)
    crown = lathe([(0.6, 0.64), (0.64, 1.36), (0.6, 1.4), (0.0, 1.4)], 40)
    return merge(brim, crown)


def hat_band():
    return lathe([(0.615, 0.66), (0.628, 0.83), (0.6, 0.84)], 40)


def chef_hat():
    band = lathe([(0.66, 0.42), (0.68, 0.74), (0.66, 0.9)], 40)
    puffs = [_block((0.72, 0.56, 0.72), (x, 1.05, z), radius=0.27)
             for x, z in ((-0.32, -0.18), (0.32, -0.18), (-0.32, 0.22), (0.32, 0.22))]
    return merge(band, *puffs, _block((0.8, 0.6, 0.8), (0, 1.18, 0), radius=0.3))


def bow():
    loops = [_block((0.27, 0.2, 0.12), (0.36 + x * 0.15, 0.68, -0.42), (-0.2, 0, x * 0.35), 0.05, 1.0)
             for x in (-1, 1)]
    return merge(*loops, _block((0.11, 0.13, 0.15), (0.36, 0.68, -0.43), radius=0.04))


def apron():
    """A slab over the torso front (torso-local coordinates)."""
    bib = _block((1.0, 0.66, 0.06), (0, 0.0, -0.53), radius=0.025)
    skirt = _block((1.45, 0.66, 0.08), (0, -0.65, -0.545), radius=0.03)
    ties = [_block((0.32, 0.09, 0.05), (x * 0.84, -0.34, -0.52), radius=0.02) for x in (-1, 1)]
    pocket = _block((0.7, 0.3, 0.05), (0, -0.68, -0.59), radius=0.02)
    return merge(bib, skirt, pocket, *ties)


# name: (builder, body part)
EXTRAS = {"glasses": (glasses, "Head"), "moustache": (moustache, "Head"), "top_hat": (top_hat, "Head"),
          "hat_band": (hat_band, "Head"), "chef_hat": (chef_hat, "Head"), "bow": (bow, "Head"),
          "apron": (apron, "Torso")}
