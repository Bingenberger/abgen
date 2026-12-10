"""Aufnahme der HTML-Fassung: Video, Szenenmarken, neuer Tab, Download, Druck, Bildsuche."""

import json
import os
import subprocess
import time

import pytest

import demo
import werkzeug


def ffprobe(datei, eintrag):
    return subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                           f"stream={eintrag}", "-of", "csv=p=0", str(datei)],
                          capture_output=True, text=True, check=True).stdout.strip()


# ---------------------------------------------------------------- ohne Browser

def test_html_veraltet(tmp_path):
    html = tmp_path / "abgen.html"
    quelle = tmp_path / "src" / "App.tsx"
    quelle.parent.mkdir()
    quelle.write_text("x")
    html.write_text("<html>")
    alt = time.time() - 100
    os.utime(quelle, (alt, alt))
    assert not demo.veraltet(html, [quelle.parent])
    quelle.touch()
    assert demo.veraltet(html, [quelle.parent])


def test_html_fehlt_ist_veraltet(tmp_path):
    assert demo.veraltet(tmp_path / "gibt-es-nicht.html", [tmp_path])


# ---------------------------------------------------------------- mit Browser

@pytest.fixture(scope="session")
def html():
    return demo.html_datei()


@pytest.fixture
def ausgabe(tmp_path, monkeypatch, html):
    monkeypatch.setattr(werkzeug, "AUSGABE", tmp_path)
    return tmp_path


def test_mini_aufnahme(ausgabe):
    with werkzeug.Aufnahme("test-mini") as a:
        a.start()
        a.szene("a")
        a.klick("button:has-text('Neues Arbeitsblatt')", nachher=1.5)
        a.szene("b")
        a.zoom_auf(".editor-header")
        a.pause(0.5)
        a.zoom_aus()
        a.pause(0.5)
    ziel = ausgabe / "test-mini"
    assert ffprobe(ziel / "aufnahme.mp4", "width,height") == "1920,1080"
    assert ffprobe(ziel / "aufnahme.mp4", "r_frame_rate") == "30/1"
    szenen = json.loads((ziel / "szenen.json").read_text())
    assert [s["id"] for s in szenen] == ["a", "b"]
    assert szenen[0]["start"] < szenen[0]["ende"] <= szenen[1]["start"] < szenen[1]["ende"]
    assert "zoom" in szenen[1]
    assert szenen[1]["zoom"]["ab"] < szenen[1]["zoom"]["bis"] < szenen[1]["ende"]


def test_neuer_tab_tafelbild(ausgabe):
    with werkzeug.Aufnahme("test-tafel", stand="igel") as a:
        a.blatt_oeffnen("Der Igel")
        a.start()
        a.szene("tafel")
        a.klick("button[aria-label='Menü']", nachher=0.5)
        wechsel_ab = time.time() - a.t0
        a.neuer_tab(lambda: a.seite.get_by_role("menuitem", name="Tafelbild öffnen").click())
        a.seite.get_by_test_id("tafelbild").wait_for()
        a.pause(1.5)
    video = ausgabe / "test-tafel" / "aufnahme.mp4"
    dauer = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                                  "csv=p=0", str(video)], capture_output=True, text=True).stdout)
    assert dauer > wechsel_ab + 1.0
    # Letztes Bild zeigt das Tafelbild, nicht eine leere Fläche
    bild = subprocess.run(["ffmpeg", "-loglevel", "error", "-sseof", "-0.2", "-i", str(video), "-frames:v", "1",
                           "-vf", "scale=64:36,format=gray", "-f", "rawvideo", "-"],
                          capture_output=True, check=True).stdout
    import numpy as np
    assert np.frombuffer(bild, dtype=np.uint8).std() > 5


def test_herunterladen_ablatt(ausgabe):
    with werkzeug.Aufnahme("test-download", stand="igel") as a:
        a.blatt_oeffnen("Der Igel")
        a.start()
        a.szene("laden")
        a.klick("button[aria-label='Menü']", nachher=0.5)
        datei = a.herunterladen(lambda: a.seite.get_by_role(
            "menuitem", name="Als Datei herunterladen (.ablatt)").click())
    assert datei.parent == ausgabe / "test-download"
    assert datei.suffix == ".ablatt"


def test_druck_pdf(ausgabe):
    with werkzeug.Aufnahme("test-druck", stand="igel") as a:
        a.blatt_oeffnen("Der Igel")
        a.start()
        a.szene("drucken")
        a.klick("button:text-is('Drucken')", nachher=0.6)
        a.klick("button:has-text('Drucken …')", nachher=0.6)
        a.klick("button:has-text('Verstanden')", nachher=0.3)
        pdf = a.druck_pdf()
        a.blatt_einblenden(pdf, "blatt")
        a.pause(0.5)
    assert pdf[:4] == b"%PDF"
    szene = json.loads((ausgabe / "test-druck" / "szenen.json").read_text())[0]
    assert szene["bild"]["datei"] == "blatt.png"
    assert (ausgabe / "test-druck" / "blatt.png").exists()
    assert "schnitt" in szene


def test_keine_bilder_meldung(ausgabe):
    with werkzeug.Aufnahme("test-bilder") as a:
        a.seite.context.route("https://api.arasaac.org/**", lambda r: r.fulfill(
            json=[], headers={"Access-Control-Allow-Origin": "*"}))
        a.klick("button:has-text('Neues Arbeitsblatt')", nachher=1.0)
        a.start()
        a.szene("suche")
        a.seite.get_by_role("navigation", name="Federmäppchen").get_by_role("button", name="Bilder").click()
        a.seite.locator(".palette-tile", has_text="Bild suchen").click()
        dialog = a.seite.get_by_role("dialog", name="Bild einfügen")
        dialog.get_by_role("button", name="Verstanden").click()
        dialog.get_by_label("In ARASAAC suchen").fill("Igel")
        dialog.get_by_role("button", name="Suchen").click()
        with pytest.raises(RuntimeError, match="ARASAAC.*Igel"):
            a.warten_auf_bilder(".image-search-results button", "Igel", "ARASAAC", timeout=4)


def test_zeiger_nicht_im_druck(ausgabe):
    with werkzeug.Aufnahme("test-zeiger") as a:
        a.start()
        a.szene("x")
        a.bewegen(300, 300)
        a.seite.emulate_media(media="print")
        sichtbar = a.seite.evaluate("getComputedStyle(document.getElementById('__zeiger')).display")
        a.seite.emulate_media(media="screen")
    assert sichtbar == "none"


def _bildsuche_oeffnen(a):
    a.klick("button:has-text('Neues Arbeitsblatt')", nachher=1.0)
    a.start()
    a.szene("suche")
    a.seite.get_by_role("navigation", name="Federmäppchen").get_by_role("button", name="Bilder").click()
    a.seite.locator(".palette-tile", has_text="Bild suchen").click()
    dialog = a.seite.get_by_role("dialog", name="Bild einfügen")
    dialog.get_by_role("button", name="Verstanden").click()
    dialog.get_by_label("In ARASAAC suchen").fill("Igel")
    dialog.get_by_role("button", name="Suchen").click()


def test_bildsuche_ohne_netz_meldung(ausgabe):
    with werkzeug.Aufnahme("test-ohne-netz") as a:
        a.seite.context.route("https://api.arasaac.org/**", lambda r: r.abort())
        _bildsuche_oeffnen(a)
        with pytest.raises(RuntimeError, match="ARASAAC.*Igel"):
            a.warten_auf_bilder(".image-search-results button", "Igel", "ARASAAC", timeout=4)


def test_treffer_ohne_geladene_bilder_meldung(ausgabe):
    with werkzeug.Aufnahme("test-bilder-laden-nicht") as a:
        a.seite.context.route("https://api.arasaac.org/**", lambda r: r.fulfill(
            json=[{"_id": 7202, "keywords": [{"keyword": "Igel"}]}],
            headers={"Access-Control-Allow-Origin": "*"}))
        a.seite.context.route("https://static.arasaac.org/**", lambda r: r.abort())
        _bildsuche_oeffnen(a)
        beginn = time.time()
        with pytest.raises(RuntimeError, match="ARASAAC.*Igel"):
            a.warten_auf_bilder(".image-search-results button", "Igel", "ARASAAC", timeout=4)
        assert time.time() - beginn < 6
