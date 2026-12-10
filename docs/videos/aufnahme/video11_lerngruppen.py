"""Video 11: Lerngruppen – „Lage → Erscheint für“ ★/★★/★★★, je Lerngruppe ein Blatt beim Drucken.

Ausgangsstand „rechnen“: das Rechenblatt „Igel rechnen“ (Beispiel 2 der KI-Anleitung) hat schon
ein leichtes Rechenpäckchen für ★ und ein schweres für ★★★ an derselben Stelle.
    uv run --project docs/videos python docs/videos/aufnahme/video11_lerngruppen.py
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from werkzeug import Aufnahme  # noqa: E402

# Der Aufnahme-Zeiger liegt im DOM und käme sonst mit aufs gedruckte Blatt.
OHNE_ZEIGER_IM_DRUCK = "@media print { #__zeiger { display: none !important; } }"


def main() -> None:
    with Aufnahme("11-lerngruppen", stand="rechnen") as a:
        s = a.seite
        a.blatt_oeffnen("Igel rechnen")
        ansicht = s.get_by_role("group", name="Ansicht für")
        stufe = lambda name: ansicht.get_by_role("button", name=name, exact=True)  # noqa: E731
        s.add_style_tag(content=OHNE_ZEIGER_IM_DRUCK)
        a.start()

        a.szene("ansicht")
        a.pause(1.0)
        a.zoom_auf(s.locator(".item-task").first.or_(ansicht), rand=30)
        a.pause(1.5)
        a.klick(stufe("★"), nachher=2.0)
        a.klick(stufe("★★★"), nachher=2.0)
        a.klick(stufe("Alle"), nachher=1.5)

        a.szene("erscheint_fuer")
        a.klick(stufe("★"), nachher=0.8)
        a.klick(s.locator(".item-task").first, nachher=0.8)
        a.klick(s.get_by_role("button", name="Alle Einstellungen …"), nachher=0.8)
        einstellungen = s.locator(".properties")
        a.klick(einstellungen.get_by_role("tab", name="Lage"), nachher=0.8)
        a.zoom_auf(einstellungen.locator(".level-section"), rand=70)
        a.pause(4.0)

        a.szene("mauer")
        a.klick(stufe("Alle"), nachher=0.8)
        a.klick(s.locator(".item-task").nth(2), nachher=0.8)
        a.klick(einstellungen.get_by_role("tab", name="Lage"), nachher=0.8)
        a.zoom_auf(einstellungen.locator(".level-section"), rand=70)
        gruppe = einstellungen.get_by_role("group", name="Erscheint für")
        a.klick(gruppe.get_by_role("button", name="★★★", exact=True), nachher=2.0)

        a.szene("pruefen")
        a.klick(s.get_by_role("button", name="Einstellungen schließen"), nachher=0.5)
        s.keyboard.press("Escape")
        a.klick(stufe("★"), nachher=2.2)
        a.klick(stufe("★★★"), nachher=2.2)
        a.klick(stufe("Alle"), nachher=1.0)

        a.szene("drucken")
        a.klick(s.get_by_role("button", name="Drucken", exact=True), nachher=1.0)
        dialog = s.get_by_role("dialog", name="Drucken")
        a.zoom_auf(dialog.get_by_label("Lerngruppe").or_(dialog.get_by_text("Sterne aufs Blatt")), rand=40)
        a.pause(4.0)
        a.zoom_aus()
        a.klick(dialog.get_by_role("button", name="Drucken …"), nachher=0.8)
        a.klick(dialog.get_by_role("button", name="Verstanden"), nachher=0.2)

        a.szene("blatt_leicht")
        pdf = a.druck_pdf()
        a.blatt_einblenden(pdf, "blatt-stern1", seite=1)
        a.pause(5.0)

        a.szene("blatt_schwer")
        a.blatt_einblenden(pdf, "blatt-stern3", seite=2)
        a.pause(8.0)


if __name__ == "__main__":
    main()
