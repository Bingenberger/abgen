import pytest
from conftest import ton

import sprechen


def test_sprechtext():
    assert (sprechen.sprechtext("Speichere die .ablatt als PDF, z. B. für ★★")
            == "Speichere die A-Blatt als P D F, zum Beispiel für zwei Sterne")


def test_sprechtext_abgen_und_sterne():
    assert sprechen.sprechtext("abgen: ★ und ★★★, Hilfe F1") == "ab-gen: ein Stern und drei Sterne, Hilfe F eins"


def _gemockt(monkeypatch, frequenzen, aufrufe):
    def falsch_vertonen(text, ziel, stimme, engine, seed):
        aufrufe.append(seed)
        hz = frequenzen[len(aufrufe) - 1]
        ton(ziel, f"0.5*sin(2*PI*{hz}*t)*gt(sin(2*PI*3*t)\\,0)")
    monkeypatch.setattr(sprechen, "_vertonen", falsch_vertonen)


def test_abweichung_loest_neuversuch_aus(tmp_path, monkeypatch):
    aufrufe = []
    _gemockt(monkeypatch, [260, 182], aufrufe)
    sprechen.vertonen("Hallo.", tmp_path / "a.wav", "Stimme", "omnivoice", referenz_hz=180)
    assert aufrufe == [1, 2]


def test_dauerhafte_abweichung_bricht_ab(tmp_path, monkeypatch):
    aufrufe = []
    _gemockt(monkeypatch, [260, 260, 260], aufrufe)
    with pytest.raises(SystemExit, match="Tonhöhe"):
        sprechen.vertonen("Hallo.", tmp_path / "a.wav", "Stimme", "omnivoice", referenz_hz=180)
    assert len(aufrufe) == 3


def test_ohne_referenz_keine_tonhoehenpruefung(tmp_path, monkeypatch):
    aufrufe = []
    _gemockt(monkeypatch, [260], aufrufe)
    sprechen.vertonen("Hallo.", tmp_path / "a.wav", "Stimme", "omnivoice", referenz_hz=None)
    assert aufrufe == [1]


def test_abgen_nur_als_ganzes_wort():
    assert sprechen.sprechtext("Das wird dir abgenommen.") == "Das wird dir abgenommen."
