"""Small mesh builders. A mesh is a dict: verts, normals, uvs, faces (lists). Nothing is edited in place.

Faces wind counter-clockwise seen from outside. Characters face -Z."""
import numpy as np


def mesh(verts, normals, uvs, faces):
    return {
        "verts": np.round(np.asarray(verts, float), 5).tolist(),
        "normals": np.round(np.asarray(normals, float), 4).tolist(),
        "uvs": np.round(np.asarray(uvs, float), 5).tolist(),
        "faces": np.asarray(faces, int).tolist(),
    }


def merge(*meshes):
    out = {"verts": [], "normals": [], "uvs": [], "faces": []}
    for m in meshes:
        base = len(out["verts"])
        out = {
            "verts": out["verts"] + m["verts"],
            "normals": out["normals"] + m["normals"],
            "uvs": out["uvs"] + m["uvs"],
            "faces": out["faces"] + [[i + base for i in f] for f in m["faces"]],
        }
    return out


def rotation(rx=0.0, ry=0.0, rz=0.0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    mx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    my = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    mz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return mz @ my @ mx


def move(m, pos=(0, 0, 0), rot=(0, 0, 0)):
    r = rotation(*rot)
    verts = np.asarray(m["verts"]) @ r.T + np.asarray(pos, float)
    return mesh(verts, np.asarray(m["normals"]) @ r.T, m["uvs"], m["faces"])


def _axis(half, radius):
    inner = half - radius
    steps = [half, inner + radius * 0.75, inner + radius * 0.4, inner]
    return sorted({round(s * sign, 6) for s in steps for sign in (-1, 1)})


# face name -> (normal axis, normal sign, screen-right axis, sign, screen-down axis, sign)
BOX_FACES = {
    "front": (2, -1, 0, -1, 1, -1), "back": (2, 1, 0, 1, 1, -1),
    "left": (0, -1, 2, 1, 1, -1), "right": (0, 1, 2, -1, 1, -1),
    "top": (1, 1, 0, -1, 2, 1), "bottom": (1, -1, 0, -1, 2, -1),
}


def _box_face(half, radius, face, uv_rect):
    n_ax, n_sign, u_ax, u_sign, v_ax, v_sign = BOX_FACES[face]
    us, vs = _axis(half[u_ax], radius), _axis(half[v_ax], radius)
    u0, v0, u1, v1 = uv_rect
    inner = np.asarray(half) - radius
    verts, normals, uvs, faces = [], [], [], []
    for v in vs:
        for u in us:
            p = np.zeros(3)
            p[n_ax], p[u_ax], p[v_ax] = n_sign * half[n_ax], u * u_sign, v * v_sign
            core = np.clip(p, -inner, inner)
            nrm = (p - core) / np.linalg.norm(p - core)
            verts.append(core + nrm * radius)
            normals.append(nrm)
            s, t = u / (2 * half[u_ax]) + 0.5, v / (2 * half[v_ax]) + 0.5
            uvs.append((u0 + s * (u1 - u0), v0 + t * (v1 - v0)))
    w = len(us)
    for r in range(len(vs) - 1):
        for c in range(w - 1):
            a, b, d, e = r * w + c, r * w + c + 1, (r + 1) * w + c, (r + 1) * w + c + 1
            for tri in ((a, d, e), (a, e, b)):
                p0, p1, p2 = (verts[i] for i in tri)
                outward = np.dot(np.cross(p1 - p0, p2 - p0), sum(normals[i] for i in tri))
                faces.append(tri if outward >= 0 else (tri[0], tri[2], tri[1]))
    return mesh(verts, normals, uvs, faces)


def rounded_box(size, radius=0.08, uv_rects=None, taper=1.0):
    """Box with rounded edges. uv_rects maps face name -> (u0, v0, u1, v1). taper shrinks the top."""
    half = np.asarray(size, float) / 2
    radius = min(radius, float(half.min()) * 0.95)
    rects = uv_rects or {f: (0.05, 0.05, 0.95, 0.95) for f in BOX_FACES}
    out = merge(*(_box_face(half, radius, f, rects[f]) for f in BOX_FACES))
    if taper == 1.0:
        return out
    verts = np.asarray(out["verts"])
    scale = 1 + (taper - 1) * (verts[:, 1] / (2 * half[1]) + 0.5)
    verts = verts * np.stack([scale, np.ones_like(scale), scale], axis=1)
    return mesh(verts, out["normals"], out["uvs"], out["faces"])


def lathe(profile, segments=48, start=-np.pi, end=np.pi, edge_y=None):
    """Spin an (radius, y) profile around Y, listed bottom to top. Angle 0 is the front (-Z).
    edge_y(angle) -> lowest y allowed at that angle (used to shape hairlines)."""
    angles = np.linspace(start, end, segments + 1)
    verts, normals, uvs, faces = [], [], [], []
    for (r0, y0), (r1, y1) in zip(profile, profile[1:]):
        base = len(verts)
        for a in angles:
            low = -np.inf if edge_y is None else edge_y(a)
            d = np.array([np.sin(a), 0.0, -np.cos(a)])
            for r, y in ((r0, y0), (r1, y1)):
                verts.append(d * r + [0, max(y, low), 0])
                nrm = d * (y1 - y0) + [0, r0 - r1, 0]
                normals.append(nrm / max(np.linalg.norm(nrm), 1e-9))
                uvs.append((0.5, 0.5))
        for i in range(segments):
            a, b, c, e = base + 2 * i, base + 2 * i + 1, base + 2 * i + 2, base + 2 * i + 3
            faces += [(a, e, b), (a, c, e)]
    return _outward(mesh(verts, normals, uvs, faces))


def _outward(m):
    """Flip any triangle that winds against its vertex normals, and drop flat ones."""
    v, n = np.asarray(m["verts"]), np.asarray(m["normals"])
    faces = []
    for a, b, c in m["faces"]:
        cross = np.cross(v[b] - v[a], v[c] - v[a])
        if np.linalg.norm(cross) < 1e-9:
            continue
        faces.append((a, b, c) if np.dot(cross, n[a] + n[b] + n[c]) >= 0 else (a, c, b))
    return mesh(v, n, m["uvs"], faces)


def smooth_normals(m):
    """Average normals of vertices that share a position, so lathe seams look soft."""
    v, n = np.asarray(m["verts"]), np.asarray(m["normals"])
    keys = [tuple(p) for p in np.round(v, 4)]
    total = {}
    for k, nrm in zip(keys, n):
        total[k] = total.get(k, 0) + nrm
    out = np.array([total[k] / max(np.linalg.norm(total[k]), 1e-9) for k in keys])
    return mesh(v, out, m["uvs"], m["faces"])
