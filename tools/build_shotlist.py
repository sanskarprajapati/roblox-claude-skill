#!/usr/bin/env python3
"""words.json + a simple shot spec -> shots.json.

The spec is a JSON list, one entry per shot, in order:
  {"text": "the words this shot covers", "cam": "push", "size": 14, "flash": false, "see": "what we see"}
"text" must repeat the script's words (punctuation and capitals do not matter). "words": 4 may be used instead.
Checks: every word covered once, no gaps, each shot 0.6-3.5 s, average shot 1.3-1.8 s.

  python3 tools/build_shotlist.py template/episode/words.json template/episode/shots.spec.json -o template/episode/shots.json
"""
import argparse
import re

from common import FPS, ToolError, main_guard, read_json, write_json

CAMS = ("push", "pull", "whip", "drift", "pan", "crane", "static")
TAIL = 0.35
AVG_RANGE = (1.3, 1.8)
SHOT_RANGE = (0.6, 3.5)


def norm(w):
    return re.sub(r"[^a-z0-9]", "", w.lower())


def check_words(words):
    if not isinstance(words, list) or not words:
        raise ToolError("words.json must be a non-empty list of {w, t0, t1}")
    prev = 0.0
    for i, w in enumerate(words):
        if not isinstance(w, dict) or not {"w", "t0", "t1"} <= w.keys():
            raise ToolError(f"words.json entry {i} needs the keys w, t0, t1")
        if w["t1"] < w["t0"] or w["t0"] < prev - 1e-6:
            raise ToolError(f"words.json entry {i} ({w['w']!r}) is out of order or ends before it starts")
        prev = w["t0"]


def span(words, start, entry, n):
    """index after the last word of this shot"""
    if "words" in entry:
        count = entry["words"]
        if not isinstance(count, int) or count < 1 or start + count > len(words):
            raise ToolError(f"shot {n}: 'words' must be a positive number within the script")
        return start + count
    want = [norm(t) for t in str(entry.get("text", "")).split() if norm(t)]
    if not want:
        raise ToolError(f"shot {n}: give 'text' (the words it covers) or 'words' (a count)")
    have = [norm(w["w"]) for w in words[start:start + len(want)]]
    if have != want:
        heard = " ".join(w["w"] for w in words[start:start + len(want)])
        raise ToolError(f"shot {n}: text {entry['text']!r} does not match the next script words {heard!r}")
    return start + len(want)


def split(words, spec):
    if not isinstance(spec, list) or not spec:
        raise ToolError("The shot spec must be a non-empty JSON list")
    ranges, i = [], 0
    for n, entry in enumerate(spec, 1):
        if not isinstance(entry, dict):
            raise ToolError(f"shot {n}: every entry must be an object")
        j = span(words, i, entry, n)
        ranges.append((i, j))
        i = j
    if i != len(words):
        left = " ".join(w["w"] for w in words[i:])
        raise ToolError(f"these words have no shot: {left!r}")
    return ranges


def build(words, spec, allow_pace=False):
    check_words(words)
    ranges = split(words, spec)
    starts = [0] + [round(words[i]["t0"] * FPS) for i, _ in ranges[1:]]
    ends = starts[1:] + [round((words[-1]["t1"] + TAIL) * FPS)]
    rows = []
    for n, (entry, (i, j), f0, f1) in enumerate(zip(spec, ranges, starts, ends), 1):
        cam = entry.get("cam", "push")
        if cam not in CAMS:
            raise ToolError(f"shot {n}: unknown cam {cam!r}; use one of {', '.join(CAMS)}")
        dur = (f1 - f0) / FPS
        if not allow_pace and not SHOT_RANGE[0] <= dur <= SHOT_RANGE[1]:
            raise ToolError(f"shot {n} lasts {dur:.2f} s; keep shots between {SHOT_RANGE[0]} and {SHOT_RANGE[1]} s")
        rows.append({
            "n": n, "f0": f0, "f1": f1, "t0": round(f0 / FPS, 3), "t1": round(f1 / FPS, 3), "words": [i, j],
            "text": " ".join(w["w"] for w in words[i:j]), "see": entry.get("see", ""), "cam": cam,
            "size": entry.get("size", 14), "flash": bool(entry.get("flash", False)),
        })
    avg = rows[-1]["t1"] / len(rows)
    if not allow_pace and not AVG_RANGE[0] <= avg <= AVG_RANGE[1]:
        raise ToolError(f"average shot is {avg:.2f} s; aim for {AVG_RANGE[0]}-{AVG_RANGE[1]} s (split or merge shots, or use --allow-pace)")
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("words")
    ap.add_argument("spec")
    ap.add_argument("-o", "--out", default="shots.json")
    ap.add_argument("--allow-pace", action="store_true", help="skip the shot length checks")
    a = ap.parse_args()
    rows = build(read_json(a.words), read_json(a.spec), a.allow_pace)
    write_json(a.out, rows)
    print(f"{len(rows)} shots, {rows[-1]['t1']:.1f} s, average {rows[-1]['t1'] / len(rows):.2f} s -> {a.out}")


if __name__ == "__main__":
    main_guard(main)
