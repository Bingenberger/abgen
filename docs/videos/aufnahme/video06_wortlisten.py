"""Video 06: Wortlisten – Grundwortschatz, filtern, ankreuzen, Bilder holen, Übung erstellen.

Ausgangsstand „leer“, danach ein neues Arbeitsblatt. „Bilder holen“ fragt echte Dienste
(BildWort, ARASAAC) – Internet nötig.
    uv run --project docs/videos python docs/videos/aufnahme/video06_wortlisten.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"
WOERTER = ["Brief", "Spiegel", "Ziege", "vier"]


def thema(a: Aufnahme, name: str) -> None:
    a.klick(a.seite.locator(FEDERMAEPPCHEN).get_by_role("button", name=name), nachher=0.7)


def wortlisten_oeffnen(a: Aufnahme):
    """Üben → Fertiges → Wortlisten."""
    s = a.seite
    thema(a, "Üben")
    a.klick(s.locator(".palette-tray").get_by_text("Fertiges", exact=True), nachher=0.6)
    a.klick(s.locator(".palette-tile", has_text="Wortlisten"), nachher=0.8)
    dialog = s.get_by_role("dialog", name="Wortlisten")
    dialog.wait_for()
    return dialog


def main() -> None:
    with Aufnahme("06-wortlisten") as a:
        s = a.seite
        s.locator("button:has-text('Neues Arbeitsblatt')").first.click()
        s.get_by_test_id("zoom").wait_for()
        a.start()

        a.szene("oeffnen")
        a.pause(0.8)
        thema(a, "Üben")
        fertiges = s.locator(".palette-tray").get_by_text("Fertiges", exact=True)
        a.klick(fertiges, nachher=0.6)
        a.zoom_auf(".palette-tray", rand=30)
        a.pause(1.5)
        a.klick(s.locator(".palette-tile", has_text="Wortlisten"), nachher=0.4)
        a.zoom_aus()
        dialog = s.get_by_role("dialog", name="Wortlisten")
        dialog.wait_for()
        a.pause(1.5)

        a.szene("liste")
        liste = dialog.get_by_label("Liste", exact=True)
        a.zoom_auf(dialog.locator("label, select, a, p").filter(has_text="Quelle").or_(liste), rand=30)
        a.bewegen(*a.mitte(liste))
        a.pause(5.5)

        a.szene("filtern")
        a.tippen(dialog.get_by_label("Enthält alle von"), "ie", tempo=150)
        a.pause(0.8)
        treffer = dialog.get_by_role("region", name="Treffer")
        a.zoom_auf(dialog.get_by_label("Enthält alle von").or_(treffer.locator("label")), rand=24)
        a.pause(6.0)

        a.szene("ankreuzen")
        treffer = dialog.get_by_role("region", name="Treffer")
        for wort in WOERTER:
            a.klick(treffer.get_by_role("checkbox", name=wort, exact=True), nachher=0.3)
        a.pause(0.4)
        a.zoom_auf(dialog.locator(".wordlist-selected"), rand=20)
        a.pause(3.0)

        a.szene("bilder-holen")
        a.klick(dialog.get_by_role("button", name="Bilder holen"), nachher=0.8)
        verstanden = dialog.get_by_role("button", name="Verstanden")
        a.zoom_auf(verstanden.locator("xpath=.."), rand=20)
        a.pause(7.0)
        a.klick(verstanden, nachher=0.3)
        a.zoom_aus()

        a.szene("bilder")
        bilder = dialog.get_by_role("region", name="Bilder zur Auswahl")
        a.warten_auf_bilder(".wordlist-picture-grid li", ", ".join(WOERTER), "BildWort/ARASAAC")
        s.wait_for_function(
            "n => document.querySelectorAll('.wordlist-picture-grid li img').length >= n",
            arg=len(WOERTER), timeout=20000)
        a.pause(0.8)
        a.zoom_auf(bilder, rand=10)
        a.pause(4.0)
        a.klick(bilder.get_by_role("button", name="Alle aufs Blatt"), nachher=2.0)

        a.szene("aufs-blatt")
        a.klick(dialog.get_by_role("button", name="Schließen"), nachher=1.0)
        # Die Bilder kommen in die Mitte; ein Stück nach oben, damit Platz für die Übung bleibt.
        bild = s.locator(".item-image").first
        bb = bild.bounding_box()
        a.ziehen((bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2),
                 (bb["x"] + bb["width"] / 2, 300), dauer=1.2)
        s.keyboard.press("Escape")
        a.pause(2.5)

        a.szene("uebung")
        dialog = wortlisten_oeffnen(a)
        a.pause(0.5)
        auswahl = dialog.get_by_label("Übung erstellen")
        a.zoom_auf(dialog.locator(".wordlist-footer"), rand=10)
        a.pause(2.5)
        a.waehlen(auswahl, "Wortsuche")
        a.zoom_aus()
        s.locator(".item-wordSearch").wait_for()
        a.pause(1.0)
        feld = s.locator(".item-wordSearch")
        bb = feld.bounding_box()
        a.ziehen((bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2),
                 (bb["x"] + bb["width"] / 2, 372 + bb["height"] / 2), dauer=1.2)
        a.pause(1.0)

        a.szene("wuerfeln")
        # Etwas herunterrollen, damit die ganze Wortsuche über dem Federmäppchen steht.
        s.mouse.wheel(0, 120)
        a.pause(0.6)
        a.zoom_auf(".item-wordSearch, .item-image", rand=30)
        a.pause(1.0)
        neu = s.get_by_role("button", name="Neu würfeln", exact=True)
        a.klick(neu, nachher=1.5)
        a.klick(neu, nachher=2.0)
        s.keyboard.press("Escape")
        a.pause(1.5)


if __name__ == "__main__":
    main()
