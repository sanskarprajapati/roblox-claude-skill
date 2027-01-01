#!/usr/bin/env python3
"""words.json + a simple shot spec -> shots.json.

The spec is a JSON list, one entry per shot, in order:
  {"text": "the words this shot covers", "join": "whip", "cam": "glide", "size": 14, "flash": false, "see": "what we see"}
"text" must repeat the script's words (punctuation and capitals do not matter). "words": 4 may be used instead.
"join" is how the shot begins: whip (camera swing), melt (both shots dissolve while moving) or cut.

Two styles:
  --style glide (default)  long gliding shots, 1.2-12 s, 2.2-7 s on average, joins without hard cuts
  --style cuts             fast hard cuts, 0.6-3.5 s, 1.3-1.8 s on average

  python3 tools/build_shotlist.py template/episode/words.json template/episode/shots.spec.json -o template/episode/shots.json
"""
import argparse
import re

from common import FPS, ToolError, main_guard, read_json, write_json

CAMS = ("glide", "push", "pull", "whip", "drift", "pan", "crane", "static")
TAIL = 0.35
JOINS = ("cut", "melt", "whip")
# lead: frames a shot starts before its first word, so things are seen before they are named
STYLES = {
    "glide": {"shot": (1.2, 12.0), "avg": (2.2, 7.0), "join": "melt", "cam": "glide", "lead": 6},
    "cuts": {"shot": (0.6, 3.5), "avg": (1.3, 1.8), "join": "cut", "cam": "push", "lead": 0},
}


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


def join_of(entry, n, style):
    if n == 1:
        return "cut"
    join = entry.get("join", "cut" if entry.get("flash") else style["join"])
    if join not in JOINS:
        raise ToolError(f"shot {n}: unknown join {join!r}; use one of {', '.join(JOINS)}")
    return join


def build(words, spec, allow_pace=False, style="glide"):
    style = STYLES[style]
    shot_range, avg_range = style["shot"], style["avg"]
    check_words(words)
    ranges = split(words, spec)
    starts = [0] + [max(1, round(words[i]["t0"] * FPS) - style["lead"]) for i, _ in ranges[1:]]
    ends = starts[1:] + [round((words[-1]["t1"] + TAIL) * FPS)]
    rows = []
    for n, (entry, (i, j), f0, f1) in enumerate(zip(spec, ranges, starts, ends), 1):
        cam = entry.get("cam", style["cam"])
        if cam not in CAMS:
            raise ToolError(f"shot {n}: unknown cam {cam!r}; use one of {', '.join(CAMS)}")
        dur = (f1 - f0) / FPS
        if not allow_pace and not shot_range[0] <= dur <= shot_range[1]:
            raise ToolError(f"shot {n} lasts {dur:.2f} s; keep shots between {shot_range[0]} and {shot_range[1]} s")
        rows.append({
            "n": n, "f0": f0, "f1": f1, "t0": round(f0 / FPS, 3), "t1": round(f1 / FPS, 3), "words": [i, j],
            "text": " ".join(w["w"] for w in words[i:j]), "see": entry.get("see", ""), "cam": cam,
            "size": entry.get("size", 14), "flash": bool(entry.get("flash", False)), "join": join_of(entry, n, style),
        })
    avg = rows[-1]["t1"] / len(rows)
    if not allow_pace and not avg_range[0] <= avg <= avg_range[1]:
        raise ToolError(f"average shot is {avg:.2f} s; aim for {avg_range[0]}-{avg_range[1]} s (split or merge shots, or use --allow-pace)")
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("words")
    ap.add_argument("spec")
    ap.add_argument("-o", "--out", default="shots.json")
    ap.add_argument("--allow-pace", action="store_true", help="skip the shot length checks")
    ap.add_argument("--style", choices=sorted(STYLES), default="glide")
    a = ap.parse_args()
    try:
        rows = build(read_json(a.words), read_json(a.spec), a.allow_pace, a.style)
    except ToolError as e:
        raise ToolError(f"{e}\n{a.out} was NOT updated") from e
    write_json(a.out, rows)
    print(f"{len(rows)} shots, {rows[-1]['t1']:.1f} s, average {rows[-1]['t1'] / len(rows):.2f} s -> {a.out}")


if __name__ == "__main__":
    main_guard(main)
