"""Demo-Umgebung für die Erklärvideos: die HTML-Fassung von abgen in einem frischen Browser.

Kein Server, keine Datenbank: abgen.html wird per file:// geöffnet, jeder Aufnahme-Browser hat
einen leeren Speicher. Ausgangsstände entstehen über die Oberfläche („Arbeitsblatt einlesen“).
Nur Beispielblätter – nie echte Schul- oder Kinderdaten.

Stände:
    leer   frische Übersicht
    igel   + Leseblatt „Der Igel“ (Beispiel 1 der KI-Anleitung)
    rechnen + „Der Igel“ und das Rechenblatt (Beispiel 2)
"""

from __future__ import annotations

import io
import json
import os
import shutil
import re
import subprocess
import zipfile
from pathlib import Path

HIER = Path(__file__).resolve().parent
PROJEKT = HIER.parents[2]
HTML = PROJEKT / "apps" / "web" / "dist-html" / "abgen.html"
URL = f"file://{HTML}"
# Was in die HTML-Datei eingeht; ist etwas davon jünger, wird neu gebaut.
QUELLEN = [PROJEKT / "apps" / "web" / "src", PROJEKT / "apps" / "web" / "index.html", PROJEKT / "assets"] + [
    p / "src" for p in sorted((PROJEKT / "packages").iterdir()) if (p / "src").is_dir()]
KI_ANLEITUNG = PROJEKT / "docs" / "ki-anleitung" / "teil-1.md"
DATEN = HIER.parent / "ausgabe" / "_daten"

STAENDE = {"leer": [], "igel": [1], "rechnen": [1, 2]}


def _juengste(pfad: Path) -> float:
    if pfad.is_file():
        return pfad.stat().st_mtime
    return max((p.stat().st_mtime for p in pfad.rglob("*") if p.is_file()), default=0.0)


def veraltet(html: Path, quellen: list[Path]) -> bool:
    if not html.exists():
        return True
    stand = html.stat().st_mtime
    return any(q.exists() and _juengste(q) > stand for q in quellen)


def html_datei() -> Path:
    """abgen.html, bei Bedarf neu gebaut (pnpm build:html über corepack)."""
    if veraltet(HTML, QUELLEN):
        print("abgen.html ist älter als die Quellen – baue neu (pnpm build:html) …", flush=True)
        subprocess.run(["pnpm", "build:html"], cwd=PROJEKT, check=True, stdout=subprocess.DEVNULL,
                       env=_mit_pnpm())
    return HTML


def _mit_pnpm() -> dict:
    """Umgebung, in der „pnpm“ aufrufbar ist – notfalls über corepack (auch für Unterskripte)."""
    env = dict(os.environ)
    if shutil.which("pnpm"):
        return env
    bin_ordner = DATEN.parent / "_bin"
    bin_ordner.mkdir(parents=True, exist_ok=True)
    pnpm = bin_ordner / "pnpm"
    pnpm.write_text('#!/bin/sh\nexec corepack pnpm "$@"\n')
    pnpm.chmod(0o755)
    env["PATH"] = f"{bin_ordner}{os.pathsep}{env['PATH']}"
    return env


def ki_beispiel(nummer: int) -> dict:
    """document.json des n-ten Beispiels der KI-Anleitung (```json ablatt-beispiel)."""
    bloecke = re.findall(r"```json ablatt-beispiel\n(.*?)\n```", KI_ANLEITUNG.read_text(), re.S)
    return json.loads(bloecke[nummer - 1])


def ablatt(dokument: dict, ziel: Path) -> Path:
    """Dokument als .ablatt (ZIP mit manifest.json und document.json) schreiben."""
    manifest = {"format": "ablatt", "version": 1, "title": dokument["meta"]["title"],
                "createdAt": dokument["meta"]["createdAt"], "generator": "abgen-Erklärvideos"}
    puffer = io.BytesIO()
    with zipfile.ZipFile(puffer, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False))
        z.writestr("document.json", json.dumps(dokument, ensure_ascii=False))
    ziel.parent.mkdir(parents=True, exist_ok=True)
    ziel.write_bytes(puffer.getvalue())
    return ziel


def beispiel_datei(nummer: int) -> Path:
    return ablatt(ki_beispiel(nummer), DATEN / f"beispiel-{nummer}.ablatt")


def blatt_einlesen(seite, datei: Path) -> None:
    """In der Übersicht „Arbeitsblatt einlesen“; danach ist das Blatt offen – zurück zur Übersicht."""
    seite.get_by_label("Arbeitsblatt einlesen").set_input_files(str(datei))
    seite.get_by_test_id("zoom").wait_for()
    seite.get_by_role("button", name="Zur Übersicht").click()
    seite.get_by_role("heading", name="Meine Arbeitsblätter").wait_for()


def stand_herstellen(seite, stand: str) -> None:
    if stand not in STAENDE:
        raise SystemExit(f"Unbekannter Stand {stand!r}, möglich: {', '.join(STAENDE)}")
    for nummer in STAENDE[stand]:
        blatt_einlesen(seite, beispiel_datei(nummer))
