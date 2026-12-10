"""Prüft die Liste der Handbuch-Fotos (ohne Browser)."""
import re
import subprocess
import sys
from pathlib import Path

FOTOS = Path(__file__).resolve().parents[1] / "fotos" / "fotos.py"


def namen() -> list[str]:
    aus = subprocess.run([sys.executable, str(FOTOS), "--liste"], capture_output=True, text=True, check=True)
    return aus.stdout.split()


def test_liste_enthaelt_uebersicht():
    assert "uebersicht" in namen()


def test_namen_eindeutig_und_kebab():
    liste = namen()
    assert len(liste) == len(set(liste))
    assert all(re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", n) for n in liste)


def test_liste_wie_im_quelltext():
    # Das Bau-Skript liest die Namen per Muster aus fotos.py – beides muss übereinstimmen.
    im_text = re.findall(r'^foto\("([^"]+)"', FOTOS.read_text(), re.M)
    assert im_text == namen()


def test_ausschnitt_wird_in_die_aufnahme_geklemmt():
    sys.path.insert(0, str(FOTOS.parent))
    import fotos
    f = fotos.Foto("x", "v", "s", ausschnitt=(1800, 1000, 400, 400))
    assert fotos.ausschnitt(f) == (1800, 1000, 120, 80)
