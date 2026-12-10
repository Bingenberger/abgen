"""Video 13: Drucken – Druckdialog, Lösungsblatt, Varianten, neu würfeln, Druckeinstellungen, Vorschau.

Ausgangsstand: ein eigenes Rechenblatt „Rechnen mit dem Igel“ mit Kopfzeile (aus Beispiel 2 der
KI-Anleitung, ohne Lerngruppen, Felder unter der Kopfzeile).
    uv run --project docs/videos python docs/videos/aufnahme/video13_drucken.py
"""

from __future__ import annotations

import copy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import demo  # noqa: E402
from werkzeug import Aufnahme  # noqa: E402

TITEL = "Rechnen mit dem Igel"
# Der Aufnahme-Zeiger liegt im DOM und käme sonst mit aufs gedruckte Blatt.
OHNE_ZEIGER_IM_DRUCK = "@media print { #__zeiger { display: none !important; } }"


def blatt() -> dict:
    """Beispiel 2 ohne Lerngruppen (nur das leichte Päckchen), mit der Kopfzeile aus Beispiel 1."""
    d = copy.deepcopy(demo.ki_beispiel(2))
    d["id"] = "video13-igel"
    d["meta"]["title"] = TITEL
    items = [i for i in d["pages"][0]["items"] if i["id"] != "plus-schwer"]
    for i in items:
        i.pop("levels", None)
        i["y"] += 14
    d["pages"][0]["items"] = items
    d["frames"] = copy.deepcopy(demo.ki_beispiel(1)["frames"])
    d["pages"][0]["frameId"] = "rahmen"
    return d


def rollen(a: Aufnahme, dy: float, schritte: int = 15) -> None:
    """Weich mit dem Mausrad rollen (Zeiger über der Seite)."""
    a.bewegen(720, 450)
    for _ in range(schritte):
        a.seite.mouse.wheel(0, dy / schritte)
        a.pause(0.06)
    a.pause(0.6)


def main() -> None:
    datei = demo.ablatt(blatt(), demo.DATEN / "video13.ablatt")
    with Aufnahme("13-drucken") as a:
        s = a.seite
        demo.blatt_einlesen(s, datei)
        a.blatt_oeffnen(TITEL)
        s.add_style_tag(content=OHNE_ZEIGER_IM_DRUCK)
        dialog = s.get_by_role("dialog", name="Drucken")
        hinweis = dialog.locator(".print-body > p.hint")
        a.start()

        a.szene("dialog")
        a.pause(0.8)
        a.klick(s.get_by_role("button", name="Drucken", exact=True), nachher=1.2)
        a.zoom_auf(dialog.get_by_role("group", name="Welche Blätter?"), rand=40)
        a.pause(3.0)

        a.szene("loesungsblatt")
        a.klick(dialog.get_by_label("Arbeitsblatt und Lösungsblatt"), nachher=3.0)

        a.szene("wuerfeln")
        a.zoom_auf(dialog.get_by_text("Aufgaben für diesen Druck neu würfeln").or_(hinweis), rand=40)
        a.klick(dialog.get_by_label("Aufgaben für diesen Druck neu würfeln"), nachher=3.5)
        a.klick(dialog.get_by_label("Aufgaben für diesen Druck neu würfeln"), nachher=1.0)

        a.szene("varianten")
        feld = dialog.get_by_label("Varianten (A, B, C …)")
        a.zoom_auf(feld.or_(hinweis), rand=40)
        a.klick(feld, nachher=0.2)
        s.keyboard.press("Control+a")
        a.schreiben("3", tempo=120)
        a.pause(4.0)

        a.szene("druckeinstellungen")
        a.klick(dialog.get_by_role("button", name="Drucken …"), nachher=1.0)
        a.zoom_auf(dialog.get_by_role("note"), rand=30)
        a.pause(6.0)
        a.klick(dialog.get_by_role("button", name="Verstanden"), nachher=0.2)

        a.szene("blatt_a")
        pdf = a.druck_pdf()
        a.blatt_einblenden(pdf, "variante-a", seite=1)
        a.pause(4.5)

        a.szene("loesung_a")
        a.blatt_einblenden(pdf, "loesung-a", seite=2)
        a.pause(3.5)

        a.szene("blatt_b")
        a.blatt_einblenden(pdf, "variante-b", seite=3)
        a.pause(4.5)

        a.szene("vorschau")
        a.klick(s.get_by_role("button", name="Drucken", exact=True), nachher=1.0)
        a.neuer_tab(lambda: a.klick(dialog.get_by_role("button", name="Vorschau"), nachher=0.2))
        a.seite.get_by_test_id("druckansicht").wait_for()
        a.pause(2.0)
        rollen(a, 2300)
        a.pause(2.5)
        rollen(a, 2300)
        a.pause(2.5)


if __name__ == "__main__":
    main()
