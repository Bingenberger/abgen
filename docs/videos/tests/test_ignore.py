"""Videos, Tonspuren und Zwischenstände dürfen nie ins Repository."""

import subprocess
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[3]

IGNORIERT = [
    "docs/videos/fertig/01-erstes-blatt.mp4",
    "docs/videos/fertig/01-erstes-blatt.vtt",
    "docs/videos/ausgabe/x/aufnahme.mp4",
    "docs/videos/remotion/public/x/ton/intro.wav",
    "docs/videos/sprecher/referenz/probe-1.wav",
    "docs/videos/.venv/x",
    "docs/videos/irgendwo/clip.webm",
]
NICHT_IGNORIERT = [
    "docs/videos/aufnahme/werkzeug.py",
    "docs/videos/remotion/src/plaene/01-erstes-blatt.json",
    "docs/videos/sprecher/01-erstes-blatt.json",
]


def ignoriert(pfad: str) -> bool:
    return subprocess.run(["git", "check-ignore", "-q", "--no-index", pfad], cwd=REPO).returncode == 0


@pytest.mark.parametrize("pfad", IGNORIERT)
def test_videos_und_ton_sind_ignoriert(pfad):
    assert ignoriert(pfad), pfad


@pytest.mark.parametrize("pfad", NICHT_IGNORIERT)
def test_skripte_nicht_ignoriert(pfad):
    assert not ignoriert(pfad), pfad
