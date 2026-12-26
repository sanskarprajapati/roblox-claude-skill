#!/usr/bin/env python3
"""Mix a voice recording with optional music and sound effects into master.wav at -14 LUFS.

  python3 tools/mix.py voice.wav --music assets/music/x.mp3 --sfx template/episode/sfx.json -o template/public/audio/master.wav

sfx.json: [{"t": 1.2, "file": "pop.wav", "gain_db": -6}]  ("file" is looked up next to the json, then in assets/sfx).
The music is set about 15 dB under the voice and loops if it is short. Final pass: two-pass ffmpeg loudnorm.
"""
import argparse
import json
import re
import tempfile
from pathlib import Path

from common import ToolError, main_guard, read_json, run

TARGET_I, TARGET_TP, TARGET_LRA = -14.0, -1.5, 11.0
MUSIC_UNDER_VOICE_DB = 15.0
SFX_DIR = Path(__file__).resolve().parent.parent / "assets" / "sfx"
RATE = 48000


def need_file(path, what):
    p = Path(path)
    if not p.is_file():
        raise ToolError(f"{what} not found: {path}")
    return p


def duration(path):
    out, _ = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path])
    return float(out.strip())


def measure(path):
    """loudnorm first pass: the numbers it prints as JSON"""
    f = f"loudnorm=I={TARGET_I}:TP={TARGET_TP}:LRA={TARGET_LRA}:print_format=json"
    _, err = run(["ffmpeg", "-hide_banner", "-i", path, "-af", f, "-f", "null", "-"])
    found = re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", err)
    if not found:
        raise ToolError(f"Could not measure the loudness of {path}")
    return json.loads(found[-1])


def find_sfx(name, cue_file):
    for base in (Path(cue_file).parent, SFX_DIR):
        p = base / name
        if p.is_file():
            return p
    raise ToolError(f"Sound effect {name!r} not found next to {cue_file} or in {SFX_DIR}")


def load_cues(cue_file):
    cues = read_json(cue_file)
    if not isinstance(cues, list):
        raise ToolError("The sfx cue file must be a JSON list")
    out = []
    for i, c in enumerate(cues):
        if not isinstance(c, dict) or "t" not in c or "file" not in c or float(c["t"]) < 0:
            raise ToolError(f"sfx cue {i} needs a time 't' >= 0 and a 'file'")
        out.append((float(c["t"]), find_sfx(c["file"], cue_file), float(c.get("gain_db", -6.0))))
    return out


def premix(voice, music, cues, out):
    """voice + music (ducked to a fixed level under the voice) + effects, not yet loudness matched"""
    length = duration(voice) + 0.35
    inputs = ["-i", voice]
    chain = [f"[0:a]aresample={RATE},aformat=channel_layouts=stereo,apad[v]"]
    mixed = ["[v]"]
    if music:
        gain = float(measure(voice)["input_i"]) - MUSIC_UNDER_VOICE_DB - float(measure(music)["input_i"])
        inputs += ["-stream_loop", "-1", "-i", music]
        fade = max(0.0, length - 0.8)
        chain.append(f"[1:a]aresample={RATE},aformat=channel_layouts=stereo,volume={gain:.2f}dB,afade=t=out:st={fade:.2f}:d=0.8[m]")
        mixed.append("[m]")
    first_cue = 2 if music else 1
    for k, (t, path, gain) in enumerate(cues):
        idx = first_cue + k
        inputs += ["-i", path]
        ms = int(t * 1000)
        chain.append(f"[{idx}:a]aresample={RATE},aformat=channel_layouts=stereo,volume={gain}dB,adelay={ms}|{ms}[s{k}]")
        mixed.append(f"[s{k}]")
    chain.append(f"{''.join(mixed)}amix=inputs={len(mixed)}:duration=longest:normalize=0[out]")
    run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(chain), "-map", "[out]",
         "-t", f"{length:.3f}", "-c:a", "pcm_f32le", out])


def normalise(src, out):
    m = measure(src)
    if m["input_i"] in ("-inf", "inf"):
        raise ToolError("The mix is silent; check the voice file")
    f = (f"loudnorm=I={TARGET_I}:TP={TARGET_TP}:LRA={TARGET_LRA}:measured_I={m['input_i']}:measured_TP={m['input_tp']}"
         f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    run(["ffmpeg", "-y", "-v", "error", "-i", src, "-af", f, "-ar", str(RATE), "-c:a", "pcm_s16le", out])


def mix(voice, out, music=None, sfx=None):
    need_file(voice, "Voice file")
    if music:
        need_file(music, "Music file")
    cues = load_cues(sfx) if sfx else []
    with tempfile.TemporaryDirectory() as tmp:
        raw = Path(tmp) / "premix.wav"
        premix(voice, music, cues, raw)
        normalise(raw, out)
    return measure(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("voice")
    ap.add_argument("--music")
    ap.add_argument("--sfx", help="cue list JSON")
    ap.add_argument("-o", "--out", default="master.wav")
    a = ap.parse_args()
    m = mix(a.voice, a.out, a.music, a.sfx)
    print(f"{a.out}: {m['input_i']} LUFS, true peak {m['input_tp']} dB")


if __name__ == "__main__":
    main_guard(main)
