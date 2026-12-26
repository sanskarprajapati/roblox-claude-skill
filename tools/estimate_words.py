#!/usr/bin/env python3
"""Make words.json from script.txt without any voice: about 3.2 words per second, sentence aware,
no silent gap longer than 0.4 s. Replace it with real timestamps once you have a voice recording.

  python3 tools/estimate_words.py template/episode/script.txt -o template/episode/words.json
"""
import argparse
import re
from pathlib import Path

from common import ToolError, main_guard, write_json

WPS = 3.2
LEAD = 0.04
SENTENCE_GAP = 0.25
COMMA_GAP = 0.12
WORD_GAP = 0.01
MAX_GAP = 0.4


def split_words(text):
    """[(word, pause_after_seconds)] with punctuation kept on the word"""
    words = text.split()
    if not words:
        raise ToolError("The script is empty")
    out = []
    for w in words:
        if re.search(r"[.?!…][\"')\]]*$", w):
            pause = SENTENCE_GAP
        elif re.search(r"[,;:]$", w):
            pause = COMMA_GAP
        else:
            pause = WORD_GAP
        out.append((w, min(pause, MAX_GAP)))
    return out


def weight(word):
    """longer words take longer to say"""
    return 2 + len(re.sub(r"[^\w]", "", word))


def estimate(text, wps=WPS):
    if wps <= 0:
        raise ToolError("words per second must be positive")
    words = split_words(text)
    total = len(words) / wps
    speaking = total - sum(p for _, p in words[:-1])
    speaking = max(speaking, total * 0.5)
    per_weight = speaking / sum(weight(w) for w, _ in words)
    t, out = LEAD, []
    for w, pause in words:
        end = t + weight(w) * per_weight
        out.append({"w": w, "t0": round(t, 3), "t1": round(end, 3)})
        t = end + pause
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("script")
    ap.add_argument("-o", "--out", default="words.json")
    ap.add_argument("--wps", type=float, default=WPS)
    a = ap.parse_args()
    path = Path(a.script)
    if not path.is_file():
        raise ToolError(f"Script not found: {path}")
    words = estimate(path.read_text(encoding="utf-8"), a.wps)
    write_json(a.out, words)
    print(f"{len(words)} words, {words[-1]['t1']:.1f} s -> {a.out}")


if __name__ == "__main__":
    main_guard(main)
