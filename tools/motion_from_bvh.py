#!/usr/bin/env python3
"""Recorded human motion (CMU, BVH) -> six-part blocky body. 

usage:  uv run --with numpy tools/motion_from_bvh.py assets/motion/clips.txt <folder with .bvh files> assets/motion/motion.json
Each line of clips.txt: name, recording, kind (loop, once or long).

Per frame: torso position (3) and rotation, then head, arms, legs relative to the torso, as quaternions. 30 frames a second."""
import json, sys
import numpy as np
from pathlib import Path

FPS, LEG = 30, 2.0                       # a blocky leg is 2 units long
PARTS = ["Head", "Left Arm", "Right Arm", "Left Leg", "Right Leg"]
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def read(path):
    names, parent, off, order, stack, lines = [], [], [], [], [], path.read_text().split("\n")
    for k, line in enumerate(lines):
        w = line.split()
        if not w: continue
        if w[0] in ("ROOT", "JOINT", "End"): names.append(w[1] + ("" if w[0] != "End" else str(k))); parent.append(stack[-1] if stack else -1); off.append(None); order.append([]); stack.append(len(names) - 1)
        elif w[0] == "OFFSET": off[stack[-1]] = [float(x) for x in w[1:4]]
        elif w[0] == "CHANNELS": order[stack[-1]] = w[2:]
        elif w[0] == "}": stack.pop()
        elif w[0] == "Frames:": start = k + 2; break
    return names, parent, np.array(off), order, np.array([[float(x) for x in l.split()] for l in lines[start:] if l.strip()])

def rot(axis, deg):
    a = np.radians(deg); c, s, o, z = np.cos(a), np.sin(a), np.ones_like(a), np.zeros_like(a)
    m = {"X": [o, z, z, z, c, -s, z, s, c], "Y": [c, z, s, z, o, z, -s, z, c], "Z": [c, -s, z, s, c, z, z, z, o]}[axis]
    return np.stack(m, -1).reshape(-1, 3, 3)

def world(path):
    names, parent, off, order, data = read(path)
    data = data[1::4]                     # 120 a second -> 30; frame 0 is a T-pose
    n, R, P, k = len(data), [], [], 0
    for i, ch in enumerate(order):
        r, p = np.tile(np.eye(3), (n, 1, 1)), np.tile(off[i], (n, 1))
        for c in ch:
            if "position" in c: p = p.copy(); p[:, "XYZ".index(c[0])] = data[:, k] + off[i]["XYZ".index(c[0])]
            else: r = r @ rot(c[0], data[:, k])
            k += 1
        j = parent[i]
        R.append(r if j < 0 else R[j] @ r); P.append(p if j < 0 else P[j] + np.einsum("nij,nj->ni", R[j], p))
    return {nm: (R[i], P[i]) for i, nm in enumerate(names)}

def smooth(x, w):
    k = np.hanning(w + 2)[1:-1]; k /= k.sum(); pad = np.pad(x, [(w // 2, w // 2)] + [(0, 0)] * (x.ndim - 1), mode="edge")
    return np.stack([np.convolve(pad[:, i], k, "valid") for i in range(x.shape[1])], 1)

def frame(up, side):
    y = unit(up); x = unit(side - (side * y).sum(-1, keepdims=True) * y); return np.stack([x, y, np.cross(x, y)], -1)

def swing(d):
    """shortest turn that takes straight down to direction d"""
    w = 1 - d[:, 1]; q = np.stack([-d[:, 2], np.zeros(len(d)), d[:, 0], w], -1)
    q[w < 1e-4] = [0, 0, 1, 0]; return unit(q)

def quat(m):
    q = np.empty((len(m), 4))
    for i, a in enumerate(m):
        t = [a[0, 0] - a[1, 1] - a[2, 2], a[1, 1] - a[0, 0] - a[2, 2], a[2, 2] - a[0, 0] - a[1, 1], np.trace(a)]; k = int(np.argmax(t)); s = np.sqrt(1 + t[k]) * 2
        if k == 3: q[i] = [(a[2, 1] - a[1, 2]) / s, (a[0, 2] - a[2, 0]) / s, (a[1, 0] - a[0, 1]) / s, s / 4]
        else:
            b, c = (k + 1) % 3, (k + 2) % 3; q[i, k] = s / 4; q[i, b] = (a[b, k] + a[k, b]) / s; q[i, c] = (a[c, k] + a[k, c]) / s; q[i, 3] = (a[c, b] - a[b, c]) / s
    return q

def steady(q):
    for i in range(1, len(q)):
        if (q[i] * q[i - 1]).sum() < 0: q[i] = -q[i]
    return q

def convert(path, kind):
    w = world(path); p = {k: v[1] for k, v in w.items()}; n = len(p["Hips"])
    side = p["LeftArm"] - p["RightArm"] + (p["LeftUpLeg"] - p["RightUpLeg"]); flat = side * [1, 0, 1]
    head = smooth(flat, min(45, n // 2 * 2 - 1)) if kind != "loop" else smooth(flat, 31)
    Y = frame(np.tile([0., 1, 0], (n, 1)), head)                       # which way the person faces, slow turns removed
    loc = lambda v, B: np.einsum("nji,nj->ni", B, v)
    T = frame(p["Neck"] - p["Hips"], side); Tl = np.einsum("nji,njk->nik", Y, T)
    leg = np.linalg.norm(p["LeftUpLeg"] - p["LeftLeg"], axis=1).mean() + np.linalg.norm(p["LeftLeg"] - p["LeftFoot"], axis=1).mean(); k = LEG / leg
    H = np.einsum("nji,njk->nik", T, w["Head"][0]); rest = H.mean(0); u, _, v = np.linalg.svd(rest); H = H @ (u @ v).T       # head turn around its usual pose
    parts = [steady(quat(H))]
    for a, b in (("LeftArm", "LeftHand"), ("RightArm", "RightHand"), ("LeftUpLeg", "LeftFoot"), ("RightUpLeg", "RightFoot")): parts.append(steady(swing(unit(loc(p[b] - p[a], T)))))
    low = np.minimum.reduce([p[j][:, 1] for j in ("LeftToeBase", "RightToeBase", "LeftFoot", "RightFoot")]); air = np.maximum(0, low - np.percentile(low, 20) - .25) * k
    turn = lambda q, v: v + 2 * np.cross(q[:, :3], np.cross(q[:, :3], v) + q[:, 3:] * v)
    feet = []
    for i, s in ((3, .5), (4, -.5)):
        for z in (-.5, .5):
            for x in (-.5, .5): feet.append((Tl @ (turn(parts[i], np.tile([x, -2., z], (n, 1))) + [s, 0, 0])[..., None])[..., 0][:, 1])
    hip = smooth((air - np.minimum.reduce(feet))[:, None], 3)[:, 0]
    sway = loc((p["Hips"] - smooth(p["Hips"], 31 if n > 40 else 15)) * [1, 0, 1], Y) * k
    pos = np.stack([sway[:, 0], hip, sway[:, 2]], 1)
    # how fast the ground goes by: the standing foot slides back under the body (also right for treadmill takes)
    back = [-np.gradient(loc((p[f] - p["Hips"]), Y)[:, 2]) * k * FPS for f in ("LeftFoot", "RightFoot")]
    stand = np.where(p["LeftFoot"][:, 1] < p["RightFoot"][:, 1], *back)
    data = np.concatenate([pos, steady(quat(Tl))] + parts, 1)
    a, b = loop(data, n) if kind == "loop" else (0, n - 1)
    if kind == "loop": data = data[a - 9:b + 9]; n = len(data); sp_ = stand[a:b]; a, b = 9, n - 9
    sp = np.median(sp_) if kind == "loop" else 0
    return {"n": n, "loop": [int(a), int(b)] if kind == "loop" else None, "speed": round(float(sp), 2), "data": np.round(data, 3).ravel().tolist()}, data

def loop(d, n):
    """the stretch of 1 to 4 seconds whose end looks most like its start"""
    best = (1e9, 0, n - 1); f = d[:, 3:]; v = np.gradient(f, axis=0) * 6
    swing_ = d[:, 19] - d[:, 23]                                        # left leg against right leg: a walk swings both ways
    busy = np.array([np.ptp(swing_[i:i + 30]) for i in range(n - 30)]) if n > 60 else np.ones(1); enough = .8 * np.percentile(busy, 75)
    for a in range(9, max(10, n - 24), 2):
        if n > 60 and (a >= len(busy) or busy[a] < enough): continue
        for b in range(a + 18, min(n - 9, a + 75)):
            if np.ptp(np.sign(swing_[a:b])) < 2: continue
            e = np.abs(f[a] - f[b]).sum() + np.abs(v[a] - v[b]).sum() + 3 * abs(d[a, 1] - d[b, 1])
            e -= .002 * (b - a)
            if e < best[0]: best = (e, a, b)
    return best[1], best[2]

if __name__ == "__main__":
    if len(sys.argv) != 4: print(__doc__); sys.exit(0 if sys.argv[1:] in (["-h"], ["--help"]) else 1)
    listing, src, out = sys.argv[1:4]; clips = {}
    for line in Path(listing).read_text().split("\n"):
        if not line.strip(): continue
        name, take, kind = line.split(); c, d = convert(Path(src) / f"{take}.bvh", kind)
        if c["n"] > 540: d = d[:540]; c["n"] = 540; c["data"] = np.round(d, 3).ravel().tolist()       # 18 seconds is plenty
        clips[name] = c; print(f"{name:13} {c['n'] / FPS:5.1f} s  loop {c['loop']}  speed {c['speed']}  hip {d[:, 1].min():.2f}..{d[:, 1].max():.2f}")
    Path(out).write_text(json.dumps({"source": "CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu (NSF EIA-0196217)", "clips": clips}, separators=(",", ":"))); print(Path(out).stat().st_size // 1000, "KB")
