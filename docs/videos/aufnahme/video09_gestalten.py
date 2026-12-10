"""Video 09: Gestalten – Formen, Tabelle, Sprechblase, Karte am Feld, Lage, Ebenen, Raster/Einrasten.

Ausgangsstand „leer“, danach ein neues Arbeitsblatt. Keine Bilder aus Bilddiensten.
    uv run --project docs/videos python docs/videos/aufnahme/video09_gestalten.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"
STERN = (560, 330)        # Platz für den Stern (Viewport)
BLASE = (650, 330)        # die Sprechblase liegt halb über dem Stern
TABELLE = (720, 600)


def thema(a: Aufnahme, name: str) -> None:
    a.klick(a.seite.locator(FEDERMAEPPCHEN).get_by_role("button", name=name), nachher=0.7)


def kachel_ziehen(a: Aufnahme, name: str, nach: tuple[float, float]) -> None:
    a.ziehen(a.mitte(a.seite.locator(".palette-tile", has_text=name).first), nach, dauer=1.1)
    a.pause(0.8)


def zelle(a: Aufnahme, tabelle, spalte: int, text: str) -> None:
    """Eine Zelle der ersten Zeile per Doppelklick bearbeiten."""
    bb = tabelle.bounding_box()
    breite = bb["width"] / 3
    a.klick(xy=(bb["x"] + breite * spalte + breite / 2, bb["y"] + 28), doppelt=True, nachher=0.8)
    a.schreiben(text, tempo=90)


def main() -> None:
    with Aufnahme("09-gestalten") as a:
        s = a.seite
        s.locator("button:has-text('Neues Arbeitsblatt')").first.click()
        s.get_by_test_id("zoom").wait_for()
        a.start()

        a.szene("formen")
        a.pause(0.6)
        thema(a, "Gestalten")
        a.zoom_auf(".palette-tray", rand=30)
        a.pause(1.2)
        a.klick(s.locator(".palette-tile", has_text="Form").first, nachher=1.0)
        katalog = s.get_by_role("dialog", name="Formen einfügen")
        a.zoom_aus()
        a.pause(1.5)
        stern = katalog.locator("[data-catalog-value='star']")
        a.klick(stern, nachher=1.0)
        a.ziehen(a.mitte(s.locator(".item-shape")), STERN, dauer=1.0)
        a.pause(1.0)

        a.szene("karte")
        karte = s.get_by_role("button", name="Alle Einstellungen …")
        a.zoom_auf(s.locator(".item-shape").or_(karte.locator("xpath=..")), rand=30)
        a.bewegen(*a.mitte(karte))
        a.pause(4.5)
        a.klick(karte, nachher=1.0)

        a.szene("fuellung")
        panel = s.locator(".properties")
        fuellung = panel.get_by_role("radiogroup", name="Füllung", exact=True)
        fuellung.scroll_into_view_if_needed()
        a.pause(0.6)
        a.zoom_auf(panel, rand=10)
        a.klick(fuellung.locator("[data-choice-value='solid']"), nachher=0.8)
        a.klick(panel.get_by_role("radiogroup", name="Füllfarbe", exact=True)
                .locator("[data-choice-value='#e0a500']"), nachher=1.5)
        a.pause(2.0)

        a.szene("lage")
        a.klick(panel.get_by_role("tab", name="Lage", exact=True), nachher=0.8)
        drehung = panel.get_by_label("Drehung")
        a.zoom_auf(panel.get_by_label("X", exact=True).or_(drehung).or_(panel.get_by_label("Höhe")), rand=40)
        a.klick(drehung, nachher=0.2)
        s.keyboard.press("Control+a")
        a.schreiben("15", tempo=200)
        s.keyboard.press("Enter")
        a.pause(4.0)

        a.szene("tabelle")
        a.klick(s.get_by_role("button", name="Einstellungen schließen"), nachher=0.4)
        s.keyboard.press("Escape")
        thema(a, "Gestalten")
        kachel_ziehen(a, "Tabelle", TABELLE)
        tabelle = s.locator(".item-table")
        a.zoom_auf(tabelle, rand=60)
        zelle(a, tabelle, 0, "Tier")
        zelle(a, tabelle, 1, "Farbe")
        zelle(a, tabelle, 2, "Beine")
        s.keyboard.press("Escape")
        a.pause(2.0)

        a.szene("sprechblase")
        s.keyboard.press("Escape")
        thema(a, "Schreiben")
        kachel_ziehen(a, "Sprechblase", BLASE)
        blase = s.locator(".item-bubble")
        a.zoom_auf(blase.or_(s.locator(".item-shape")), rand=50)
        a.klick(blase, doppelt=True, nachher=0.8)
        a.schreiben("Ich bin ein Stern!", tempo=80)
        s.keyboard.press("Escape")
        a.pause(2.0)

        a.szene("ebenen")
        s.keyboard.press("Escape")
        a.zoom_auf(blase.or_(s.locator(".item-shape")), rand=90)
        a.klick(xy=(STERN[0] - 40, STERN[1] + 10), nachher=0.8)
        # Reihenfolge von unten: Stern, Tabelle, Sprechblase – jeder Klick ist eine Ebene.
        vorne = s.get_by_role("button", name="Nach vorne")
        hinten = s.get_by_role("button", name="Nach hinten")
        a.klick(vorne, nachher=0.8)
        a.klick(vorne, nachher=2.5)
        a.klick(hinten, nachher=0.8)
        a.klick(hinten, nachher=2.0)

        a.szene("ebenenliste")
        s.keyboard.press("Escape")
        thema(a, "Seiten")
        a.klick(s.locator(".palette-tray").get_by_text("Ebenen", exact=True), nachher=0.8)
        a.zoom_auf(".palette-tray", rand=20)
        a.pause(5.0)
        s.keyboard.press("Escape")
        a.pause(0.5)

        a.szene("raster")
        raster = s.get_by_role("button", name="Raster", exact=True)
        a.klick(raster, nachher=1.2)
        a.zoom_auf(raster.locator("xpath=..").or_(tabelle), rand=30)
        a.pause(1.0)
        a.ziehen(a.mitte(tabelle), (TABELLE[0] - 60, TABELLE[1] + 23), dauer=1.4)
        a.pause(3.0)

        a.szene("einrasten")
        a.zoom_auf(s.get_by_role("button", name="Einrasten", exact=True).locator("xpath=.."), rand=40)
        a.bewegen(*a.mitte(s.get_by_role("button", name="Einrasten", exact=True)))
        a.pause(6.0)


if __name__ == "__main__":
    main()
