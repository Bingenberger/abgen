"""Video 05: Textaufgaben – aus einer Vorlage und mit eigenem Text ({a}, {b}, {=}).

Ausgangsstand „leer“: frische HTML-Fassung, ein neues Blatt.
    uv run --project docs/videos python docs/videos/aufnahme/video05_textaufgaben.py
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


def ersetzen(a: Aufnahme, feld, text: str, tempo: int = 45) -> None:
    """Inhalt eines Eingabefelds durch getippten Text ersetzen und übernehmen."""
    a.klick(feld, nachher=0.2)
    a.seite.keyboard.press("Control+a")
    a.schreiben(text, tempo=tempo)
    a.seite.keyboard.press("Tab")
    a.pause(0.8)


def main() -> None:
    with Aufnahme("05-textaufgaben") as a:
        s = a.seite
        s.get_by_role("button", name="Neues Arbeitsblatt").first.click()
        s.get_by_test_id("zoom").wait_for()
        a.start()

        a.szene("einfuegen")
        a.pause(0.6)
        thema(a, "Üben")
        kachel = s.locator(".palette-tile[data-task-kind='wordProblem']")
        a.bewegen(*a.mitte(kachel))
        a.pause(0.8)
        a.ziehen(a.mitte(kachel), (720, 440), dauer=1.1)
        a.pause(2.0)

        aufgabe = s.locator(".item-task").first
        a.szene("aufbau")
        a.zoom_auf(aufgabe, rand=30)
        a.pause(13.0)

        karte = s.locator(".field-card")
        p = s.locator(".properties")
        a.szene("vorlage")
        a.klick(karte.get_by_text("Alle Einstellungen …"), nachher=1.0)
        vorlage = p.get_by_role("combobox", name="Vorlage")
        a.waehlen(vorlage, "Murmeln geschenkt")
        a.pause(3.0)

        a.szene("bearbeiten")
        a.klick(p.get_by_role("button", name="Text bearbeiten"), nachher=1.0)
        text = p.get_by_role("textbox", name="Text", exact=True)
        antwort = p.get_by_role("textbox", name="Antwortsatz")
        rollen_bis(a, p, antwort)
        a.zoom_auf(text.or_(antwort), rand=30)
        a.pause(7.0)

        a.szene("eigener_text")
        ersetzen(a, text, "Im Garten wohnen {a} Igel. Am Abend kommen {b} Igel dazu.")
        a.pause(3.5)

        a.szene("frage_antwort")
        ersetzen(a, p.get_by_role("textbox", name="Frage"), "Wie viele Igel sind es jetzt?")
        ersetzen(a, antwort, "Jetzt sind es {=} Igel.")
        a.zoom_auf(aufgabe, rand=30)
        a.pause(3.0)

        a.szene("zahlen")
        a_bis = p.get_by_role("textbox", name="{a} bis")
        b_bis = p.get_by_role("textbox", name="{b} bis")
        rollen_bis(a, p, b_bis)
        ersetzen(a, a_bis, "10", tempo=200)
        ersetzen(a, b_bis, "10", tempo=200)
        a.klick(karte.get_by_role("button", name="Neu würfeln"), nachher=1.5)
        a.klick(karte.get_by_role("button", name="Neu würfeln"), nachher=2.0)

        a.szene("anzeige")
        zeichnung = p.get_by_text("Platz für eine Zeichnung", exact=True)
        rollen_bis(a, p, zeichnung)
        a.klick(zeichnung, nachher=4.5)


if __name__ == "__main__":
    main()
