#!/usr/bin/env python3
"""Put still frames side by side in one image so you can look at every shot at once.

  python3 tools/contact_sheet.py template/out/stills -o template/out/sheet.jpg --cols 5
"""
import argparse
import tempfile
from pathlib import Path

from common import ToolError, main_guard, run

CELL_W, CELL_H = 270, 480


def sheet(folder, out, cols=5):
    files = sorted(Path(folder).glob("*.jpg")) + sorted(Path(folder).glob("*.png"))
    if not files:
        raise ToolError(f"No .jpg or .png stills in {folder}")
    if cols < 1:
        raise ToolError("--cols must be at least 1")
    rows = (len(files) + cols - 1) // cols
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for i, f in enumerate(files):
            run(["ffmpeg", "-y", "-v", "error", "-i", f, "-vf", f"scale={CELL_W}:{CELL_H}", Path(tmp) / f"c{i:04d}.png"])
        tile = f"tile={cols}x{rows}:padding=4:margin=4:color=white"
        run(["ffmpeg", "-y", "-v", "error", "-framerate", "1", "-i", Path(tmp) / "c%04d.png", "-vf", tile,
             "-frames:v", "1", "-q:v", "3", out])
    return len(files), rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("folder")
    ap.add_argument("-o", "--out", default="sheet.jpg")
    ap.add_argument("--cols", type=int, default=5)
    a = ap.parse_args()
    n, rows = sheet(a.folder, a.out, a.cols)
    print(f"{n} stills in {rows} rows -> {a.out} (left to right, top to bottom)")


if __name__ == "__main__":
    main_guard(main)
