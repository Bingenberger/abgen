"""Gedruckte Seiten des KI-Blatts für das KI-Reel.

reels/ki/igel-leseblatt.json hat eine KI nach der Anleitung für KI-Assistenten gebaut – mit dem
Prompt, den das Reel zeigt. Das Skript liest es in abgen.html ein (so prüft abgen es wie jede
Datei einer KI), druckt es wie in den Erklärvideos und legt jede Seite als PNG nach
ausgabe/_reel-ki/<name>-<seite>.png. Keine Bildschirmaufnahme.

    uv run --project docs/videos python docs/videos/reels/ki_blaetter.py [dokument.json]
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "aufnahme"))
import demo  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402
from werkzeug import DRUCK_JS  # noqa: E402

STANDARD = Path(__file__).resolve().parent / "ki" / "igel-leseblatt.json"
ZIEL = Path(__file__).resolve().parent.parent / "ausgabe" / "_reel-ki"


def main(dokument: Path) -> None:
    ZIEL.mkdir(parents=True, exist_ok=True)
    name = dokument.stem
    heft = demo.ablatt(json.loads(dokument.read_text()), demo.DATEN / f"{name}.ablatt")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--lang=de-DE"])
        seite = browser.new_context(locale="de-DE", timezone_id="Europe/Berlin").new_page()
        seite.add_init_script(DRUCK_JS)
        seite.goto(f"file://{demo.html_datei()}")
        seite.get_by_role("heading", name="Meine Arbeitsblätter").wait_for()
        with seite.expect_file_chooser() as auswahl:
            seite.locator("button:has-text('Datei einlesen')").click()
        auswahl.value.set_files(str(heft))
        fehler = seite.get_by_role("alert")
        seite.get_by_test_id("zoom").or_(fehler).first.wait_for()
        if fehler.count():
            sys.exit("abgen lehnt die Datei ab:\n" + fehler.inner_text())
        seite.get_by_role("button", name="Drucken", exact=True).click()
        dialog = seite.get_by_role("dialog", name="Drucken")
        dialog.get_by_role("button", name="Drucken …").click()
        verstanden = dialog.get_by_role("button", name="Verstanden")
        if verstanden.count():
            verstanden.click()
        seite.wait_for_function("window.__druckAuftraege > 0", timeout=30000)
        pdf = ZIEL / f"{name}.pdf"
        pdf.write_bytes(seite.pdf(print_background=True, prefer_css_page_size=True))
        browser.close()
    subprocess.run(["pdftoppm", "-png", "-r", "150", str(pdf), str(ZIEL / name)], check=True)
    pdf.unlink()
    for bild in sorted(ZIEL.glob(f"{name}-*.png")):
        print(bild)


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else STANDARD)
