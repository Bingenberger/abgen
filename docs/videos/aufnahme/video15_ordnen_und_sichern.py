"""Erklärvideo 15: Ordner, Vorlagen, .ablatt herunterladen/einlesen, Alle Blätter sichern.

    uv run --project docs/videos python docs/videos/aufnahme/video15_ordnen_und_sichern.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import demo  # noqa: E402
import werkzeug  # noqa: E402
from werkzeug import Aufnahme  # noqa: E402


def rechenblatt() -> dict:
    """Beispiel 2 der KI-Anleitung ohne die zweite Lerngruppe (sonst liegen zwei Päckchen übereinander)
    und ohne die feste Aufgabe „was-fehlt“ (sie fehlt in Blättern aus einer eigenen Vorlage)."""
    d = demo.ki_beispiel(2)
    felder = [f for f in d["pages"][0]["items"] if f["id"] not in ("plus-schwer", "was-fehlt")]
    for f in felder:
        f.pop("levels", None)
    d["pages"][0]["items"] = felder
    return d


def neuer_ordner(a: Aufnahme, name: str) -> None:
    """„Neuer Ordner“ fragt den Namen mit einem Browserfenster ab, das die Aufnahme nicht zeigt."""
    a.seite.once("dialog", lambda d: d.accept(name))
    leiste = a.seite.get_by_role("navigation", name="Ordnerpfad")
    a.klick(leiste.get_by_role("button", name="Neuer Ordner"), nachher=1.2)


def karte(a: Aufnahme, titel: str):
    return a.seite.locator("main > .document-grid > li", has_text=titel).first


def einlesen(a: Aufnahme, knopf, datei: Path) -> None:
    """Knopf klicken; die Dateiauswahl des Systems (in der Aufnahme unsichtbar) bekommt die Datei."""
    with a.seite.expect_file_chooser() as auswahl:
        a.klick(knopf, nachher=0.1)
    auswahl.value.set_files(str(datei))


def frischer_browser(a: Aufnahme) -> None:
    """Ein zweiter, leerer Browser (wie ein anderes Gerät); die Aufnahme wechselt dorthin."""
    ctx = a._browser.new_context(
        viewport={"width": a.breite, "height": a.hoehe}, device_scale_factor=a.skala,
        locale="de-DE", timezone_id="Europe/Berlin", accept_downloads=True)
    ctx.add_init_script(werkzeug.ZEIGER_JS)
    ctx.add_init_script(werkzeug.DRUCK_JS)
    seite = ctx.new_page()
    seite.goto(demo.URL)
    seite.get_by_role("heading", name="Meine Arbeitsblätter").wait_for()
    a._screencast_aus()
    a._ctx = ctx
    a.seite = seite
    a._screencast_an(seite)
    seite.mouse.move(*a.maus)


def main() -> None:
    datei_rechnen = demo.ablatt(rechenblatt(), demo.DATEN / "igel-rechnen.ablatt")
    with Aufnahme("15-ordnen-und-sichern", stand="igel") as a:
        s = a.seite
        demo.blatt_einlesen(s, datei_rechnen)
        a.start()

        a.szene("uebersicht")
        a.pause(1.0)
        a.zoom_auf(".document-card", rand=30)
        a.pause(5.5)

        a.szene("ordner")
        neuer_ordner(a, "Deutsch")
        neuer_ordner(a, "Mathe")
        a.zoom_auf(".folder-tile", rand=40)
        a.pause(3.0)

        a.szene("ziehen")
        ordner_deutsch = s.get_by_role("button", name="Ordner Deutsch öffnen")
        a.zoom_auf(s.locator(".folder-tile, main > .document-grid > li"), rand=20)
        von = a.mitte(karte(a, "Der Igel").locator(".document-card"))
        a.ziehen(von, a.mitte(ordner_deutsch), dauer=1.6)
        a.pause(3.0)

        a.szene("verschieben")
        a.klick(s.get_by_role("button", name="Igel rechnen verschieben"), nachher=1.0)
        auswahl = s.get_by_role("dialog", name="„Igel rechnen“ verschieben")
        a.klick(auswahl.get_by_label("Mathe"), nachher=0.8)
        a.klick(auswahl.get_by_role("button", name="Hierhin"), nachher=1.5)

        a.szene("ordner-oeffnen")
        a.klick(s.get_by_role("button", name="Ordner Mathe öffnen"), nachher=1.0)
        a.zoom_auf(s.locator(".folder-path").or_(s.locator("main > .document-grid > li")), rand=20)
        a.pause(4.0)

        a.szene("vorlage")
        a.klick(s.locator(".document-card", has_text="Igel rechnen").first, nachher=1.2)
        a.klick(s.get_by_role("button", name="Menü", exact=True), nachher=0.6)
        a.klick(s.get_by_role("menuitem", name="Als Vorlage speichern …"), nachher=1.0)
        dialog = s.get_by_role("dialog", name="Als Vorlage speichern")
        a.zoom_auf(dialog, rand=20)
        a.pause(2.0)
        a.klick(dialog.get_by_role("button", name="Vorlage speichern"), nachher=2.0)
        a.klick(dialog.get_by_role("button", name="Fertig"), nachher=0.5)

        a.szene("aus-vorlage")
        a.klick(s.get_by_role("button", name="Zur Übersicht"), nachher=1.0)
        a.klick(s.get_by_role("button", name="Aus Vorlage …"), nachher=1.2)
        vorlage = s.get_by_role("button", name="Neues Arbeitsblatt aus Igel rechnen")
        a.zoom_auf(s.locator(".templates li").filter(has=vorlage), rand=30)
        a.pause(2.5)
        a.klick(vorlage, nachher=1.5)
        titel = s.get_by_label("Titel")
        a.klick(titel, nachher=0.2)
        s.keyboard.press("Control+a")
        a.schreiben("Igel rechnen 2")
        s.keyboard.press("Enter")
        a.pause(1.0)

        a.szene("herunterladen")
        a.klick(s.get_by_role("button", name="Menü", exact=True), nachher=0.6)
        eintrag = s.get_by_role("menuitem", name="Als Datei herunterladen (.ablatt)")
        a.zoom_auf(eintrag, rand=60)
        a.pause(1.5)
        datei = a.herunterladen(lambda: a.klick(eintrag, nachher=0.2))
        a.pause(4.0)

        a.szene("einlesen")
        a.klick(s.get_by_role("button", name="Zur Übersicht"), nachher=1.0)
        a.zoom_auf("button:has-text('Datei einlesen')", rand=60)
        a.pause(1.0)
        einlesen(a, "button:has-text('Datei einlesen')", datei)
        s.get_by_test_id("zoom").wait_for()
        a.pause(4.0)

        a.szene("sichern")
        a.klick(s.get_by_role("button", name="Zur Übersicht"), nachher=1.0)
        a.zoom_auf("button:has-text('Alle Blätter sichern'), button:has-text('Sicherung einlesen')", rand=40)
        a.pause(2.0)
        sicherung = a.herunterladen(lambda: a.klick(s.get_by_role("button", name="Alle Blätter sichern"), nachher=0.2))
        a.pause(5.0)

        a.szene("anderer-browser")
        frischer_browser(a)
        s = a.seite
        a.pause(5.0)

        a.szene("sicherung-einlesen")
        a.zoom_auf("button:has-text('Alle Blätter sichern'), button:has-text('Sicherung einlesen')", rand=40)
        a.pause(1.5)
        einlesen(a, s.get_by_role("button", name="Sicherung einlesen"), sicherung)
        a.pause(2.5)

        a.szene("wieder-da")
        a.bewegen(700, 600)
        a.zoom_auf(s.get_by_role("region", name="Sicherung").get_by_role("status").or_(s.locator(".folder-tile")), rand=30)
        a.pause(5.0)


if __name__ == "__main__":
    main()
