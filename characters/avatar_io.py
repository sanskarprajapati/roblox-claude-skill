"""Read, write and check avatar folders (avatar.json + body.png + accessory textures)."""
import copy
import json
import re
import shutil
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
AVATARS = REPO / "assets" / "avatars"
NAME_RE = re.compile(r"[a-z0-9][a-z0-9_-]{0,31}")
JOINTS = ("Torso", "Head", "Left Arm", "Right Arm", "Left Leg", "Right Leg")


def check_name(name):
    """Return the name if it is a safe folder name, else raise (blocks path traversal)."""
    if not isinstance(name, str) or not NAME_RE.fullmatch(name):
        raise ValueError(f"bad character name {name!r}: use a-z, 0-9, '_' or '-' (max 32)")
    return name


def check_file(filename):
    """Texture names come from avatar.json, so they must be plain file names."""
    if not isinstance(filename, str) or Path(filename).name != filename or filename.startswith("."):
        raise ValueError(f"unsafe file name in avatar.json: {filename!r}")
    return filename


def load(folder):
    path = Path(folder) / "avatar.json"
    if not path.is_file():
        raise FileNotFoundError(f"not an avatar folder (no avatar.json): {folder}")
    data = json.loads(path.read_text(encoding="utf-8"))
    missing = [j for j in JOINTS if j not in data.get("parts", {})]
    if missing:
        raise ValueError(f"{path}: missing parts {missing}")
    for acc in data.get("accessories", []):
        if acc.get("texture"):
            check_file(acc["texture"])
    return data


def save(folder, data):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "avatar.json").write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")


def find(name, roots=None):
    """Folder of a character: a path, or a name looked up in fetched/ then starter/."""
    if Path(name, "avatar.json").is_file():
        return Path(name)
    check_name(name)
    for root in roots or (AVATARS / "fetched", AVATARS / "starter"):
        if (Path(root) / name / "avatar.json").is_file():
            return Path(root) / name
    raise FileNotFoundError(f"no character called {name!r}")


def clone(src_folder, dst_folder, name):
    """Copy a character to a new folder and return its (new) data. The source is not touched."""
    check_name(name)
    src, dst = Path(src_folder), Path(dst_folder)
    data = load(src)
    if dst.resolve() == src.resolve():
        raise ValueError("source and destination are the same folder")
    if dst.exists():
        if not (dst / "avatar.json").is_file():
            raise ValueError(f"refusing to replace a folder that is not an avatar: {dst}")
        shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns("*.glb"))
    result = {**copy.deepcopy(data), "name": name}
    save(dst, result)
    return result
