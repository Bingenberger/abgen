"""Video 01: Dein erstes Arbeitsblatt – Einstieg für Neulinge.

Ausgangsstand „leer“: frische HTML-Fassung.
    uv run --project docs/videos python docs/videos/aufnahme/video01_erstes_blatt.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from werkzeug import Aufnahme  # noqa: E402

FEDERMAEPPCHEN = "nav[aria-label='Federmäppchen']"


def thema(a: Aufnahme, name: str) -> None:
    """Thema im Federmäppchen öffnen (Schreiben, Üben, …)."""
    a.klick(a.seite.locator(FEDERMAEPPCHEN).get_by_role("button", name=name), nachher=0.7)


def kachel_ziehen(a: Aufnahme, kachel, nach: tuple[float, float]) -> None:
    a.ziehen(a.mitte(kachel), nach, dauer=1.1)
    a.pause(0.8)


def main() -> None:
    with Aufnahme("01-erstes-blatt") as a:
        s = a.seite
        a.start()

        a.szene("uebersicht")
        a.pause(1.2)
        a.zoom_auf("button:has-text('Neues Arbeitsblatt'), button:has-text('Aus Vorlage'), "
                   "button:has-text('Datei einlesen')", rand=40)
        a.pause(1.5)
        a.klick("button:has-text('Neues Arbeitsblatt')", nachher=0.3)
        a.zoom_aus()
        a.pause(1.2)

        a.szene("titel")
        titel = s.get_by_label("Titel")
        a.klick(titel, nachher=0.2)
        s.keyboard.press("Control+a")
        a.schreiben("Der Igel")
        s.keyboard.press("Enter")
        a.pause(1.0)

        a.szene("text")
        thema(a, "Schreiben")
        kachel_ziehen(a, s.locator(".palette-tile", has_text="Text").first, (480, 240))
        a.schreiben("Der Igel hat viele Stacheln.", tempo=70)
        s.keyboard.press("Escape")
        a.pause(1.0)

        a.szene("lineatur")
        thema(a, "Schreiben")
        kachel_ziehen(a, s.locator(".palette-tile", has_text="Lineatur").first, (420, 300))
        a.pause(1.5)
        s.keyboard.press("Escape")
        a.pause(0.5)

        a.szene("rechnen")
        thema(a, "Üben")
        a.pause(1.0)
        kachel_ziehen(a, s.locator(".palette-tile[data-task-kind='operations']"), (420, 520))
        a.pause(1.5)
        s.keyboard.press("Escape")
        a.pause(0.5)

        a.szene("wuerfeln")
        wuerfel = s.locator(".editor-header").get_by_role("button", name="Aufgaben neu würfeln")
        a.zoom_auf(".item-task", rand=60)
        a.pause(0.5)
        a.klick(wuerfel, nachher=1.5)
        a.klick(wuerfel, nachher=1.8)

        a.szene("drucken")
        a.klick(s.get_by_role("button", name="Drucken", exact=True), nachher=1.0)
        dialog = s.get_by_role("dialog", name="Drucken")
        a.klick(dialog.get_by_label("Arbeitsblatt und Lösungsblatt"), nachher=1.2)
        a.klick(dialog.get_by_role("button", name="Drucken …"), nachher=1.0)

        a.szene("druckeinstellungen")
        a.zoom_auf(dialog.get_by_role("note"), rand=30)
        a.pause(5.0)
        a.klick(dialog.get_by_role("button", name="Verstanden"), nachher=0.2)

        a.szene("blatt")
        pdf = a.druck_pdf()
        a.blatt_einblenden(pdf, "arbeitsblatt", seite=1)
        a.pause(4.0)

        a.szene("gespeichert")
        a.pause(0.8)
        a.klick(s.get_by_role("button", name="Zur Übersicht"), nachher=1.5)
        a.zoom_auf(".document-card", rand=40)
        a.pause(2.5)

        a.szene("sichern")
        a.zoom_auf("button:has-text('Alle Blätter sichern'), button:has-text('Sicherung einlesen')", rand=40)
        a.pause(3.0)


if __name__ == "__main__":
    main()
