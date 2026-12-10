"""Video 17: Was nur die Serverfassung kann.

Serverfassung mit Speicher im Arbeitsspeicher und Beispielkonten (server.py), keine echten Daten.
    uv run --project docs/videos python docs/videos/aufnahme/video17_nur_mit_server.py
"""

from __future__ import annotations

import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import demo  # noqa: E402
import server  # noqa: E402
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"


def main() -> None:
    with server.starten() as umgebung:
        email, passwort = umgebung.konto("lehrkraft-a", "Frau Beispiel")
        with Aufnahme("17-nur-mit-server", url=umgebung.basis) as a:
            s = a.seite
            s.get_by_role("button", name="Anmelden").wait_for()
            a.start()

            a.szene("anmelden")
            a.pause(0.8)
            a.tippen(s.get_by_label("E-Mail"), email, tempo=35)
            a.tippen(s.get_by_role("textbox", name="Passwort", exact=True), passwort, tempo=35)
            a.klick(s.get_by_role("button", name="Anmelden"), nachher=0.3)
            s.get_by_role("heading", name="Meine Arbeitsblätter").wait_for()
            a.pause(1.5)

            a.szene("konto")
            a.zoom_auf(s.locator(".app-header"), rand=10)
            a.pause(3.5)
            # Beispielblatt einlesen (wie in der HTML-Fassung)
            a.zoom_aus()
            a.datei_einlesen("Arbeitsblatt einlesen", demo.beispiel_datei(1), nachher=0.3)
            s.get_by_test_id("zoom").wait_for()
            a.pause(1.5)

            a.szene("teilen")
            a.klick(s.locator(".editor-header").get_by_role("button", name="Teilen"), nachher=1.0)
            dialog = s.get_by_role("dialog", name="Teilen")
            a.klick(dialog.get_by_role("button", name="Neuen Link anlegen"), nachher=1.2)
            a.zoom_auf(dialog, rand=20)
            a.pause(3.5)
            a.klick(dialog.get_by_role("button", name="Fertig"), nachher=0.8)

            a.szene("gemeinsam")
            a.klick(s.get_by_role("button", name="Gemeinsam bearbeiten"), nachher=0.8)
            a.klick(s.get_by_text("Gemeinsam bearbeiten", exact=True).last, nachher=1.0)
            s.locator(".collab-bar[data-status='verbunden']").wait_for()
            a.tippen(s.get_by_label("Mein Name"), "Frau Beispiel", tempo=45)
            s.get_by_label("Mein Name").blur()
            a.pause(0.8)
            # Die Kollegin – im zweiten, nicht aufgenommenen Fenster
            kollegin = a.zweiter_browser()
            kollegin.goto(umgebung.basis)
            kollegin.get_by_test_id("zoom").wait_for()  # öffnet das zuletzt bearbeitete Blatt
            kollegin.get_by_role("button", name="Gemeinsam bearbeiten").click()
            kollegin.get_by_text("Gemeinsam bearbeiten", exact=True).last.click()
            kollegin.locator(".collab-bar[data-status='verbunden']").wait_for()
            kollegin.get_by_label("Mein Name").fill("Herr Muster")
            kollegin.get_by_label("Mein Name").blur()
            s.locator(".collab-peers li").first.wait_for()
            a.zoom_auf(s.locator(".collab-bar"), rand=20)
            a.pause(2.5)
            a.zoom_aus()
            kollegin.get_by_role("navigation", name="Federmäppchen").get_by_role("button", name="Schreiben").click()
            kollegin.locator(".palette-tile", has_text="Sprechblase").first.click()
            kollegin.keyboard.type("Hallo!")
            kollegin.keyboard.press("Escape")
            a.pause(3.0)
            kollegin.context.close()
            a.klick(s.get_by_role("button", name="Gemeinsam bearbeiten"), nachher=0.5)
            s.keyboard.press("Escape")
            a.pause(0.5)

            a.szene("fassungen")
            a.klick(s.get_by_role("button", name="Menü", exact=True), nachher=0.6)
            a.klick(s.get_by_role("menuitem", name="Fassungen …"), nachher=1.2)
            a.zoom_auf(s.get_by_role("dialog").last, rand=20)
            a.pause(3.5)
            s.keyboard.press("Escape")
            a.pause(0.6)

            a.szene("smartphone")
            a.klick(s.locator(FEDERMAEPPCHEN).get_by_role("button", name="Bilder"), nachher=0.7)
            a.klick(s.locator(".palette-tile", has_text="Vom Smartphone").first, nachher=1.5)
            a.zoom_auf(s.get_by_role("dialog").last, rand=20)
            a.pause(4.0)
            s.keyboard.press("Escape")
            a.pause(0.6)

            a.szene("pdf")
            a.klick(s.get_by_role("button", name="Drucken", exact=True), nachher=1.0)
            druck = s.get_by_role("dialog", name="Drucken")
            a.bewegen(*a.mitte(druck.get_by_role("button", name="PDF erzeugen")))
            a.pause(0.4)
            a._warten_ab = time.time() - a.t0  # Wartezeit auf das PDF wird herausgeschnitten
            pdf = a.herunterladen(lambda: druck.get_by_role("button", name="PDF erzeugen").click())
            a.blatt_einblenden(pdf, "pdf")
            a.pause(4.0)

            a.szene("schulbibliothek")
            a.klick(s.get_by_role("button", name="Zur Übersicht"), nachher=1.2)
            freigeben = s.get_by_role("button", name="für die Schule freigeben").first
            a.klick(freigeben, nachher=1.0)
            auswahl = s.get_by_role("dialog", name="Ordner der Schulbibliothek wählen")
            if auswahl.count() and auswahl.is_visible():
                a.klick(auswahl.get_by_role("radio").first, nachher=0.3)
                a.klick(auswahl.get_by_role("button", name="Hierhin"), nachher=1.0)
            a.klick(s.get_by_role("button", name="Schulbibliothek"), nachher=1.5)
            a.zoom_auf(s.get_by_role("region", name="Schulbibliothek"), rand=10)
            a.pause(3.5)


if __name__ == "__main__":
    main()
