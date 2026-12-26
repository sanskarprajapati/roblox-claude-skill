import json
import shutil

import pytest

from check_video import check, scan
from common import ToolError, run
from contact_sheet import sheet
from mix import mix

pytestmark = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg is not installed")


def tone(path, freq, secs, vol=0.3):
    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"sine=frequency={freq}:duration={secs}", "-af", f"volume={vol}", path])
    return path


def video(path, src="testsrc2=s=1080x1920:r=30", secs=1):
    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"{src}:d={secs}", "-pix_fmt", "yuv420p", path])
    return path


def test_mix_hits_minus_14(tmp_path):
    voice = tone(tmp_path / "voice.wav", 300, 3)
    music = tone(tmp_path / "music.wav", 110, 1)
    tone(tmp_path / "pop.wav", 900, 0.1)
    cues = tmp_path / "sfx.json"
    cues.write_text(json.dumps([{"t": 0.5, "file": "pop.wav"}]))
    out = tmp_path / "out" / "master.wav"
    result = mix(voice, out, music, cues)
    assert abs(float(result["input_i"]) + 14) < 1.0
    assert out.stat().st_size > 100_000


def test_mix_without_extras_and_missing_files(tmp_path):
    assert (mix(tone(tmp_path / "v.wav", 300, 2), tmp_path / "m.wav"))["input_i"]
    with pytest.raises(ToolError, match="Voice file not found"):
        mix(tmp_path / "nope.wav", tmp_path / "m.wav")
    cues = tmp_path / "sfx.json"
    cues.write_text('[{"t": 0, "file": "ghost.wav"}]')
    with pytest.raises(ToolError, match="not found"):
        mix(tmp_path / "v.wav", tmp_path / "m.wav", sfx=cues)


def test_check_video_pass_and_fail(tmp_path):
    good = video(tmp_path / "good.mp4")
    shots = tmp_path / "shots.json"
    shots.write_text(json.dumps([{"f0": 0, "f1": 30}]))
    assert check(good, shots) == []
    shots.write_text(json.dumps([{"f0": 0, "f1": 90}]))
    assert any("frames" in f for f in check(good, shots))
    small = video(tmp_path / "small.mp4", "color=c=black:s=540x960:r=30")
    fails = check(small)
    assert any("size" in f for f in fails) and any("black" in f for f in fails)


def test_scan_finds_a_single_glitch_frame_but_not_a_cut_or_flash():
    a, b = bytes([60, 120] * 50), bytes([200, 40] * 50)
    assert scan([a, a, b, a, a]) == [(2, "one-frame glitch")]
    assert scan([a, a, b, b, b]) == []
    assert scan([a, a, bytes([255]) * 100, a], flash_frames=[2]) == []


def test_contact_sheet(tmp_path):
    stills = tmp_path / "stills"
    stills.mkdir()
    for i in range(3):
        run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=red:s=108x192", "-frames:v", "1", stills / f"f{i}.jpg"])
    assert sheet(stills, tmp_path / "s.jpg", cols=2) == (3, 2)
    assert (tmp_path / "s.jpg").is_file()
    with pytest.raises(ToolError):
        sheet(tmp_path / "empty", tmp_path / "x.jpg")
