"""The starter body: R6 parts (same joints and pivots as the renderer expects) and a rounded-cylinder head."""
import numpy as np

from meshes import BOX_FACES, lathe, merge, mesh, rounded_box, smooth_normals

ATLAS = 1024
CELL_W, CELL_H, PAD = 170, 204, 4
FACE_ORDER = list(BOX_FACES)
HEAD_R, HEAD_H, HEAD_BEVEL = 0.6, 0.6, 0.2   # radius, half height, edge bevel
FACE_HALF_ANGLE = np.pi / 4

# name: (center, pivot, size, atlas row)
PARTS = {
    "Torso": ((0, 0, 0), (0, 0, 0), (1.98, 2.0, 1.0), 0),
    "Left Arm": ((-1.5, 0, 0), (-1, 0.5, 0), (0.95, 2.0, 0.95), 1),
    "Right Arm": ((1.5, 0, 0), (1, 0.5, 0), (0.95, 2.0, 0.95), 2),
    "Left Leg": ((-0.5, -2, 0), (-0.5, -1, 0), (0.97, 2.0, 0.97), 3),
    "Right Leg": ((0.5, -2, 0), (0.5, -1, 0), (0.97, 2.0, 0.97), 4),
}


def cell(row, face):
    """Pixel rect (x0, y0, x1, y1) of one box face in the body atlas."""
    col = FACE_ORDER.index(face)
    return (col * CELL_W, row * CELL_H, (col + 1) * CELL_W, (row + 1) * CELL_H)


def _uv_rects(row):
    rects = {}
    for face in FACE_ORDER:
        x0, y0, x1, y1 = cell(row, face)
        rects[face] = ((x0 + PAD) / ATLAS, (y0 + PAD) / ATLAS, (x1 - PAD) / ATLAS, (y1 - PAD) / ATLAS)
    return rects


def _head_profile():
    arc = np.linspace(0, np.pi / 2, 6)
    flat_r, flat_y = HEAD_R - HEAD_BEVEL, HEAD_H - HEAD_BEVEL
    bottom = [(flat_r + HEAD_BEVEL * np.sin(a), -flat_y - HEAD_BEVEL * np.cos(a)) for a in arc]
    top = [(flat_r + HEAD_BEVEL * np.cos(a), flat_y + HEAD_BEVEL * np.sin(a)) for a in arc]
    return [(0.0, -HEAD_H)] + bottom + top + [(0.0, HEAD_H)]


def head_mesh():
    """Head with a planar face decal on the front 90 degrees; every other vertex has uv (0, 0) = transparent."""
    def piece(start, end, segments, front):
        m = smooth_normals(lathe(_head_profile(), segments, start, end))
        v = np.asarray(m["verts"])
        uvs = np.stack([0.5 - v[:, 0] / (2 * HEAD_H), 0.5 - v[:, 1] / (2 * HEAD_H)], axis=1)
        return mesh(v, m["normals"], uvs if front else np.zeros((len(v), 2)), m["faces"])

    a = FACE_HALF_ANGLE
    return merge(piece(-a, a, 16, True), piece(a, 2 * np.pi - a, 40, False))


def build_parts(skin):
    parts = {}
    for name, (center, pivot, size, row) in PARTS.items():
        geometry = rounded_box(size, 0.13, _uv_rects(row))
        parts[name] = {"center": list(center), "pivot": list(pivot),
                       "parent": None if name == "Torso" else "Torso", "texture": "body.png", **geometry}
    parts["Head"] = {"center": [0, 1.5, 0], "pivot": [0, 1, 0], "parent": "Torso", "texture": "face.png",
                     "color": [round(c / 255, 4) for c in skin], **head_mesh()}
    return parts
