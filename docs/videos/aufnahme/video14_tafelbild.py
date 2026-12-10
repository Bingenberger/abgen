"""Erklärvideo 14: Tafelbild im neuen Tab – Lösungen aufdecken, Varianten, Felder bewegen.

    uv run --project docs/videos python docs/videos/aufnahme/video14_tafelbild.py
"""

from __future__ import annotations

import copy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import demo  # noqa: E402
from werkzeug import Aufnahme  # noqa: E402

TITEL = "Igel an der Tafel"
BEWEGLICH = {"movable": True, "visibleAtStart": True, "toggleOnTap": False}
ANTIPPEN = {"movable": False, "visibleAtStart": True, "toggleOnTap": True}


def text(id_: str, x: float, y: float, b: float, h: float, inhalt: str, board: dict | None = None) -> dict:
    feld = {"id": id_, "type": "text", "x": x, "y": y, "width": b, "height": h, "rotation": 0, "locked": False,
            "content": {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": inhalt}]}]},
            "effects": []}
    if board:
        feld["board"] = board
    return feld


def tafelblatt() -> dict:
    """Rechenblatt aus Beispiel 2 der KI-Anleitung, ohne Lerngruppen, dazu bewegliche Zahlenkarten
    und ein Tipp, der sich per Antippen ausblenden lässt."""
    d = demo.ki_beispiel(2)
    alt = {f["id"]: f for f in d["pages"][0]["items"]}
    plus = copy.deepcopy(alt["plus-leicht"])
    plus.pop("levels", None)
    plus["config"]["range"] = {"min": 0, "max": 20}
    plus["height"] = 50
    mauer = copy.deepcopy(alt["mauer"])
    mauer["y"] = 70
    frage = copy.deepcopy(alt["frage"])
    antwort = copy.deepcopy(alt["antwort"])
    frage["y"] = antwort["y"] = 130
    karten = [text(f"karte-{z}", 100 + i * 25, 88, 15, 12, z, BEWEGLICH) for i, z in enumerate(["2", "4", "6"])]
    tipp = text("tipp", 0, 145, 150, 10, "Tipp: Ein Igel hat so viele Beine wie eine Katze.", ANTIPPEN)
    d["id"] = "tafel-igel"
    d["meta"]["title"] = TITEL
    d["pages"][0]["items"] = [alt["nummer-1"], alt["anweisung-1"], plus, mauer, frage, antwort, *karten, tipp]
    return d


def main() -> None:
    datei = demo.ablatt(tafelblatt(), demo.DATEN / "tafelbild.ablatt")
    with Aufnahme("14-tafelbild") as a:
        demo.blatt_einlesen(a.seite, datei)
        a.blatt_oeffnen(TITEL)
        s = a.seite
        a.start()

        a.szene("blatt")
        a.pause(8.0)

        a.szene("vorbereiten")
        karte = s.locator(".item-text", has_text="4").first
        a.klick(karte, nachher=0.8)
        a.klick(s.get_by_role("button", name="Alle Einstellungen …"), nachher=0.8)
        a.klick(s.locator(".properties").get_by_role("tab", name="Lage", exact=True), nachher=0.8)
        a.zoom_auf(s.locator(".properties fieldset", has_text="Tafelbild"), rand=40)
        a.pause(5.5)

        a.szene("oeffnen")
        schliessen = s.get_by_role("button", name="Einstellungen schließen")
        if schliessen.count():
            a.klick(schliessen, nachher=0.5)
        s.keyboard.press("Escape")
        a.pause(0.3)
        a.klick(s.get_by_role("button", name="Menü", exact=True), nachher=0.8)
        eintrag = s.get_by_role("menuitem", name="Tafelbild öffnen")
        a.zoom_auf(eintrag, rand=80)
        a.pause(1.5)
        tafel = a.neuer_tab(lambda: a.klick(eintrag, nachher=0.1))
        tafel.get_by_test_id("tafelbild").wait_for()
        a.pause(1.5)

        a.szene("tafel")
        a.zoom_auf(".board-bar button, .board-bar select", rand=16, unten=40)
        a.pause(5.0)
        a.zoom_aus()
        a.pause(1.0)

        a.szene("bewegen")
        vier = tafel.locator(".board-item.is-movable", has_text="4")
        linie = tafel.locator(".board-item[data-item-id='antwort']")
        a.zoom_auf(tafel.locator(".board-item[data-item-id^='karte'], .board-item[data-item-id='frage'], "
                                 ".board-item[data-item-id='antwort']"), rand=60)
        x, y = a.mitte(linie)
        ziel = (x, y - 2)
        a.pause(1.0)
        a.ziehen(a.mitte(vier), ziel, dauer=1.6)
        a.pause(3.5)

        a.szene("antippen")
        tipp = tafel.locator(".board-item", has_text="Tipp")
        a.zoom_auf(tipp, rand=120)
        a.pause(1.5)
        a.klick(tipp, nachher=3.0)

        a.szene("aufdecken")
        a.klick(tafel.get_by_role("button", name="Lösungen aufdecken"), nachher=0.5)
        a.zoom_auf(tafel.locator(".board-item[data-item-id='nummer-1'], .board-item[data-item-id='plus-leicht'], "
                                 ".board-item[data-item-id='mauer']"), rand=20)
        a.pause(5.0)

        a.szene("variante")
        a.klick(tafel.get_by_role("button", name="Neue Variante"), nachher=2.0)
        a.klick(tafel.get_by_role("button", name="Neue Variante"), nachher=0.5)
        a.bewegen(720, 420)  # beim Überfahren ist die Knopfschrift kaum lesbar
        a.pause(1.5)

        a.szene("gross")
        auswahl = tafel.get_by_label("Aufgabe groß zeigen")
        a.waehlen(auswahl, "Feld 3 groß zeigen")
        a.pause(4.5)
        a.waehlen(auswahl, "Ganzes Blatt")
        a.pause(1.0)

        a.szene("zuruecksetzen")
        a.klick(tafel.get_by_role("button", name="Zurücksetzen"), nachher=2.5)
        # Nicht über „Vollbild“ stehen bleiben: Beim Überfahren wird die Schrift unlesbar.
        a.bewegen(720, 420)
        a.zoom_auf(tafel.get_by_role("button", name="Vollbild"), rand=60)
        a.pause(4.0)


if __name__ == "__main__":
    main()
