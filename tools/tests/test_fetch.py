"""fetching places, props and motion: wrong names stop before anything is downloaded"""
import subprocess
import sys
from pathlib import Path

import pytest

TOOLS = Path(__file__).resolve().parent.parent


def tool(name, *args):
    return subprocess.run([sys.executable, TOOLS / name, *args], capture_output=True, text=True)


@pytest.mark.parametrize("bad", ["../secret", "a/b", "x?y"])
def test_model_names_cannot_leave_the_folder(bad):
    done = tool("fetch_models.py", bad)
    assert done.returncode != 0 and "Not a model name" in done.stderr


def test_help():
    assert "polyhaven.com/models" in tool("fetch_models.py", "--help").stdout
