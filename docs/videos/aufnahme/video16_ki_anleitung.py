"""Erklärvideo 16: Anleitung für KI-Assistenten – herunterladen, .ablatt der KI einlesen,
abgelehnte Datei mit Problemliste. Eine KI selbst wird nicht gezeigt, nur besprochen.

    uv run --project docs/videos python docs/videos/aufnahme/video16_ki_anleitung.py
"""

from __future__ import annotations

import copy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import demo  # noqa: E402
from werkzeug import Aufnahme  # noqa: E402


def fehlerhaft() -> dict:
    """Beispiel 3 mit drei typischen Fehlern, wie sie eine KI machen könnte."""
    d = copy.deepcopy(demo.ki_beispiel(3))
    d["id"] = "heft-igel-fehler"
    d["meta"]["title"] = "Igel-Heft mit Fehlern"
    d["setup"]["size"]["width"] = "210 mm"          # Zahl erwartet
    d["pages"][0]["items"][1].pop("height")         # Höhe fehlt
    d["pages"][1]["items"][0]["type"] = "suchsel"   # unbekannte Feldart
    return d


def einlesen(a: Aufnahme, knopf, datei: Path) -> None:
    """Knopf klicken; die Dateiauswahl des Systems (in der Aufnahme unsichtbar) bekommt die Datei."""
    with a.seite.expect_file_chooser() as auswahl:
        a.klick(knopf, nachher=0.1)
    auswahl.value.set_files(str(datei))


def zoom_auf_text(a: Aufnahme, ziel, rand: float = 30) -> None:
    """Auf den Text eines Elements zoomen statt auf seine volle Breite (die Problemliste ist so breit
    wie die Seite, der Text aber kurz)."""
    b = ziel.evaluate("""e => { const q = []; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const r = document.createRange(); r.selectNodeContents(w.currentNode);
          q.push(...[...r.getClientRects()].filter(q => q.width > 0)); }
        const x0 = Math.min(...q.map(q => q.left)), y0 = Math.min(...q.map(q => q.top));
        return {x: x0, y: y0, w: Math.max(...q.map(q => q.right)) - x0, h: Math.max(...q.map(q => q.bottom)) - y0}; }""")
    x0, y0 = max(0, b["x"] - rand), max(0, b["y"] - rand)
    a.zoom(x0, y0, min(a.breite - x0, b["w"] + 2 * rand), min(a.hoehe - y0, b["h"] + 2 * rand))


def main() -> None:
    gut = demo.ablatt(demo.ki_beispiel(3), demo.DATEN / "ki-heft.ablatt")
    schlecht = demo.ablatt(fehlerhaft(), demo.DATEN / "ki-heft-fehler.ablatt")
    with Aufnahme("16-ki-anleitung") as a:
        s = a.seite
        s.get_by_role("button", name="Neues Arbeitsblatt").click()
        s.get_by_test_id("zoom").wait_for()
        a.start()

        a.szene("hilfe")
        a.pause(0.8)
        a.klick(s.get_by_role("button", name="Menü", exact=True), nachher=0.6)
        eintrag = s.get_by_role("menuitem", name="Tastenkürzel und Hilfe")
        a.zoom_auf(eintrag, rand=60)
        a.pause(1.5)
        a.klick(eintrag, nachher=1.5)
        a.zoom_aus()
        a.pause(3.0)

        a.szene("anleitung")
        hilfe = s.get_by_role("dialog", name="Hilfe")
        knopf = hilfe.get_by_role("button", name="Anleitung herunterladen")
        abschnitt = hilfe.locator("dl > div", has_text="Anleitung für KI-Assistenten")
        abschnitt.scroll_into_view_if_needed()
        a.pause(0.8)
        a.zoom_auf(abschnitt, rand=24)
        a.pause(1.5)
        a.herunterladen(lambda: a.klick(knopf, nachher=0.2))
        a.pause(2.5)

        a.szene("ki")
        a.bewegen(*a.mitte(abschnitt.locator("dd")))
        a.zoom_auf(abschnitt, rand=24)
        a.pause(10.5)

        a.szene("einlesen")
        a.klick(hilfe.get_by_role("button", name="Schließen"), nachher=0.6)
        a.klick(s.get_by_role("button", name="Zur Übersicht"), nachher=1.0)
        a.zoom_auf("button:has-text('Datei einlesen')", rand=60)
        a.pause(1.0)
        einlesen(a, "button:has-text('Datei einlesen')", gut)
        s.get_by_test_id("zoom").wait_for()
        a.zoom_aus()
        a.pause(2.5)

        a.szene("pruefen")
        a.pause(2.0)
        # „Nächste Seite“ unten rechts schaltet zwar die Anzeige um, rollt aber nicht mit – also selbst rollen.
        a.bewegen(720, 400)
        for _ in range(12):
            s.mouse.wheel(0, 100)
            a.pause(0.05)
        a.pause(5.0)

        a.szene("fehler")
        a.klick(s.get_by_role("button", name="Zur Übersicht"), nachher=1.0)
        einlesen(a, "button:has-text('Datei einlesen')", schlecht)
        fehler = s.get_by_role("alert")
        fehler.wait_for()
        a.pause(0.5)
        zoom_auf_text(a, fehler)
        a.pause(5.0)

        a.szene("feldpfad")
        liste = fehler.locator(".import-problems li")
        a.bewegen(*a.mitte(liste.first))
        erste, letzte = liste.first.bounding_box(), liste.last.bounding_box()
        # Liste markieren, wie zum Kopieren
        a.ziehen((erste["x"] + 2, erste["y"] + 4), (letzte["x"] + letzte["width"] - 2, letzte["y"] + letzte["height"] - 4),
                 dauer=1.2)
        zoom_auf_text(a, fehler)
        a.pause(9.0)


if __name__ == "__main__":
    main()
