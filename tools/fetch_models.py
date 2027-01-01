#!/usr/bin/env python3
"""Fetches scanned and hand-made real props (Poly Haven, CC0) as glTF.

usage:  uv run tools/fetch_models.py dining_table SchoolDesk_01 ...      names: https://polyhaven.com/models
writes: assets/real/<name>/<name>.gltf with its textures (1k); load it in shots as "real/<name>"
"""
import json, re, sys, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "real"
HEAD = {"User-Agent": "roblox-claude-skill"}
HOST = "https://dl.polyhaven.org/"

def get(url: str) -> bytes:
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEAD), timeout=60) as r: return r.read()

def fetch(name: str) -> None:
    folder = (OUT / name).resolve(); gltf = folder / f"{name}.gltf"
    if gltf.exists(): print(f"{name}: already here"); return
    try: main = json.loads(get(f"https://api.polyhaven.com/files/{name}"))["gltf"]["1k"]["gltf"]
    except (urllib.error.HTTPError, KeyError): raise SystemExit(f"Poly Haven has no model called {name!r}. Names: https://polyhaven.com/models")
    jobs = [(folder / rel, f["url"]) for rel, f in main["include"].items()]
    for to, url in jobs:
        if folder not in to.resolve().parents or not url.startswith(HOST): raise SystemExit(f"{name}: unexpected file {to} from {url}")
    def save(job):
        to, url = job; to.parent.mkdir(parents=True, exist_ok=True); to.write_bytes(get(url))
    with ThreadPoolExecutor(4) as pool: list(pool.map(save, jobs))
    gltf.write_bytes(get(main["url"]))          # written last, so a stopped download is not taken for a whole one
    print(f"{name}: {sum(f.stat().st_size for f in folder.rglob('*') if f.is_file()) / 1e6:.1f} MB")

if __name__ == "__main__":
    names = sys.argv[1:]
    if not names or names[0] in ("-h", "--help"): print(__doc__); sys.exit(0 if names else 1)
    if bad := [n for n in names if not re.fullmatch(r"\w+", n)]: sys.exit(f"Not a model name: {bad[0]!r}")
    for n in names: fetch(n)
