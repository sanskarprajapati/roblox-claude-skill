"""Small shared helpers for the tools: errors, JSON files, ffmpeg calls. Standard library only."""
import json
import subprocess
import sys
from pathlib import Path

FPS = 30


class ToolError(Exception):
    """A problem the user can fix; printed without a traceback."""


def read_json(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise ToolError(f"File not found: {path}")
    except json.JSONDecodeError as e:
        raise ToolError(f"{path} is not valid JSON (line {e.lineno}: {e.msg})")


def write_json(path, data):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def run(cmd, binary=False):
    """run a command; raises ToolError with the end of stderr when it fails. Returns (stdout, stderr)"""
    try:
        p = subprocess.run([str(c) for c in cmd], capture_output=True, check=False)
    except FileNotFoundError:
        raise ToolError(f"'{cmd[0]}' is not installed or not on PATH (ffmpeg and ffprobe are required)")
    err = p.stderr.decode("utf-8", "replace")
    if p.returncode != 0:
        raise ToolError(f"{cmd[0]} failed:\n" + "\n".join(err.strip().splitlines()[-8:]))
    return (p.stdout if binary else p.stdout.decode("utf-8", "replace")), err


def main_guard(fn):
    """run a tool's main() and turn ToolError into a short message and exit code 2"""
    try:
        sys.exit(fn() or 0)
    except ToolError as e:
        print(f"error: {e}", file=sys.stderr)
        sys.exit(2)
