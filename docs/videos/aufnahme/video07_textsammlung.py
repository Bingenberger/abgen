"""Video 07: Textsammlung – Texte filtern, „Als Lesetext“, „Als Abschreibtext“.

Ausgangsstand „leer“, danach ein neues Arbeitsblatt.
    uv run --project docs/videos python docs/videos/aufnahme/video07_textsammlung.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"


def thema(a: Aufnahme, name: str) -> None:
    a.klick(a.seite.locator(FEDERMAEPPCHEN).get_by_role("button", name=name), nachher=0.7)


def texte_oeffnen(a: Aufnahme):
    """Üben → Fertiges → Texte."""
    s = a.seite
    thema(a, "Üben")
    a.klick(s.locator(".palette-tray").get_by_text("Fertiges", exact=True), nachher=0.6)
    a.klick(s.locator(".palette-tile", has_text="Texte"), nachher=0.8)
    dialog = s.get_by_role("dialog", name="Texte")
    dialog.wait_for()
    return dialog


def main() -> None:
    with Aufnahme("07-textsammlung") as a:
        s = a.seite
        s.locator("button:has-text('Neues Arbeitsblatt')").first.click()
        s.get_by_test_id("zoom").wait_for()
        a.start()

        a.szene("oeffnen")
        a.pause(0.8)
        thema(a, "Üben")
        a.klick(s.locator(".palette-tray").get_by_text("Fertiges", exact=True), nachher=0.6)
        a.zoom_auf(".palette-tray", rand=30)
        a.pause(1.5)
        a.klick(s.locator(".palette-tile", has_text="Texte"), nachher=0.4)
        a.zoom_aus()
        dialog = s.get_by_role("dialog", name="Texte")
        dialog.wait_for()
        a.pause(1.5)

        a.szene("filtern")
        a.zoom_auf(dialog.locator("select").or_(dialog.get_by_label("Enthält", exact=True)), rand=24)
        a.waehlen(dialog.get_by_label("Klasse", exact=True), "Klasse 2")
        a.waehlen(dialog.get_by_label("Thema", exact=True), "Tiere (12)")
        a.pause(4.0)

        a.szene("treffer")
        liste = dialog.get_by_role("region", name="Treffer")
        a.zoom_auf(liste, rand=16)
        a.pause(1.0)
        a.klick(liste.get_by_role("button", name="Der Igel"), nachher=1.0)
        a.pause(3.0)

        a.szene("fassung")
        vorschau = dialog.get_by_role("region", name="Vorschau")
        a.zoom_auf(vorschau, rand=16)
        a.klick(vorschau.get_by_role("button", name="kurz"), nachher=1.8)
        a.klick(vorschau.get_by_role("button", name="lang"), nachher=1.8)
        a.klick(vorschau.get_by_role("button", name="mittel"), nachher=1.5)

        a.szene("lesetext")
        a.klick(vorschau.get_by_role("button", name="Als Lesetext"), nachher=1.2)
        a.zoom_auf(".item-text", rand=40)
        a.pause(5.0)

        a.szene("rueckgaengig")
        a.klick(s.get_by_role("button", name="Rückgängig", exact=True), nachher=1.5)
        a.pause(3.5)

        a.szene("abschreibtext")
        dialog = texte_oeffnen(a)
        a.pause(0.6)
        liste = dialog.get_by_role("region", name="Treffer")
        a.klick(liste.get_by_role("button", name="Die Schnecke"), nachher=1.5)
        a.zoom_auf(dialog.get_by_role("button", name="Als Abschreibtext"), rand=60)
        a.pause(1.5)
        a.klick(dialog.get_by_role("button", name="Als Abschreibtext"), nachher=1.0)

        a.szene("linien")
        s.keyboard.press("Escape")
        a.pause(0.5)
        a.zoom_auf(".item-text, .item-linedText", rand=20)
        a.pause(9.0)


if __name__ == "__main__":
    main()
