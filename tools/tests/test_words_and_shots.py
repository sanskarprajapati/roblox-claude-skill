import pytest

from build_shotlist import build
from common import FPS, ToolError
from estimate_words import MAX_GAP, estimate

SCRIPT = "In this town, nobody walks. Everyone hops to school. Leo hops the highest of all."
SPEC = [{"text": "In this town, nobody walks."}, {"text": "everyone hops to school"},
        {"text": "Leo hops the highest of all.", "cam": "pull"}]


def test_estimate_pace_and_gaps():
    words = estimate(SCRIPT)
    assert len(words) == len(SCRIPT.split())
    assert 2.6 < len(words) / words[-1]["t1"] < 3.6
    gaps = [b["t0"] - a["t1"] for a, b in zip(words, words[1:])]
    assert max(gaps) <= MAX_GAP and min(gaps) >= 0
    assert gaps[4] > gaps[0]  # a full stop pauses longer than a space


def test_estimate_rejects_empty_and_bad_pace():
    with pytest.raises(ToolError):
        estimate("   ")
    with pytest.raises(ToolError):
        estimate(SCRIPT, 0)


def test_shotlist_covers_every_frame():
    words = estimate(SCRIPT)
    rows = build(words, SPEC, style="cuts")
    assert rows[0]["f0"] == 0
    assert all(a["f1"] == b["f0"] for a, b in zip(rows, rows[1:]))
    assert rows[-1]["f1"] >= round(words[-1]["t1"] * FPS)
    assert rows[-1]["words"][1] == len(words)
    assert rows[-1]["cam"] == "pull"


def test_shotlist_accepts_word_counts():
    words = estimate(SCRIPT)
    rows = build(words, [{"words": 5}, {"words": 4}, {"words": 6}], style="cuts")
    assert [r["words"] for r in rows] == [[0, 5], [5, 9], [9, 15]]


@pytest.mark.parametrize("spec, message", [
    (SPEC[:-1], "have no shot"),
    ([{"text": "something else"}], "does not match"),
    ([{"words": 15}], "lasts"),
    ([{**SPEC[0], "cam": "spin"}] + SPEC[1:], "unknown cam"),
    (SPEC[:1] + [{**SPEC[1], "join": "spin"}] + SPEC[2:], "unknown join"),
    ([], "non-empty"),
])
def test_shotlist_errors(spec, message):
    with pytest.raises(ToolError, match=message):
        build(estimate(SCRIPT), spec, style="cuts")


def test_shotlist_pace_check():
    words = estimate(SCRIPT, 2.2)
    with pytest.raises(ToolError, match="average shot"):
        build(words, [{"words": 5}, {"words": 4}, {"words": 6}], style="cuts")
    assert len(build(words, [{"words": 5}, {"words": 4}, {"words": 6}], allow_pace=True)) == 3


@pytest.mark.parametrize("words", [[], [{"w": "a"}], [{"w": "a", "t0": 1, "t1": 0}]])
def test_shotlist_rejects_bad_words(words):
    with pytest.raises(ToolError):
        build(words, SPEC)


def test_shotlist_does_not_change_inputs():
    words = estimate(SCRIPT)
    copy = [dict(w) for w in words]
    spec = [dict(s) for s in SPEC]
    build(words, spec, style="cuts")
    assert words == copy and spec == SPEC


def test_styles_choose_joins_and_lead():
    words = estimate(SCRIPT)
    glide, cuts = build(words, SPEC, allow_pace=True), build(words, SPEC, style="cuts")
    assert [r["join"] for r in glide] == ["cut", "melt", "melt"]
    assert [r["join"] for r in cuts] == ["cut", "cut", "cut"]
    assert glide[1]["f0"] == cuts[1]["f0"] - 6  # seen a moment before it is named
    assert build(words, [SPEC[0], {**SPEC[1], "flash": True}, SPEC[2]], allow_pace=True)[1]["join"] == "cut"
