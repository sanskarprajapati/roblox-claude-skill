"""Paints body.png. Every texel is coloured from its position on the body, so clothes wrap with no seams."""
import numpy as np
from PIL import Image

from body import ATLAS, CELL_H, CELL_W, FACE_ORDER, PAD, PARTS, cell
from meshes import BOX_FACES

LONG_SLEEVES = {"hoodie", "shirt", "sweater", "jacket", "suit", "cardigan"}


def rgb(hex_color):
    text = hex_color.lstrip("#")
    if len(text) != 6:
        raise ValueError(f"colour must look like #RRGGBB, got {hex_color!r}")
    return np.array([int(text[i:i + 2], 16) for i in (0, 2, 4)], float)


def shade(color, factor):
    return np.clip(rgb(color) * factor, 0, 255) if isinstance(color, str) else np.clip(color * factor, 0, 255)


def fill(img, mask, color):
    return np.where(mask[..., None], color, img)


def surface(part, face):
    """Positions (x relative to screen-right, y up, z) of every texel of one atlas cell, relative to the part."""
    size = np.array(PARTS[part][2])
    n_ax, n_sign, u_ax, u_sign, v_ax, v_sign = BOX_FACES[face]
    s = (np.arange(CELL_W) + 0.5 - PAD) / (CELL_W - 2 * PAD) - 0.5
    t = (np.arange(CELL_H) + 0.5 - PAD) / (CELL_H - 2 * PAD) - 0.5
    u, v = np.meshgrid(s * size[u_ax], t * size[v_ax])
    pos = [None, None, None]
    pos[n_ax] = np.full(u.shape, n_sign * size[n_ax] / 2)
    pos[u_ax], pos[v_ax] = u * u_sign, v * v_sign
    return pos


def folds(x, y, z, creases):
    """Soft cloth shading: gentle wrinkles near the given heights plus a little darkening low down."""
    out = 1.0 + 0.012 * np.sin(x * 9 + y * 3) * np.sin(y * 7 - z * 5)
    for height in creases:
        near = np.exp(-((y - height - 0.12 * np.sin(x * 4 + z * 4)) / 0.13) ** 2)
        out += near * (0.10 * np.sin((y - height) * 24 + x * 3 + z * 3) - 0.02)
    return out * (0.96 + 0.04 * np.clip(y + 1, 0, 1))


def _torso_front(img, x, y, top):
    style, accent = top["style"], top.get("accent", "#F5F5F0")
    ax = np.abs(x)
    dark = shade(top["color"], 0.72)
    if style == "hoodie":
        pocket = (y > -0.72) & (y < -0.22) & (ax < 0.55 - (y + 0.22) * 0.0)
        img = fill(img, pocket, shade(top["color"], 0.9))
        img = fill(img, pocket & ((y > -0.26) | (ax > 0.51)), dark)
        img = fill(img, (np.abs(ax - (0.3 - (y - 0.6) * 0.3)) < 0.0) | ((np.abs(ax - 0.17) < 0.028) & (y > 0.18) & (y < 0.82)), rgb(accent))
        img = fill(img, (np.abs(ax - 0.17) < 0.045) & (y > 0.1) & (y < 0.2), rgb(accent))
        img = fill(img, (y > 0.72) & (ax < 0.55 * (y - 0.62) / 0.38 + 0.12), dark)
    elif style in ("shirt", "cardigan", "jacket", "suit"):
        opening = 0.08 + np.clip(y - 0.0, 0, 1) * 0.34
        if style == "jacket":
            opening = np.full(x.shape, 0.3)
        v_area = ax < opening
        if style != "shirt":
            img = fill(img, v_area & (y > -0.9), rgb(accent))
            img = fill(img, (np.abs(ax - opening) < 0.04) & (y > -0.9), dark)
        collar = (y > 0.7) & (np.abs(ax - (y - 0.7) * 0.9 - 0.1) < 0.11)
        img = fill(img, collar, shade(accent if style == "shirt" else top["color"], 1.06 if style == "shirt" else 0.85))
        for by in (-0.55, -0.2, 0.15):
            img = fill(img, x ** 2 + (y - by) ** 2 < 0.042 ** 2, shade(top["color"], 0.45))
    elif style in ("sweater", "tee", "dress"):
        neck = x ** 2 / 0.34 ** 2 + (y - 1.02) ** 2 / 0.24 ** 2
        img = fill(img, neck < 1, shade(top.get("accent", top["color"]), 0.82))
    if top.get("tie"):
        img = fill(img, (y > -0.45) & (y < 0.62) & (ax < 0.07 + np.clip(0.62 - y, 0, 1) * 0.07)
                   & (ax < (y + 0.45) * 0.8), rgb(top["tie"]))
        img = fill(img, (y >= 0.6) & (y < 0.76) & (ax < 0.1), shade(top["tie"], 0.8))
    if top.get("apron"):
        strap = (np.abs(ax - 0.45) < 0.07) & (y > 0.2)
        img = fill(img, strap | ((ax < 0.62) & (y < 0.25)), rgb(top["apron"]))
    return img


def _top(img, x, y, z, face, top):
    style = top["style"]
    img = fill(img, np.ones(x.shape, bool), rgb(top["color"]))
    if top.get("stripes"):
        img = fill(img, np.mod(y + 0.1, 0.42) < 0.17, rgb(top["stripes"]))
    if style in ("sweater", "hoodie"):
        rib = y < -0.78
        img = fill(img, rib, shade(top["color"], 0.82))
        img = fill(img, rib & (np.mod((x + z) * 1.0, 0.13) < 0.035), shade(top["color"], 0.68))
    if face == "front":
        img = _torso_front(img, x, y, top)
    if face == "back" and style == "hoodie":
        hood = x ** 2 / 0.62 ** 2 + (y - 1.0) ** 2 / 0.75 ** 2
        img = fill(img, hood < 1, shade(top["color"], 0.86))
        img = fill(img, (hood >= 0.86) & (hood < 1), shade(top["color"], 0.68))
    if top.get("sash") and face in ("front", "back"):
        band = np.abs(y - (x if face == "front" else -x) * 0.95)
        img = fill(img, band < 0.2, rgb(top["sash"]))
        img = fill(img, (band > 0.14) & (band < 0.2), rgb("#F4C542"))
    return img


def paint_torso(face, spec):
    x, y, z = surface("Torso", face)
    sx = x if face in ("front", "back") else z
    img = _top(np.zeros(x.shape + (3,)), sx, y, z, face, spec["top"])
    if spec["top"].get("belt", True) and spec["top"]["style"] != "hoodie":
        belt = y < -0.84
        img = fill(img, belt, shade(spec["top"].get("beltColor", spec["bottom"]["color"]), 0.62))
        if face == "front":
            img = fill(img, belt & (np.abs(sx) < 0.11) & (y > -0.97) & (y < -0.86), rgb("#D9B45A"))
    return img * folds(sx, y, z, (-0.55,))[..., None]


def paint_arm(part, face, spec):
    x, y, z = surface(part, face)
    top, skin = spec["top"], rgb(spec["skin"])
    cuff = -0.48 if top["style"] in LONG_SLEEVES else 0.3
    color = top.get("sleeves", top["color"])
    img = fill(np.zeros(x.shape + (3,)), np.ones(x.shape, bool), skin)
    sleeve = y > cuff
    img = fill(img, sleeve, rgb(color))
    if top.get("stripes"):
        img = fill(img, sleeve & (np.mod(y + 0.1, 0.42) < 0.17), rgb(top["stripes"]))
    img = fill(img, sleeve & (y < cuff + 0.13), shade(color, 0.78))
    shading = np.where(sleeve, folds(x, y, z, (-0.05,)), 0.99 - 0.06 * ((y < -0.86) & (y > -0.89)))
    return img * shading[..., None]


def paint_leg(part, face, spec):
    x, y, z = surface(part, face)
    bottom, skin, shoes = spec["bottom"], rgb(spec["skin"]), spec["shoes"]
    color, style = bottom["color"], bottom["style"]
    img = fill(np.zeros(x.shape + (3,)), np.ones(x.shape, bool), skin)
    hem = {"shorts": 0.0, "skirt": 0.05}.get(style, -0.72)
    cloth = y > hem
    img = fill(img, cloth, rgb(color))
    if style == "skirt":
        img = fill(img, cloth & (np.mod(x + z, 0.24) < 0.04), shade(color, 0.8))
        img = fill(img, (y <= hem) & (y > -0.72), rgb(bottom.get("tights", spec["skin"])))
    img = fill(img, cloth & (y < hem + 0.09), shade(color, 0.8))
    if style == "jeans" and face == "front":
        img = fill(img, cloth & (np.abs(x) < 0.012), shade(color, 1.22))
        pocket = np.abs(np.sqrt((np.abs(x) - 0.48) ** 2 + (y - 1.0) ** 2) - 0.34) < 0.014
        img = fill(img, pocket & cloth, shade(color, 1.3))
    img = fill(img, y > 0.86, shade(color, 0.88))
    shoe = y <= -0.72
    img = fill(img, shoe, rgb(shoes))
    img = fill(img, y <= -0.88, rgb(spec.get("sole", "#EDEDE8")))
    if face == "front":
        img = fill(img, shoe & (y > -0.86) & (np.abs(x) < 0.2) & (np.mod(y, 0.07) < 0.025), rgb("#F5F5F0"))
    shading = np.where(cloth, folds(x, y, z, (-0.3,) if style != "skirt" else ()), 1.0)
    return img * shading[..., None]


def body_atlas(spec):
    """spec needs: skin, top {style, color}, bottom {style, color}, shoes."""
    atlas = np.zeros((ATLAS, ATLAS, 3))
    atlas[:] = rgb(spec["top"]["color"])
    for part, (_, _, _, row) in PARTS.items():
        for face in FACE_ORDER:
            if part == "Torso":
                img = paint_torso(face, spec)
            elif "Arm" in part:
                img = paint_arm(part, face, spec)
            else:
                img = paint_leg(part, face, spec)
            x0, y0, x1, y1 = cell(row, face)
            atlas[y0:y1, x0:x1] = img
    return Image.fromarray(np.clip(atlas, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
