"""Video 08: Bilder – Bildsuche (Datenschutzhinweis, ARASAAC, BildWort), Hochladen, Piktogramme.

Ausgangsstand „leer“, danach ein neues Arbeitsblatt. Die Bildsuche fragt echte Dienste –
Internet nötig. Das hochgeladene Bild (eine Sonne) zeichnet dieses Skript selbst.
    uv run --project docs/videos python docs/videos/aufnahme/video08_bilder.py
"""

from __future__ import annotations

import math
import struct
import sys
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import demo  # noqa: E402
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"
TREFFER = ".image-search-results button"


def sonne_png(ziel: Path) -> Path:
    """Einfache Zeichnung einer Sonne als PNG (ohne Zusatzpakete)."""
    groesse = 240
    zeilen = []
    for y in range(groesse):
        zeile = bytearray([0])
        for x in range(groesse):
            dx, dy = x - groesse / 2, y - groesse / 2
            r = math.hypot(dx, dy)
            winkel = math.atan2(dy, dx)
            if r < 55:
                farbe = (255, 200, 40)
            elif 65 < r < 100 and math.cos(winkel * 12) > 0.6:
                farbe = (255, 160, 30)
            else:
                farbe = (255, 255, 255)
            zeile += bytes(farbe)
        zeilen.append(bytes(zeile))

    def block(art: bytes, daten: bytes) -> bytes:
        return struct.pack(">I", len(daten)) + art + daten + struct.pack(">I", zlib.crc32(art + daten) & 0xFFFFFFFF)

    png = (b"\x89PNG\r\n\x1a\n" + block(b"IHDR", struct.pack(">IIBBBBB", groesse, groesse, 8, 2, 0, 0, 0))
           + block(b"IDAT", zlib.compress(b"".join(zeilen))) + block(b"IEND", b""))
    ziel.parent.mkdir(parents=True, exist_ok=True)
    ziel.write_bytes(png)
    return ziel


def bilder_geladen(a: Aufnahme) -> None:
    """Warten, bis das erste Trefferbild wirklich geladen ist (nicht nur das img-Element)."""
    a.seite.wait_for_function(
        "s => { const i = document.querySelector(s + ' img'); return i && i.complete && i.naturalWidth > 0; }",
        arg=TREFFER, timeout=20000)


def thema(a: Aufnahme, name: str) -> None:
    a.klick(a.seite.locator(FEDERMAEPPCHEN).get_by_role("button", name=name), nachher=0.7)


def kachel(a: Aufnahme, name: str, nachher: float = 0.8) -> None:
    a.klick(a.seite.locator(".palette-tile", has_text=name).first, nachher=nachher)


def verschieben(a: Aufnahme, feld, nach: tuple[float, float]) -> None:
    """Ein Feld an der Mitte greifen und an eine Stelle des Blatts ziehen."""
    a.ziehen(a.mitte(feld), nach, dauer=1.0)
    a.pause(0.4)


def main() -> None:
    sonne = sonne_png(demo.DATEN / "sonne.png")
    with Aufnahme("08-bilder") as a:
        s = a.seite
        s.locator("button:has-text('Neues Arbeitsblatt')").first.click()
        s.get_by_test_id("zoom").wait_for()
        a.start()

        a.szene("oeffnen")
        a.pause(0.8)
        thema(a, "Bilder")
        a.zoom_auf(".palette-tray", rand=30)
        a.pause(4.5)

        a.szene("datenschutz")
        kachel(a, "Bild suchen", nachher=0.8)
        dialog = s.get_by_role("dialog", name="Bild einfügen")
        verstanden = dialog.get_by_role("button", name="Verstanden")
        a.zoom_auf(verstanden.locator("xpath=.."), rand=20)
        a.pause(9.0)
        a.klick(verstanden, nachher=0.4)

        a.szene("arasaac")
        a.tippen(dialog.get_by_label("In ARASAAC suchen"), "Igel", tempo=120)
        a.klick(dialog.get_by_role("button", name="Suchen"), nachher=0.3)
        a.warten_auf_bilder(TREFFER, "Igel", "ARASAAC")
        bilder_geladen(a)
        a.pause(0.8)
        a.zoom_auf(dialog, rand=10)
        a.pause(5.0)

        a.szene("einfuegen")
        a.klick(dialog.locator(TREFFER).first, nachher=1.0)
        verschieben(a, s.locator(".item-image").last, (500, 330))
        a.pause(2.0)

        a.szene("bildwort")
        thema(a, "Bilder")
        kachel(a, "Bild suchen", nachher=0.8)
        a.klick(dialog.get_by_role("tab", name="BildWort"), nachher=0.5)
        a.tippen(dialog.get_by_label("In BildWort suchen"), "Apfel", tempo=120)
        a.klick(dialog.get_by_role("button", name="Suchen"), nachher=0.3)
        a.warten_auf_bilder(TREFFER, "Apfel", "BildWort")
        bilder_geladen(a)
        a.pause(0.6)
        a.zoom_auf(dialog, rand=10)
        a.pause(3.0)
        a.klick(dialog.locator(TREFFER).first, nachher=1.0)
        verschieben(a, s.locator(".item-image").last, (720, 330))
        a.pause(0.5)

        a.szene("hochladen")
        thema(a, "Bilder")
        kachel(a, "Hochladen", nachher=0.8)
        a.zoom_auf(dialog, rand=10)
        datei = dialog.get_by_label("Bilddatei (PNG, JPG, SVG, WebP)")
        a.bewegen(*a.mitte(datei))
        a.pause(0.4)
        datei.set_input_files(str(sonne))
        a.pause(1.5)
        name = dialog.get_by_label("Name", exact=True)
        a.klick(name, nachher=0.2)
        s.keyboard.press("Control+a")
        a.schreiben("Sonne", tempo=90)
        einfuegen = dialog.get_by_role("button", name="Einfügen", exact=True)
        einfuegen.scroll_into_view_if_needed()
        a.pause(1.0)

        a.szene("lizenz")
        a.zoom_auf(dialog.get_by_label("Lizenz").or_(einfuegen), rand=30)
        a.tippen(dialog.get_by_label("Urheber"), "Klasse 2", tempo=80)
        a.pause(4.0)
        a.klick(einfuegen, nachher=1.0)
        verschieben(a, s.locator(".item-image").last, (940, 330))
        a.pause(1.0)

        a.szene("piktogramm")
        thema(a, "Gestalten")
        kachel(a, "Piktogramm", nachher=1.0)
        a.klick(s.get_by_role("button", name="Alle Einstellungen …"), nachher=0.8)
        panel = s.locator(".properties")
        a.zoom_auf(panel, rand=10)
        a.klick(panel.get_by_role("radiogroup", name="Symbol", exact=True).locator("[data-choice-value='read']"),
                nachher=1.0)
        a.pause(3.0)

        a.szene("farbe")
        hintergrund = panel.get_by_role("radiogroup", name="Hintergrund", exact=True)
        hintergrund.scroll_into_view_if_needed()
        a.pause(0.4)
        a.klick(hintergrund.locator("[data-choice-value='#1f5fbf']"), nachher=0.8)
        a.klick(panel.get_by_role("radiogroup", name="Symbolfarbe", exact=True)
                .locator("[data-choice-value='#ffffff']"), nachher=1.0)
        a.zoom_auf(".item-pictogram", rand=60)
        a.pause(3.0)

        a.szene("ergebnis")
        a.klick(s.get_by_role("button", name="Einstellungen schließen"), nachher=0.5)
        s.keyboard.press("Escape")
        a.pause(0.5)
        a.zoom_auf(".item-image, .item-pictogram", rand=40)
        a.pause(6.0)


if __name__ == "__main__":
    main()
