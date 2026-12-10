"""Video 04: Rechenübungen – Üben → Rechnen, Vorgaben einstellen, neu würfeln.

Ausgangsstand „leer“: frische HTML-Fassung, ein neues Blatt.
    uv run --project docs/videos python docs/videos/aufnahme/video04_rechenuebungen.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"


def thema(a: Aufnahme, name: str) -> None:
    a.klick(a.seite.locator(FEDERMAEPPCHEN).get_by_role("button", name=name), nachher=0.7)


def rollen_bis(a: Aufnahme, bereich, ziel, je: int = 80) -> None:
    """Über dem Bereich mit dem Mausrad weich rollen, bis das Ziel ganz zu sehen ist."""
    a.bewegen(*a.mitte(bereich))
    for _ in range(40):
        box = ziel.bounding_box()
        if box and box["y"] + box["height"] < a.hoehe - 120:
            break
        a.seite.mouse.wheel(0, je)
        a.pause(0.08)
    a.pause(0.4)


def setzen(a: Aufnahme, feld, wert: str) -> None:
    """Zahl in ein Eingabefeld schreiben und übernehmen."""
    a.klick(feld, nachher=0.2)
    a.seite.keyboard.press("Control+a")
    a.schreiben(wert, tempo=180)
    a.seite.keyboard.press("Tab")
    a.pause(1.0)


def main() -> None:
    with Aufnahme("04-rechenuebungen") as a:
        s = a.seite
        s.get_by_role("button", name="Neues Arbeitsblatt").first.click()
        s.get_by_test_id("zoom").wait_for()
        a.start()

        a.szene("ueben")
        a.pause(0.6)
        thema(a, "Üben")
        a.zoom_auf(".palette-tray", rand=30)
        a.pause(3.5)
        a.bewegen(*a.mitte(s.locator(".palette-tile[data-task-kind='operations']")))
        a.pause(1.5)

        a.szene("einfuegen")
        kachel = s.locator(".palette-tile[data-task-kind='operations']")
        a.ziehen(a.mitte(kachel), (560, 390), dauer=1.1)
        a.pause(2.5)

        aufgabe = s.locator(".item-task").first
        karte = s.locator(".field-card")
        a.szene("karte")
        a.zoom_auf(aufgabe.or_(karte), rand=30)
        a.pause(1.0)
        a.klick(karte.get_by_role("button", name="Neu würfeln"), nachher=1.8)
        a.klick(karte.get_by_role("button", name="Neu würfeln"), nachher=2.8)

        p = s.locator(".properties")
        a.szene("zahlenraum")
        a.klick(karte.get_by_text("Alle Einstellungen …"), nachher=1.0)
        bis = p.get_by_label("bis", exact=True)
        a.zoom_auf(aufgabe.or_(bis).or_(p.get_by_label("Zahlenraum von")), rand=40)
        setzen(a, bis, "100")
        a.pause(2.0)

        a.szene("rechenarten")
        a.klick(p.get_by_text("Minus", exact=True), nachher=2.5)
        a.klick(p.get_by_role("radio", name="gemischt"), nachher=2.5)

        a.szene("uebergang")
        zehner = p.get_by_role("radiogroup", name="Zehner")
        rollen_bis(a, p, zehner)
        a.klick(zehner.get_by_role("radio", name="mit Übergang"), nachher=2.5)

        a.szene("anzahl")
        anzahl = p.get_by_label("Anzahl Aufgaben")
        rollen_bis(a, p, anzahl)
        setzen(a, anzahl, "8")
        a.pause(1.0)
        # Das Feld wächst nicht mit: unten größer ziehen, damit alle Aufgaben zu sehen sind.
        unten = a.mitte(".handle[data-handle='s']")
        a.ziehen(unten, (unten[0], unten[1] + 125), dauer=1.0)
        a.pause(1.5)

        a.szene("wuerfeln")
        a.klick(s.get_by_role("button", name="Einstellungen schließen"), nachher=0.4)
        s.keyboard.press("Escape")
        a.pause(0.5)
        wuerfel = s.locator(".editor-header").get_by_role("button", name="Aufgaben neu würfeln")
        a.klick(wuerfel, nachher=1.5)
        a.zoom_auf(aufgabe, rand=80)
        a.klick(wuerfel, nachher=2.0)
        a.klick(wuerfel, nachher=2.5)


if __name__ == "__main__":
    main()
