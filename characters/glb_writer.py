"""A very small GLB (binary glTF 2.0) writer: nodes, triangle meshes, PNG textures."""
import json
import struct

import numpy as np

FLOAT, UINT = 5126, 5125


class GlbBuilder:
    def __init__(self):
        self.blob = bytearray()
        self.doc = {"asset": {"version": "2.0", "generator": "roblox-claude-skill"}, "scene": 0,
                    "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "materials": [], "textures": [],
                    "images": [], "samplers": [{"magFilter": 9729, "minFilter": 9987}],
                    "accessors": [], "bufferViews": []}

    def _add(self, key, value):
        self.doc[key].append(value)
        return len(self.doc[key]) - 1

    def _view(self, payload, target=None):
        self.blob += b"\0" * (-len(self.blob) % 4)
        view = {"buffer": 0, "byteOffset": len(self.blob), "byteLength": len(payload)}
        if target:
            view["target"] = target
        self.blob += payload
        return self._add("bufferViews", view)

    def _accessor(self, array, kind, component, target):
        accessor = {"bufferView": self._view(array.tobytes(), target), "componentType": component,
                    "count": len(array), "type": kind}
        if kind == "VEC3":
            accessor.update(min=array.min(0).tolist(), max=array.max(0).tolist())
        return self._add("accessors", accessor)

    def mesh(self, geometry, material):
        arrays = {"POSITION": ("verts", "VEC3"), "NORMAL": ("normals", "VEC3"), "TEXCOORD_0": ("uvs", "VEC2")}
        attributes = {}
        for attribute, (key, kind) in arrays.items():
            array = np.asarray(geometry[key], "<f4")
            if attribute == "NORMAL":
                length = np.linalg.norm(array, axis=1, keepdims=True)
                array = np.where(length > 1e-6, array / np.maximum(length, 1e-6), [0, 1, 0]).astype("<f4")
            attributes[attribute] = self._accessor(array, kind, FLOAT, 34962)
        indices = np.asarray(geometry["faces"], "<u4").reshape(-1)
        primitive = {"attributes": attributes, "material": material,
                     "indices": self._accessor(indices, "SCALAR", UINT, 34963)}
        return self._add("meshes", {"primitives": [primitive]})

    def texture(self, png, name):
        image = self._add("images", {"bufferView": self._view(png), "mimeType": "image/png", "name": name})
        return self._add("textures", {"source": image, "sampler": 0})

    def material(self, name, texture=None, color=(1, 1, 1), double_sided=False, alpha="OPAQUE", unlit=False):
        pbr = {"baseColorFactor": [*color, 1.0], "metallicFactor": 0.0, "roughnessFactor": 0.7}
        if texture is not None:
            pbr["baseColorTexture"] = {"index": texture}
        material = {"name": name, "pbrMetallicRoughness": pbr, "doubleSided": double_sided, "alphaMode": alpha}
        if alpha == "MASK":
            material["alphaCutoff"] = 0.3
        if unlit:
            material["extensions"] = {"KHR_materials_unlit": {}}
            self.doc["extensionsUsed"] = ["KHR_materials_unlit"]
        return self._add("materials", material)

    def node(self, name, mesh=None, translation=None, rotation=None, scale=None, parent=None):
        node = {"name": name}
        for key, value in (("mesh", mesh), ("translation", translation), ("rotation", rotation), ("scale", scale)):
            if value is not None:
                node[key] = value
        index = self._add("nodes", node)
        if parent is None:
            self.doc["scenes"][0]["nodes"].append(index)
        else:
            self.doc["nodes"][parent].setdefault("children", []).append(index)
        return index

    def write(self, path):
        blob = bytes(self.blob) + b"\0" * (-len(self.blob) % 4)
        doc = {**{k: v for k, v in self.doc.items() if v != []}, "buffers": [{"byteLength": len(blob)}]}
        text = json.dumps(doc, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        total = 12 + 8 + len(text) + 8 + len(blob)
        with open(path, "wb") as handle:
            handle.write(struct.pack("<4sII", b"glTF", 2, total))
            handle.write(struct.pack("<I4s", len(text), b"JSON") + text)
            handle.write(struct.pack("<I4s", len(blob), b"BIN\0") + blob)
