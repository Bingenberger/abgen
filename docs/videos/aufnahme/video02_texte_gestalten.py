"""Video 02: Texte gestalten – Schrift, Größe, Effekte, Sprechsilben, Rechtschreibprüfung.

Ausgangsstand „leer“: frische HTML-Fassung, ein neues Blatt.
    uv run --project docs/videos python docs/videos/aufnahme/video02_texte_gestalten.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"
TEXT = "Der Igel hat viele Stacheln. Im Winter schlaeft er."


def thema(a: Aufnahme, name: str) -> None:
    a.klick(a.seite.locator(FEDERMAEPPCHEN).get_by_role("button", name=name), nachher=0.7)


def wort_mitte(a: Aufnahme, wort: str) -> tuple[float, float]:
    """Mitte eines Wortes im Textfeld (über einen DOM-Bereich ermittelt)."""
    box = a.seite.evaluate(
        """wort => {
          const feld = document.querySelector('.item-text');
          const gehen = document.createTreeWalker(feld, NodeFilter.SHOW_TEXT);
          for (let k = gehen.nextNode(); k; k = gehen.nextNode()) {
            const i = k.data.indexOf(wort);
            if (i < 0) continue;
            const r = document.createRange();
            r.setStart(k, i); r.setEnd(k, i + wort.length);
            const b = r.getBoundingClientRect();
            return [b.x + b.width / 2, b.y + b.height / 2];
          }
          return null;
        }""",
        wort,
    )
    if not box:
        raise RuntimeError(f"Wort nicht gefunden: {wort}")
    return box[0], box[1]


def rollen(a: Aufnahme, ziel, schritte: int = 6, je: int = 90) -> None:
    """Über dem Element mit dem Mausrad weich nach unten rollen."""
    a.bewegen(*a.mitte(ziel))
    for _ in range(schritte):
        a.seite.mouse.wheel(0, je)
        a.pause(0.08)
    a.pause(0.4)


def main() -> None:
    with Aufnahme("02-texte-gestalten") as a:
        s = a.seite
        a.seite.get_by_role("button", name="Neues Arbeitsblatt").first.click()
        s.get_by_test_id("zoom").wait_for()
        a.start()

        a.szene("text")
        a.pause(0.8)
        thema(a, "Schreiben")
        a.ziehen(a.mitte(s.locator(".palette-tile", has_text="Text").first), (470, 290), dauer=1.1)
        a.pause(0.6)
        a.schreiben(TEXT, tempo=60)
        s.keyboard.press("Escape")
        a.pause(0.3)
        if not s.locator(".handle[data-handle='e']").count():
            a.klick(".item-text", nachher=0.4)
        rand = a.mitte(".handle[data-handle='e']")
        a.ziehen(rand, (rand[0] + 200, rand[1]), dauer=1.0)
        a.pause(1.0)

        a.szene("textleiste")
        a.klick(xy=wort_mitte(a, "Igel"), nachher=0.6)
        a.klick(xy=wort_mitte(a, "Igel"), doppelt=True, nachher=0.8)
        a.zoom_auf(".text-tools, .item-text", rand=30)
        a.pause(0.6)
        a.klick(s.locator(".text-tools").get_by_title("Fett (Strg+B)"), nachher=0.6)
        a.klick(s.locator(".text-tools").get_by_role("button", name="Farbe #c0392b"), nachher=1.2)
        s.keyboard.press("Escape")
        a.pause(1.5)

        a.szene("karte")
        a.klick(".item-text", nachher=0.8)
        a.zoom_auf(".item-text, .field-card", rand=30)
        a.pause(4.0)
        a.klick(s.get_by_text("Alle Einstellungen …"), nachher=1.2)

        p = s.locator(".properties")
        a.szene("schrift")
        schrift = p.locator("select").first
        a.zoom_auf(schrift.or_(p.get_by_label("Schriftgröße")), rand=90)
        a.waehlen(schrift, "Grundschrift")
        a.pause(3.5)

        a.szene("groesse")
        groesse = p.get_by_label("Schriftgröße")
        a.zoom_auf(schrift.or_(groesse).or_(s.locator(".item-text")), rand=40)
        a.klick(groesse, nachher=0.2)
        s.keyboard.press("Control+a")
        a.schreiben("22", tempo=150)
        s.keyboard.press("Tab")
        a.pause(5.0)

        a.szene("effekte")
        a.klick(p.get_by_role("tab", name="Effekte", exact=True), nachher=1.5)
        a.klick(p.get_by_role("button", name="Lückentext", exact=True), nachher=3.0)
        a.klick(p.get_by_role("button", name="Rückwärts", exact=True), nachher=2.0)

        a.szene("entfernen")
        a.klick(p.get_by_role("button", name="Rückwärts entfernen"), nachher=1.0)
        a.klick(p.get_by_role("button", name="Lückentext entfernen"), nachher=2.5)

        a.szene("silben")
        a.klick(p.get_by_role("tab", name="Text", exact=True), nachher=0.8)
        rollen(a, p.locator(".tab-heading", has_text="Abstände"), schritte=10)
        a.klick(p.get_by_role("switch", name="Silbenfarben"), nachher=2.0)
        a.klick(p.get_by_role("switch", name="Silbenbögen"), nachher=3.0)

        a.szene("pruefen")
        a.klick(s.get_by_role("button", name="Einstellungen schließen"), nachher=0.5)
        s.keyboard.press("Escape")
        a.pause(0.5)
        pruefen = s.get_by_role("button", name="Prüfen, 1 Fund")
        pruefen.wait_for(timeout=20000)
        a.klick(pruefen, nachher=1.0)
        liste = s.get_by_role("dialog", name="Prüfen")
        liste.wait_for()
        a.pause(0.5)
        a.zoom_auf(liste, rand=30)
        a.pause(2.5)

        a.szene("vorschlag")
        a.klick(liste.get_by_role("button", name="schläft", exact=True), nachher=1.0)
        s.keyboard.press("Escape")
        a.pause(1.0)
        a.zoom_auf(".item-text, button[aria-label^='Prüfen']", rand=30)
        a.pause(4.5)


if __name__ == "__main__":
    main()
