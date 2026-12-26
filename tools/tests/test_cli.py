"""the command lines people actually type"""
import json
import shutil
import sys

import pytest

import build_shotlist
import check_video
import contact_sheet
import estimate_words
import mix
from common import ToolError, main_guard, read_json, run
from test_media import tone, video


def call(monkeypatch, module, *args):
    monkeypatch.setattr(sys, "argv", [module.__name__, *map(str, args)])
    return module.main()


def test_script_to_shotlist(tmp_path, monkeypatch):
    script = tmp_path / "s.txt"
    script.write_text("In this town, the floor is lava. Nobody minds it at all.")
    call(monkeypatch, estimate_words, script, "-o", tmp_path / "w.json")
    spec = tmp_path / "spec.json"
    spec.write_text(json.dumps([{"words": 3}, {"words": 4}, {"words": 5}]))
    call(monkeypatch, build_shotlist, tmp_path / "w.json", spec, "-o", tmp_path / "shots.json", "--allow-pace")
    assert len(read_json(tmp_path / "shots.json")) == 3
    with pytest.raises(ToolError, match="Script not found"):
        call(monkeypatch, estimate_words, tmp_path / "none.txt")


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg is not installed")
def test_media_commands(tmp_path, monkeypatch):
    call(monkeypatch, mix, tone(tmp_path / "v.wav", 300, 2), "-o", tmp_path / "m.wav")
    assert call(monkeypatch, check_video, video(tmp_path / "a.mp4")) == 0
    assert call(monkeypatch, check_video, video(tmp_path / "b.mp4", "color=c=black:s=1080x1920:r=30")) == 1
    (tmp_path / "st").mkdir()
    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=red:s=108x192", "-frames:v", "1", tmp_path / "st" / "a.jpg"])
    call(monkeypatch, contact_sheet, tmp_path / "st", "-o", tmp_path / "sheet.jpg")


def test_errors_are_short_and_exit_2(tmp_path, capsys):
    bad = tmp_path / "bad.json"
    bad.write_text("{")
    for fn in (lambda: read_json(bad), lambda: read_json(tmp_path / "missing.json"), lambda: run(["definitely-not-a-command"])):
        with pytest.raises(SystemExit) as e:
            main_guard(fn)
        assert e.value.code == 2
    assert "error:" in capsys.readouterr().err
