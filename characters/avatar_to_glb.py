#!/usr/bin/env python3
"""Turn avatar folders into GLB files for Blender, Unity, Godot or any other 3D tool.

    python characters/avatar_to_glb.py assets/avatars/starter/leo      # writes leo.glb in that folder
    python characters/avatar_to_glb.py --all assets/avatars/starter

Nodes: <name> > Torso > Head, Left Arm, Right Arm, Left Leg, Right Leg (each node's origin is its joint).
Head has a child "Face" with its own material, so you can swap the expression texture.
The GLB faces +Z (the glTF front), with its feet at y = 0.
"""
import argparse
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from avatar_io import REPO, load
from glb_writer import GlbBuilder

DEFAULT_FACE = REPO / "assets" / "faces" / "neutral.png"
FACE_SCALE = 1.002


def plain_face():
    """Used when no face PNG is available: two round eyes and a small smile."""
    img = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    for x in (172, 340):
        draw.ellipse((x - 72, 176, x + 72, 304), fill="white", outline=(20, 20, 20, 255), width=12)
        draw.ellipse((x - 16, 224, x + 24, 264), fill=(20, 20, 20, 255))
    draw.arc((196, 290, 316, 390), 25, 155, fill=(20, 20, 20, 255), width=12)
    return img


def png_bytes(source):
    image = source if isinstance(source, Image.Image) else Image.open(source)
    buffer = io.BytesIO()
    image.save(buffer, "PNG")
    return buffer.getvalue()


def linear(color):
    """sRGB 0..1 -> linear, as glTF colour factors are linear."""
    c = np.asarray(color, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).tolist()


def shifted(part, offset, scale=1.0):
    return {**part, "verts": (np.asarray(part["verts"]) * scale + offset).tolist()}


def decal(head):
    """Only the triangles of the head that carry face UVs."""
    faces = [f for f in head["faces"] if any(head["uvs"][i] != [0, 0] for i in f)]
    used = sorted({i for f in faces for i in f})
    index = {old: new for new, old in enumerate(used)}
    return {**{k: [head[k][i] for i in used] for k in ("verts", "normals", "uvs")},
            "faces": [[index[i] for i in f] for f in faces]}


def _add_accessories(glb, data, folder, part_name, parent, offset, textures):
    for number, acc in enumerate(data.get("accessories", [])):
        if acc["part"] != part_name:
            continue
        name = acc.get("texture")
        if name and name not in textures:
            textures[name] = glb.texture(png_bytes(folder / name), name)
        material = glb.material(f"acc{number}", textures.get(name), list(acc.get("tint", [1, 1, 1])),
                                double_sided=True, alpha="MASK")
        label = " ".join(str(acc.get("name", "Accessory")).split())
        glb.node(f"{label} #{number}", mesh=glb.mesh(shifted(acc, offset), material), parent=parent)


def convert(folder, out=None, face=None):
    folder = Path(folder)
    data = load(folder)
    out = Path(out) if out else folder / f"{data['name']}.glb"
    face = Path(face) if face else DEFAULT_FACE
    glb = GlbBuilder()
    textures = {"body.png": glb.texture(png_bytes(folder / "body.png"), "body.png")}
    body = glb.material("body", textures["body.png"])
    height = float(data.get("height", 1.0))
    root = glb.node(data["name"], scale=[height] * 3, rotation=[0, 1, 0, 0])
    parts = data["parts"]
    torso = parts["Torso"]
    nodes = {}
    for name in ["Torso"] + [p for p in parts if p != "Torso"]:
        part = parts[name]
        pivot, center = np.array(part["pivot"], float), np.array(part["center"], float)
        if name == "Torso":
            position, offset, parent = center + [0, 3, 0], np.zeros(3), root
        else:
            position, offset, parent = pivot - np.array(torso["center"], float), center - pivot, nodes["Torso"]
        material = body
        if name == "Head":
            material = glb.material("skin", None, linear(part["color"]))
        nodes[name] = glb.node(name, mesh=glb.mesh(shifted(part, offset), material),
                               translation=position.tolist(), parent=parent)
        if name == "Head":
            image = png_bytes(face if face.is_file() else plain_face())
            face_material = glb.material("face", glb.texture(image, "face"), alpha="BLEND", unlit=True)
            front = shifted(decal(part), offset, FACE_SCALE)
            glb.node("Face", mesh=glb.mesh(front, face_material), parent=nodes["Head"])
        _add_accessories(glb, data, folder, name, nodes[name], offset, textures)
    glb.write(out)
    return out


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folders", nargs="+", help="avatar folders (with --all: folders that hold them)")
    parser.add_argument("--all", action="store_true", help="convert every avatar inside the given folders")
    parser.add_argument("--face", help="face PNG to embed (default: assets/faces/neutral.png)")
    parser.add_argument("--out", help="output file (only with a single avatar)")
    args = parser.parse_args(argv)
    folders = [Path(f) for f in args.folders]
    if args.all:
        folders = sorted(p.parent for f in folders for p in f.glob("*/avatar.json"))
    if not folders or (args.out and len(folders) > 1):
        parser.error("no avatars found" if not folders else "--out needs exactly one avatar")
    try:
        for folder in folders:
            print("wrote", convert(folder, args.out, args.face))
    except (ValueError, OSError, KeyError) as error:
        sys.exit(f"error: {error}")


if __name__ == "__main__":
    main()
