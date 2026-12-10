"""Bildschirmfotos für das Handbuch – aus der HTML-Fassung mit den Demo-Blättern der Erklärvideos.

Jedes Foto ist eine Funktion mit ``@foto("name", stand=…)``: Sie bekommt die Seite im
Ausgangsstand (siehe docs/videos/aufnahme/demo.py) und stellt den gewünschten Zustand her. Gibt
sie einen Locator zurück, wird nur dieser Bereich fotografiert, sonst das ganze Fenster.
Nur Demo-Daten – nie echte Schul- oder Kinderdaten.

    uv run --project docs/videos python docs/homepage/fotos/fotos.py           # fehlende Fotos
    uv run --project docs/videos python docs/homepage/fotos/fotos.py --neu     # alle neu
    uv run --project docs/videos python docs/homepage/fotos/fotos.py --liste   # nur Namen
    uv run --project docs/videos python docs/homepage/fotos/fotos.py name …    # bestimmte Fotos
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Callable

HIER = Path(__file__).resolve().parent
AUFNAHME = HIER.parents[1] / "videos" / "aufnahme"
sys.path.insert(0, str(AUFNAHME))
AUSGABE = HIER / "ausgabe"
BREITE, HOEHE = 1280, 800

FOTOS: dict[str, tuple[str, Callable]] = {}


def foto(name: str, stand: str = "igel"):
    def eintragen(funktion: Callable) -> Callable:
        if name in FOTOS:
            raise SystemExit(f"Foto {name!r} doppelt")
        FOTOS[name] = (stand, funktion)
        return funktion
    return eintragen


def blatt_oeffnen(seite, titel: str) -> None:
    seite.locator(".document-card", has_text=titel).first.click()
    seite.get_by_test_id("zoom").wait_for()


# --------------------------------------------------------------------------- Fotos

@foto("uebersicht", stand="rechnen")
def _(seite):
    """Übersicht „Meine Arbeitsblätter“ mit den beiden Beispielblättern."""


# --------------------------------------------------------------------------- Ablauf

def fotografieren(namen: list[str], neu: bool = False) -> None:
    import demo  # noqa: E402 – erst hier, damit --liste ohne Playwright geht
    from playwright.sync_api import sync_playwright

    AUSGABE.mkdir(parents=True, exist_ok=True)
    offen = [n for n in namen if neu or not (AUSGABE / f"{n}.png").exists()]
    if not offen:
        print("Alle Fotos vorhanden.")
        return
    html = demo.html_datei()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--lang=de-DE", "--hide-scrollbars"])
        for name in offen:
            stand, funktion = FOTOS[name]
            ctx = browser.new_context(viewport={"width": BREITE, "height": HOEHE}, device_scale_factor=1.5,
                                      locale="de-DE", timezone_id="Europe/Berlin")
            seite = ctx.new_page()
            seite.goto(f"file://{html}")
            seite.get_by_role("heading", name="Meine Arbeitsblätter").wait_for()
            demo.stand_herstellen(seite, stand)
            bereich = funktion(seite)
            seite.wait_for_timeout(400)
            ziel = AUSGABE / f"{name}.png"
            (bereich or seite).screenshot(path=str(ziel))
            print(f"Foto: {ziel.name}")
            ctx.close()
        browser.close()


def main(argv: list[str]) -> None:
    if "--liste" in argv:
        print("\n".join(FOTOS))
        return
    namen = [a for a in argv if not a.startswith("--")] or list(FOTOS)
    unbekannt = [n for n in namen if n not in FOTOS]
    if unbekannt:
        raise SystemExit(f"Unbekannte Fotos: {', '.join(unbekannt)}")
    fotografieren(namen, neu="--neu" in argv)


if __name__ == "__main__":
    main(sys.argv[1:])
