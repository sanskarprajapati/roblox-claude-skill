#!/usr/bin/env python3
"""Build the original starter cast from starter_cast.json.

    python characters/build_starter.py              # everyone
    python characters/build_starter.py --only leo   # one character (repeatable)
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from avatar_io import AVATARS, check_name, save
from body import build_parts
from extras import EXTRAS
from hair import STYLES
from outfit import body_atlas, rgb

HERE = Path(__file__).resolve().parent
TOP_STYLES = {"hoodie", "shirt", "sweater", "jacket", "suit", "cardigan", "tee", "dress"}
BOTTOM_STYLES = {"jeans", "pants", "shorts", "skirt"}


def check_spec(spec):
    name = check_name(spec.get("name"))
    missing = [k for k in ("skin", "top", "bottom", "shoes", "height") if k not in spec]
    if missing:
        raise ValueError(f"{name}: missing {missing}")
    if spec["top"].get("style") not in TOP_STYLES:
        raise ValueError(f"{name}: top style must be one of {sorted(TOP_STYLES)}")
    if spec["bottom"].get("style") not in BOTTOM_STYLES:
        raise ValueError(f"{name}: bottom style must be one of {sorted(BOTTOM_STYLES)}")
    if spec.get("hair") and spec["hair"].get("style") not in STYLES:
        raise ValueError(f"{name}: hair style must be one of {sorted(STYLES)}")
    for extra in spec.get("extras", []):
        if extra.get("type") not in EXTRAS:
            raise ValueError(f"{name}: extra type must be one of {sorted(EXTRAS)}")
    if not 0.4 <= float(spec["height"]) <= 3:
        raise ValueError(f"{name}: height must be between 0.4 and 3")
    return spec


def swatch(color, streaks=False, seed=0):
    """Small accessory texture; hair gets soft vertical streaks."""
    base = np.tile(rgb(color), (64, 64, 1))
    if streaks:
        rng = np.random.default_rng(seed)
        columns = np.repeat(rng.uniform(0.86, 1.14, 16), 4)
        base = base * columns[None, :, None]
    else:
        base = base * np.linspace(1.06, 0.92, 64)[:, None, None]
    return Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def accessories(spec):
    """Return (accessory entries, {texture file: image})."""
    wanted = []
    if spec.get("hair"):
        style = spec["hair"]["style"]
        wanted.append((f"Hair ({style})", "hair", "Head", STYLES[style](), spec["hair"]["color"], True))
    for extra in spec.get("extras", []):
        builder, part = EXTRAS[extra["type"]]
        wanted.append((extra["type"], extra["type"], part, builder(), extra["color"], extra["type"] == "moustache"))
    entries, textures = [], {}
    for number, (label, key, part, geometry, color, streaks) in enumerate(wanted, 1):
        filename = f"acc_{key}.png"
        textures[filename] = swatch(color, streaks, number)
        entries.append({"id": number, "name": label, "part": part, "texture": filename,
                        "tint": [1.0, 1.0, 1.0], **geometry})
    return entries, textures


def build(spec, out_root):
    spec = check_spec(spec)
    folder = Path(out_root) / spec["name"]
    entries, textures = accessories(spec)
    data = {"name": spec["name"], "rig": "R6", "height": float(spec["height"]),
            "parts": build_parts(rgb(spec["skin"])), "accessories": entries}
    save(folder, data)
    body_atlas(spec).save(folder / "body.png", optimize=True)
    for filename, image in textures.items():
        image.save(folder / filename, optimize=True)
    return folder


def load_cast(path):
    cast = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(cast, list) or not cast:
        raise ValueError(f"{path}: expected a non-empty list of characters")
    return [check_spec(spec) for spec in cast]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--cast", default=HERE / "starter_cast.json")
    parser.add_argument("--out", default=AVATARS / "starter")
    parser.add_argument("--only", action="append", help="build just this character")
    args = parser.parse_args(argv)
    try:
        cast = load_cast(args.cast)
        unknown = set(args.only or []) - {s["name"] for s in cast}
        if unknown:
            raise ValueError(f"not in the cast file: {sorted(unknown)}")
        for spec in cast:
            if not args.only or spec["name"] in args.only:
                print("built", build(spec, args.out).name)
    except (ValueError, KeyError, OSError) as error:
        sys.exit(f"error: {error}")


if __name__ == "__main__":
    main()
