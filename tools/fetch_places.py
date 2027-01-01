#!/usr/bin/env python3
"""Fetches real places (360-degree photographs, Poly Haven, CC0) and packs them for the stage.

usage:  uv run tools/fetch_places.py pretville_street suburban_garden ...      names: https://polyhaven.com/hdris
writes: assets/places/<name>.jpg (the photograph, bright parts folded in) and <name>.bin (512x256, its full light)
"""
# /// script
# dependencies = ["numpy", "opencv-python-headless"]
# ///
import argparse, re, sys, tempfile, urllib.error, urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "places"
URL = "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/{size}/{name}_{size}.hdr"

def fetch(name: str, size: str, to: Path) -> Path:
    file = to / f"{name}_{size}.hdr"
    if file.exists(): return file
    req = urllib.request.Request(URL.format(size=size, name=name), headers={"User-Agent": "roblox-claude-skill"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r, open(file, "wb") as f:
            while chunk := r.read(1 << 20): f.write(chunk)
    except urllib.error.HTTPError as e:
        file.unlink(missing_ok=True); raise SystemExit(f"Poly Haven has no place called {name!r} in {size} ({e.code}). Names: https://polyhaven.com/hdris")
    except OSError as e:
        file.unlink(missing_ok=True); raise SystemExit(f"Could not download {name}: {e}")
    return file

def sky(name: str, out: Path) -> None:
    """marks the sky, so that things can stand behind the houses: grows outwards from the top as long as colours change slowly"""
    import cv2, numpy as np
    im = cv2.GaussianBlur(cv2.resize(cv2.imread(str(out / f"{name}.jpg")), (4096, 2048), interpolation=cv2.INTER_AREA), (0, 0), 1.6)
    m = np.zeros((2050, 4098), np.uint8)
    for x in range(0, 4096, 64):
        for y in (8, 120, 240, 400):
            if m[y + 1, x + 1] == 0: cv2.floodFill(im, m, (x, y), 0, (2, 2, 2), (2, 2, 2), 4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8))
    m = cv2.morphologyEx(m[1:-1, 1:-1], cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); m[1200:] = 0
    cv2.imwrite(str(out / f"{name}.sky.png"), cv2.dilate(m, np.ones((3, 3), np.uint8)))
    print(f"{name}: {100 * (m > 0).mean():.0f}% of the picture is sky (look at {name}.sky.png: houses must be black)")

def pack(src: Path, name: str, out: Path) -> None:
    import cv2, numpy as np
    img = cv2.imread(str(src), cv2.IMREAD_UNCHANGED)
    if img is None: raise SystemExit(f"{src} is not a readable .hdr file; delete it and try again")
    img = np.maximum(img, 0)
    small = cv2.cvtColor(cv2.resize(img, (512, 256), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGBA).astype("<f4")
    fold = float(np.median(small[..., :3].max(-1))) * 6                     # light far above this is squeezed, never cut
    jpg = np.round(255 * (img / (img + fold)) ** (1 / 2.2)).astype(np.uint8)
    out.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out / f"{name}.jpg"), jpg, [cv2.IMWRITE_JPEG_QUALITY, 93])
    small[..., 3] = fold; (out / f"{name}.bin").write_bytes(small[::-1].tobytes())          # bottom row first, as WebGL wants
    print(f"{name}: {(out / f'{name}.jpg').stat().st_size / 1e6:.0f} MB")

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("names", nargs="+"); ap.add_argument("--size", default="8k", choices=["4k", "8k"]); ap.add_argument("--from-dir", type=Path, help="use .hdr files that are already here")
    ap.add_argument("--sky", action="store_true", help="also cut out the sky (towns with clear roof lines)")
    a = ap.parse_args()
    if bad := [n for n in a.names if not re.fullmatch(r"[a-z0-9_-]+", n)]: sys.exit(f"Not a place name: {bad[0]!r}")
    with tempfile.TemporaryDirectory(dir=OUT.parent) as tmp:
        for n in a.names:
            if (OUT / f"{n}.jpg").exists() and (OUT / f"{n}.bin").exists(): print(f"{n}: already here")
            else: pack(fetch(n, a.size, a.from_dir or Path(tmp)), n, OUT)
            if a.sky: sky(n, OUT)
