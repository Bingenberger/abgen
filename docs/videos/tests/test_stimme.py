import json

import stimme


def test_klonen_ruft_voicestudio_und_merkt_tonhoehe(tmp_path, monkeypatch, sinus):
    monkeypatch.setattr(stimme, "REFERENZ", tmp_path)
    sinus(200, "probe-3.wav")
    befehle = []
    monkeypatch.setattr(stimme, "_cli", lambda *args: befehle.append(list(args)))
    monkeypatch.setattr(stimme, "_vorhanden", lambda name: False)

    stimme.klonen(3)

    assert befehle == [["voices", "clone", "--name", "Erklaerstimme abgen", "--language", "de",
                        "--audio", str(tmp_path / "probe-3.wav"), "--ref-text", stimme.REFERENZTEXT]]
    assert abs(json.loads((tmp_path / "grundton.json").read_text())["hz"] - 200) < 5


def test_klonen_verweigert_bei_vorhandener_stimme(tmp_path, monkeypatch, sinus):
    monkeypatch.setattr(stimme, "REFERENZ", tmp_path)
    sinus(200, "probe-1.wav")
    monkeypatch.setattr(stimme, "_vorhanden", lambda name: True)
    monkeypatch.setattr(stimme, "_cli", lambda *args: (_ for _ in ()).throw(AssertionError("kein Aufruf")))
    import pytest
    with pytest.raises(SystemExit, match="gibt es schon"):
        stimme.klonen(1)
