"""Video 12: Lösungen – Lösungsfelder, Selbstkontrolle, Lösungsblatt.

Ausgangsstand: ein eigenes Blatt „Igel-Rätsel“ mit Kopfzeile, einer Zahlenmauer (aus Beispiel 2
der KI-Anleitung) und der Frage „Was frisst der Igel gern?“ ohne Lösungsfeld.
    uv run --project docs/videos python docs/videos/aufnahme/video12_loesungen.py
"""

from __future__ import annotations

import copy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import demo  # noqa: E402
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"
TITEL = "Igel-Rätsel"
# Der Aufnahme-Zeiger liegt im DOM und käme sonst mit aufs gedruckte Blatt.
OHNE_ZEIGER_IM_DRUCK = "@media print { #__zeiger { display: none !important; } }"


def _text(item: dict, text: str) -> None:
    item["content"]["content"][0]["content"][0]["text"] = text


def blatt() -> dict:
    """Kopfzeile und Titel aus Beispiel 1, Nummern, Anweisung und Zahlenmauer aus Beispiel 2."""
    d = copy.deepcopy(demo.ki_beispiel(1))
    d["id"] = "video12-igel-raetsel"
    d["meta"]["title"] = TITEL
    d["meta"]["tags"] = ["Mathe", "Klasse 2"]
    titel = next(i for i in d["pages"][0]["items"] if i["id"] == "titel")
    _text(titel, TITEL)
    titel["effects"] = []
    b2 = {i["id"]: copy.deepcopy(i) for i in demo.ki_beispiel(2)["pages"][0]["items"]}
    nummer1, anweisung, mauer, frage = b2["nummer-1"], b2["anweisung-1"], b2["mauer"], b2["frage"]
    nummer1["y"] = anweisung["y"] = 34
    _text(anweisung, "Rechne die Zahlenmauer aus.")
    mauer.update(x=12, y=44)
    nummer2 = copy.deepcopy(nummer1)
    nummer2.update(id="nummer-2", y=96)
    frage.update(x=12, y=96, width=110)
    _text(frage, "Was frisst der Igel gern?")
    d["pages"][0]["items"] = [titel, nummer1, anweisung, mauer, nummer2, frage]
    return d


def thema(a: Aufnahme, name: str) -> None:
    a.klick(a.seite.locator(FEDERMAEPPCHEN).get_by_role("button", name=name), nachher=0.7)


def kachel_ziehen(a: Aufnahme, kachel, nach: tuple[float, float]) -> None:
    a.ziehen(a.mitte(kachel), nach, dauer=1.1)
    a.pause(0.8)


def loesen_und_pruefen(a: Aufnahme, kachel: str):
    thema(a, "Üben")
    a.klick(a.seite.get_by_role("tab", name="Lösen & Prüfen"), nachher=0.8)
    return a.seite.locator(".palette-tile", has_text=kachel).first


def main() -> None:
    datei = demo.ablatt(blatt(), demo.DATEN / "video12.ablatt")
    with Aufnahme("12-loesungen") as a:
        s = a.seite
        demo.blatt_einlesen(s, datei)
        a.blatt_oeffnen(TITEL)
        s.add_style_tag(content=OHNE_ZEIGER_IM_DRUCK)
        einstellungen = s.locator(".properties")
        a.start()

        a.szene("rot")
        a.pause(0.8)
        a.zoom_auf(s.locator(".item-task"), rand=60)
        a.pause(7.5)

        a.szene("textloesung")
        kachel_ziehen(a, loesen_und_pruefen(a, "Textlösung"), (900, 522))
        a.pause(1.0)

        a.szene("loesung_eintragen")
        a.klick(s.get_by_role("button", name="Alle Einstellungen …"), nachher=0.8)
        a.tippen(einstellungen.get_by_label("Lösung", exact=True), "Käfer", tempo=90)
        a.pause(1.0)
        a.zoom(560, 60, 880, 495)
        # Tippen ginge hier nicht: Das Feld verschluckt ein Komma am Ende (siehe Bericht).
        auch = einstellungen.get_by_label("Auch richtig")
        a.klick(auch, nachher=0.3)
        auch.fill("Würmer, Schnecken")
        a.pause(3.5)

        a.szene("rahmen")
        a.klick(einstellungen.get_by_role("radio", name="Kasten"), nachher=1.8)
        a.klick(einstellungen.get_by_role("radio", name="Unterstrich"), nachher=1.5)

        a.szene("selbstkontrolle")
        a.klick(s.get_by_role("button", name="Einstellungen schließen"), nachher=0.5)
        kachel_ziehen(a, loesen_und_pruefen(a, "Selbstkontrolle"), (720, 610))
        a.pause(1.5)

        a.szene("verknuepfen")
        a.klick(s.get_by_role("button", name="Alle Einstellungen …"), nachher=0.8)
        for feld in einstellungen.get_by_role("checkbox").all()[:2]:
            a.klick(feld, nachher=1.0)
        a.zoom(380, 260, 1040, 585)
        a.klick(einstellungen.get_by_role("radio", name="Igel"), nachher=4.0)

        a.szene("drucken")
        a.klick(s.get_by_role("button", name="Einstellungen schließen"), nachher=0.3)
        s.keyboard.press("Escape")
        a.klick(s.get_by_role("button", name="Drucken", exact=True), nachher=1.0)
        dialog = s.get_by_role("dialog", name="Drucken")
        a.klick(dialog.get_by_label("Arbeitsblatt und Lösungsblatt"), nachher=1.5)
        a.klick(dialog.get_by_role("button", name="Drucken …"), nachher=0.8)
        a.klick(dialog.get_by_role("button", name="Verstanden"), nachher=0.2)

        a.szene("arbeitsblatt")
        pdf = a.druck_pdf()
        a.blatt_einblenden(pdf, "arbeitsblatt", seite=1)
        a.pause(5.0)

        a.szene("loesungsblatt")
        a.blatt_einblenden(pdf, "loesungsblatt", seite=2)
        a.pause(6.0)


if __name__ == "__main__":
    main()
