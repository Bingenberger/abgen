"""Bildschirmfotos für das Handbuch – Standbilder aus den Aufnahmen der Erklärvideos.

Die Aufnahmen (docs/videos/ausgabe/<video>/aufnahme.mp4 mit szenen.json) zeigen die HTML-Fassung
mit den Demo-Blättern – nie echte Schul- oder Kinderdaten. Jedes Foto ist eine Zeile
``foto("name", "video", "szene", …)``: Standbild kurz vor dem Ende der Szene, wahlweise auf den
Zoom-Bereich der Szene oder einen eigenen Ausschnitt (x, y, b, h in Pixeln der Aufnahme) begrenzt.
Fehlt eine Aufnahme, erst das Aufnahmeskript in docs/videos/aufnahme ausführen.

    uv run --project docs/videos python docs/homepage/fotos/fotos.py           # fehlende Fotos
    uv run --project docs/videos python docs/homepage/fotos/fotos.py --neu     # alle neu
    uv run --project docs/videos python docs/homepage/fotos/fotos.py --liste   # nur Namen
    uv run --project docs/videos python docs/homepage/fotos/fotos.py name …    # bestimmte Fotos
"""

from __future__ import annotations

import json
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

HIER = Path(__file__).resolve().parent
AUFNAHMEN = HIER.parents[1] / "videos" / "ausgabe"
AUSGABE = HIER / "ausgabe"
BREITE, HOEHE = 1920, 1080
MAX_BREITE = 1600


@dataclass(frozen=True)
class Foto:
    name: str
    video: str
    szene: str
    ausschnitt: str | tuple[int, int, int, int] = "ganz"  # "ganz", "zoom" oder (x, y, b, h)
    vor_ende: float = 0.4  # Sekunden vor dem Ende der Szene
    zeit: float | None = None  # stattdessen: Sekunden nach dem Anfang der Szene
    rand: int = 30  # Rand um den Zoom-Bereich


FOTOS: dict[str, Foto] = {}


def foto(name: str, video: str, szene: str, **optionen) -> None:
    if name in FOTOS:
        raise SystemExit(f"Foto {name!r} doppelt")
    FOTOS[name] = Foto(name, video, szene, **optionen)


# --------------------------------------------------------------------------- Fotos

foto("uebersicht", "01-erstes-blatt", "uebersicht", zeit=1.1)
foto("editor", "01-erstes-blatt", "rechnen")
foto("druckdialog", "01-erstes-blatt", "drucken")
foto("sichern-hinweis", "01-erstes-blatt", "sichern", ausschnitt="zoom")
foto("textleiste", "02-texte-gestalten", "textleiste", zeit=8.8, ausschnitt=(480, 300, 1300, 560))
foto("effekte", "02-texte-gestalten", "effekte")
foto("silben", "02-texte-gestalten", "silben")
foto("rechtschreibung", "02-texte-gestalten", "vorschlag", ausschnitt="zoom")
foto("lineatur-klassen", "03-lineaturen", "klassen")
foto("schreiblernhaus", "03-lineaturen", "schreiblernhaus")
foto("karofeld", "03-lineaturen", "karo_einstellungen")
foto("ueben-rechnen", "04-rechenuebungen", "ueben")
foto("rechenarten", "04-rechenuebungen", "rechenarten")
foto("textaufgabe", "05-textaufgaben", "aufbau")
foto("textaufgabe-eigen", "05-textaufgaben", "frage_antwort")
foto("wortlisten-filter", "06-wortlisten", "filtern")
foto("wortlisten-bilder", "06-wortlisten", "bilder")
foto("wortsuche", "06-wortlisten", "wuerfeln")
foto("texte-auswahl", "07-textsammlung", "fassung")
foto("abschreibtext", "07-textsammlung", "linien")
foto("bildsuche-hinweis", "08-bilder", "datenschutz")
foto("bildsuche-arasaac", "08-bilder", "arasaac")
foto("bild-lizenz", "08-bilder", "lizenz")
foto("bilder-ergebnis", "08-bilder", "ergebnis")
foto("formen", "09-gestalten", "formen")
foto("lage", "09-gestalten", "lage")
foto("ebenenliste", "09-gestalten", "ebenenliste")
foto("seiten", "10-seiten-und-blatt", "neue_seite")
foto("blatt-format", "10-seiten-und-blatt", "format")
foto("seitenrahmen", "10-seiten-und-blatt", "rahmen")
foto("erscheint-fuer", "11-lerngruppen", "erscheint_fuer")
foto("lerngruppen-drucken", "11-lerngruppen", "drucken")
foto("textloesung", "12-loesungen", "loesung_eintragen")
foto("selbstkontrolle", "12-loesungen", "verknuepfen")
foto("varianten", "13-drucken", "varianten")
foto("druck-vorschau", "13-drucken", "vorschau")
foto("tafelbild", "14-tafelbild", "tafel")
foto("tafelbild-loesungen", "14-tafelbild", "aufdecken")
foto("tafelbild-gross", "14-tafelbild", "gross")
foto("ordner", "15-ordnen-und-sichern", "ordner-oeffnen")
foto("verschieben", "15-ordnen-und-sichern", "verschieben", zeit=4.0)
foto("vorlage-speichern", "15-ordnen-und-sichern", "vorlage", zeit=7.1)
foto("aus-vorlage", "15-ordnen-und-sichern", "aus-vorlage", zeit=6.0)
foto("ki-anleitung", "16-ki-anleitung", "anleitung")
foto("ki-blatt", "16-ki-anleitung", "pruefen")
foto("ki-fehler", "16-ki-anleitung", "feldpfad")
foto("anmelden", "17-nur-mit-server", "anmelden", zeit=2.0)
foto("teilen", "17-nur-mit-server", "teilen", zeit=8.9)
foto("gemeinsam", "17-nur-mit-server", "gemeinsam", zeit=11.2)
foto("fassungen", "17-nur-mit-server", "fassungen", zeit=5.8)
foto("smartphone", "17-nur-mit-server", "smartphone", zeit=6.2)
foto("schulbibliothek", "17-nur-mit-server", "schulbibliothek")

# --------------------------------------------------------------------------- Ablauf

def ausschnitt(f: Foto) -> tuple[int, int, int, int]:
    """Bildausschnitt in Pixeln der Aufnahme, in die Aufnahme geklemmt."""
    if f.ausschnitt == "ganz":
        return (0, 0, BREITE, HOEHE)
    if f.ausschnitt == "zoom":
        zoom = szene(f)["zoom"]
        x, y, b, h = zoom["x"] - f.rand, zoom["y"] - f.rand, zoom["b"] + 2 * f.rand, zoom["h"] + 2 * f.rand
    else:
        x, y, b, h = f.ausschnitt
    x, y = max(0, x), max(0, y)
    b, h = min(b, BREITE - x), min(h, HOEHE - y)
    return (x - x % 2, y - y % 2, b - b % 2, h - h % 2)


def szene(f: Foto) -> dict:
    datei = AUFNAHMEN / f.video / "szenen.json"
    if not datei.exists():
        raise SystemExit(f"Aufnahme fehlt: {f.video} – erst docs/videos/aufnahme/video{f.video[:2]}_*.py ausführen")
    for s in json.loads(datei.read_text()):
        if s["id"] == f.szene:
            return s
    raise SystemExit(f"Szene {f.szene!r} gibt es in {f.video} nicht")


def fotografieren(namen: list[str], neu: bool = False) -> None:
    AUSGABE.mkdir(parents=True, exist_ok=True)
    for name in namen:
        ziel = AUSGABE / f"{name}.png"
        if ziel.exists() and not neu:
            continue
        f = FOTOS[name]
        s = szene(f)
        zeit = s["start"] + f.zeit if f.zeit is not None else max(s["start"], s["ende"] - f.vor_ende)
        x, y, b, h = ausschnitt(f)
        skala = f",scale='min({MAX_BREITE},iw)':-2" if b > MAX_BREITE else ""
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{zeit:.3f}", "-i",
                        str(AUFNAHMEN / f.video / "aufnahme.mp4"), "-frames:v", "1",
                        "-vf", f"crop={b}:{h}:{x}:{y}{skala}", str(ziel)], check=True)
        print(f"Foto: {ziel.name}")


def main(argv: list[str]) -> None:
    if "--liste" in argv:
        print("\n".join(FOTOS))
        return
    namen = [a for a in argv if not a.startswith("--")] or list(FOTOS)
    unbekannt = [n for n in namen if n not in FOTOS]
    if unbekannt:
        raise SystemExit(f"Unbekannte Fotos: {', '.join(unbekannt)}")
    fotografieren(namen, neu="--neu" in argv)


if __name__ == "__main__":
    main(sys.argv[1:])
