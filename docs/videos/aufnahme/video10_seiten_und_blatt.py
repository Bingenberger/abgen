"""Video 10: Seiten und Blatt – mehrere Seiten, Format, Ränder, Kopfzeile, Seitenrahmen, Stil.

Ausgangsstand: ein eigenes Rechenblatt „Rechnen mit dem Igel“ (aus Beispiel 2 der KI-Anleitung,
ohne Lerngruppen, ohne Kopfzeile, Felder so weit unten, dass die Kopfzeile Platz hat).
    uv run --project docs/videos python docs/videos/aufnahme/video10_seiten_und_blatt.py
"""

from __future__ import annotations

import copy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import demo  # noqa: E402
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"
TITEL = "Rechnen mit dem Igel"


def blatt() -> dict:
    """Beispiel 2 ohne Lerngruppen: nur das leichte Rechenpäckchen, alles 14 mm tiefer."""
    d = copy.deepcopy(demo.ki_beispiel(2))
    d["id"] = "video10-igel"
    d["meta"]["title"] = TITEL
    items = [i for i in d["pages"][0]["items"] if i["id"] != "plus-schwer"]
    for i in items:
        i.pop("levels", None)
        i["y"] += 14
    d["pages"][0]["items"] = items
    return d


def thema(a: Aufnahme, name: str) -> None:
    a.klick(a.seite.locator(FEDERMAEPPCHEN).get_by_role("button", name=name), nachher=0.7)


def rollen(a: Aufnahme, dy: float, schritte: int = 12) -> None:
    """Blatt mit dem Mausrad weich rollen (Zeiger über dem Blatt)."""
    a.bewegen(860, 450)
    for _ in range(schritte):
        a.seite.mouse.wheel(0, dy / schritte)
        a.pause(0.05)
    a.pause(0.6)


def main() -> None:
    datei = demo.ablatt(blatt(), demo.DATEN / "video10.ablatt")
    with Aufnahme("10-seiten-und-blatt") as a:
        s = a.seite
        demo.blatt_einlesen(s, datei)
        a.blatt_oeffnen(TITEL)
        a.start()

        a.szene("seiten")
        a.pause(0.8)
        thema(a, "Seiten")
        a.pause(0.8)
        a.klick(s.get_by_role("button", name="Anheften"), nachher=1.0)
        a.zoom_auf(".pinned-pages", rand=20)
        a.pause(2.5)

        a.szene("neue_seite")
        a.klick(s.get_by_role("button", name="Neue Seite"), nachher=1.5)
        rollen(a, 1180)
        a.pause(1.5)
        rollen(a, -1180)
        a.pause(0.8)

        reiter = s.locator(".sheet-tab")
        a.szene("format")
        a.klick(s.get_by_role("tab", name="Blatt"), nachher=1.0)
        a.klick(reiter.get_by_role("radio", name="A5"), nachher=1.8)
        a.klick(reiter.get_by_role("radio", name="Quer"), nachher=1.8)
        a.klick(reiter.get_by_role("radio", name="Hoch"), nachher=0.6)
        a.klick(reiter.get_by_role("radio", name="A4"), nachher=1.2)

        a.szene("raender")
        a.klick(reiter.get_by_role("radio", name="breit"), nachher=1.8)
        a.klick(reiter.get_by_role("radio", name="schmal"), nachher=1.8)
        a.klick(reiter.get_by_role("radio", name="normal"), nachher=1.5)

        a.szene("kopfzeile")
        a.klick(reiter.get_by_role("switch", name="Kopfzeile „Name / Datum“"), nachher=0.8)
        a.zoom(300, 70, 1000, 563)
        a.pause(3.0)

        a.szene("rahmen")
        a.klick(reiter.get_by_role("button", name="Seitenrahmen bearbeiten …"), nachher=1.0)
        dialog = s.get_by_role("dialog", name="Seitenrahmen")
        a.waehlen(dialog.get_by_label("Baustein in Kopfzeile"), "Klasse")
        a.waehlen(dialog.get_by_label("Baustein in Fußzeile"), "Seitenzahl")
        a.pause(1.0)
        a.klick(dialog.get_by_role("button", name="Auf alle Seiten"), nachher=0.8)
        a.klick(dialog.get_by_role("button", name="Schließen"), nachher=1.0)
        a.zoom(300, 70, 1000, 563)
        a.pause(2.5)

        a.szene("stil")
        a.zoom(0, 110, 1000, 562)
        a.klick(reiter.get_by_role("radio", name="Klassisch"), nachher=1.8)
        a.klick(reiter.get_by_role("radio", name="Bunt"), nachher=1.8)
        a.klick(reiter.get_by_role("radio", name="Freundlich"), nachher=1.5)

        a.szene("ueberblick")
        a.klick(s.get_by_role("button", name="Seite einpassen"), nachher=1.2)
        rollen(a, 720)
        a.pause(2.0)
        rollen(a, -720)
        a.pause(1.5)


if __name__ == "__main__":
    main()
