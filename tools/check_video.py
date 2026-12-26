#!/usr/bin/env python3
"""Check a finished render: size, frame rate, length against shots.json, loudness, black or broken frames.
Exit code 0 = fine, 1 = a check failed, 2 = could not run.

  python3 tools/check_video.py template/out/episode.mp4 --shots template/episode/shots.json
"""
import argparse
import json
import re
from pathlib import Path

from common import FPS, ToolError, main_guard, read_json, run

WIDTH, HEIGHT = 1080, 1920
SMALL_W, SMALL_H = 45, 80
LUFS, LUFS_SLACK = -14.0, 1.5
BLACK_MEAN = 10.0
FLAT_SPREAD = 2.0
SPIKE_MIN, SPIKE_RATIO = 9.0, 2.5


def probe(path):
    out, _ = run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate,nb_frames:format=duration",
                  "-of", "json", path])
    d = json.loads(out)
    video = next((s for s in d["streams"] if s["codec_type"] == "video"), None)
    if video is None:
        raise ToolError(f"{path} has no video stream")
    return video, any(s["codec_type"] == "audio" for s in d["streams"]), float(d["format"]["duration"])


def frames_of(path):
    """every frame shrunk to 45x80 grey, as bytes"""
    raw, _ = run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={SMALL_W}:{SMALL_H}:flags=area,format=gray",
                  "-f", "rawvideo", "-"], binary=True)
    size = SMALL_W * SMALL_H
    return [raw[i:i + size] for i in range(0, len(raw) - size + 1, size)]


def diff(a, b):
    return sum(abs(x - y) for x, y in zip(a, b)) / len(a)


def scan(frames, flash_frames=()):
    """[(frame, reason)] for black, single-colour or one-off glitch frames. flash_frames: intended white flashes"""
    skip = {f + k for f in flash_frames for k in range(-1, 6)}
    bad = []
    for i, fr in enumerate(frames):
        mean = sum(fr) / len(fr)
        if mean < BLACK_MEAN:
            bad.append((i, "black frame"))
        elif i not in skip and sum(abs(v - mean) for v in fr) / len(fr) < FLAT_SPREAD:
            bad.append((i, "single-colour frame"))
    for i in range(1, len(frames) - 1):
        if i in skip:
            continue
        before, after = diff(frames[i - 1], frames[i]), diff(frames[i], frames[i + 1])
        if min(before, after) > SPIKE_MIN and min(before, after) > SPIKE_RATIO * diff(frames[i - 1], frames[i + 1]):
            bad.append((i, "one-frame glitch"))
    return bad


def loudness(path):
    _, err = run(["ffmpeg", "-hide_banner", "-i", path, "-map", "0:a", "-af", "ebur128", "-f", "null", "-"])
    found = re.findall(r"I:\s+(-?[\d.]+|-inf)\s+LUFS", err)
    if not found:
        raise ToolError("Could not measure loudness")
    return float(found[-1])


def check(path, shots=None):
    """returns the list of failures (empty = good) and prints what it looked at"""
    if not Path(path).is_file():
        raise ToolError(f"Video not found: {path}")
    video, has_audio, secs = probe(path)
    fails = []
    if (video["width"], video["height"]) != (WIDTH, HEIGHT):
        fails.append(f"size is {video['width']}x{video['height']}, expected {WIDTH}x{HEIGHT}")
    num, den = (int(x) for x in video["r_frame_rate"].split("/"))
    if abs(num / den - FPS) > 0.01:
        fails.append(f"frame rate is {num / den:.2f}, expected {FPS}")
    frames = frames_of(path)
    flashes = []
    if shots:
        rows = read_json(shots)
        want = rows[-1]["f1"]
        flashes = [r["f0"] for r in rows if r.get("flash")]
        if abs(len(frames) - want) > 1:
            fails.append(f"{len(frames)} frames, but shots.json ends at frame {want}")
    for i, why in scan(frames, flashes)[:10]:
        fails.append(f"frame {i} ({i / FPS:.2f} s): {why}")
    lufs = loudness(path) if has_audio else None
    if lufs is not None and abs(lufs - LUFS) > LUFS_SLACK:
        fails.append(f"loudness is {lufs} LUFS, expected {LUFS} +/- {LUFS_SLACK}")
    sound = f"{lufs} LUFS" if has_audio else "no audio (silent draft)"
    print(f"{path}: {video['width']}x{video['height']}, {len(frames)} frames, {secs:.2f} s, {sound}")
    return fails


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video")
    ap.add_argument("--shots", help="shots.json to compare the length with")
    a = ap.parse_args()
    fails = check(a.video, a.shots)
    for f in fails:
        print("FAIL:", f)
    print("check failed" if fails else "all checks passed")
    return 1 if fails else 0


if __name__ == "__main__":
    main_guard(main)
