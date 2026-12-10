"""Video 03: Lineaturen – Klassen 1–4, auf der Lineatur vorschreiben, Karofeld.

Ausgangsstand „leer“: frische HTML-Fassung, ein neues Blatt.
    uv run --project docs/videos python docs/videos/aufnahme/video03_lineaturen.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"


def thema(a: Aufnahme, name: str) -> None:
    a.klick(a.seite.locator(FEDERMAEPPCHEN).get_by_role("button", name=name), nachher=0.7)


def kachel_ziehen(a: Aufnahme, kachel, nach: tuple[float, float]) -> None:
    a.ziehen(a.mitte(kachel), nach, dauer=1.1)
    a.pause(0.8)


def rollen(a: Aufnahme, ziel, schritte: int = 6, je: int = 90) -> None:
    """Über dem Element mit dem Mausrad weich nach unten rollen."""
    a.bewegen(*a.mitte(ziel))
    for _ in range(schritte):
        a.seite.mouse.wheel(0, je)
        a.pause(0.08)
    a.pause(0.4)


def main() -> None:
    with Aufnahme("03-lineaturen") as a:
        s = a.seite
        s.get_by_role("button", name="Neues Arbeitsblatt").first.click()
        s.get_by_test_id("zoom").wait_for()
        a.start()

        a.szene("lineatur")
        a.pause(0.6)
        thema(a, "Schreiben")
        kachel_ziehen(a, s.locator(".palette-tile", has_text="Lineatur").first, (720, 350))
        a.pause(1.5)

        p = s.locator(".properties")
        lineatur = s.locator(".item").first
        a.szene("klasse1")
        a.klick(s.get_by_text("Alle Einstellungen …"), nachher=1.0)
        klassen = p.locator("button", has_text="Klasse 1").locator("xpath=..")
        a.zoom_auf(lineatur.or_(klassen), rand=30)
        a.pause(5.0)

        a.szene("klassen")
        for k in ("Klasse 2", "Klasse 3", "Klasse 4"):
            a.klick(p.locator("button", has_text=k), nachher=2.3)
        a.klick(p.locator("button", has_text="Klasse 1"), nachher=1.5)

        a.szene("hauptzeile")
        a.klick(p.get_by_text("Hauptzeile hervorheben", exact=True), nachher=2.5)
        rollen(a, p.get_by_text("Hauptzeile hervorheben", exact=True), schritte=12)
        a.pause(1.0)

        a.szene("schreiblernhaus")
        a.klick(p.locator("button", has_text="links").first, nachher=2.0)
        a.klick(p.locator("button", has_text="Girlande"), nachher=3.5)

        a.szene("vorschreiben")
        a.klick(s.get_by_role("button", name="Einstellungen schließen"), nachher=0.4)
        s.keyboard.press("Escape")
        a.pause(0.4)
        box = lineatur.bounding_box()
        thema(a, "Schreiben")
        kachel_ziehen(a, s.locator(".palette-tile", has_text="Text").first, (box["x"] + 260, box["y"] + 30))
        a.schreiben("Igel", tempo=140)
        s.keyboard.press("Escape")
        a.zoom_auf(lineatur, rand=30)
        a.pause(3.0)

        a.szene("karofeld")
        thema(a, "Schreiben")
        a.klick(s.locator(".palette-tile", has_text="Karofeld").first, nachher=1.0)
        raster = s.get_by_role("dialog", name="Raster einfügen")
        a.pause(1.5)
        a.klick(raster.get_by_text("Karos", exact=True), nachher=1.0)
        karo = s.locator(".item-grid").first
        s.keyboard.press("Escape")
        a.pause(0.4)
        a.ziehen(a.mitte(karo), (560, 600), dauer=1.0)
        a.pause(1.5)

        a.szene("karo_ausmalen")
        karte = s.locator(".field-card")
        a.klick(karte.get_by_role("button", name="Ausmalen"), nachher=0.6)
        a.zoom_auf(karo.or_(karte), rand=30)
        for zelle in ("0:0", "0:1", "0:2", "1:0", "1:1"):
            a.klick(s.locator(f".grid-cell-hit[data-cell='{zelle}']"), nachher=0.5)
        a.klick(s.locator(".grid-cell-hit[data-cell='1:1']"), nachher=1.0)
        a.pause(2.0)

        a.szene("karo_einstellungen")
        a.klick(karte.get_by_text("Alle Einstellungen …"), nachher=1.0)
        a.zoom_auf(karo.or_(p.get_by_label("Kästchenbreite")).or_(p.get_by_label("Zeilen", exact=True)), rand=30)
        a.tippen(p.get_by_label("Spalten"), "10", tempo=200)
        s.keyboard.press("Tab")
        a.pause(1.0)
        a.klick(p.locator("button", has_text="Punkte"), nachher=2.0)
        a.klick(p.locator("button", has_text="Karos"), nachher=2.0)


if __name__ == "__main__":
    main()
