"""Eine feste Stimme für alle Videos anlegen – damit die Sprecherin nicht von Satz zu Satz wechselt.

Die Beschreibungs-Stimme „Erklaerstimme DE“ erfindet bei jedem Text eine neue Sprecherin.
Deshalb: einige Proben erzeugen, eine auswählen und daraus eine geklonte Stimme mit fester
Referenzaufnahme machen.

    uv run --project docs/videos python docs/videos/sprecher/stimme.py proben     # referenz/probe-1..5.wav
    uv run --project docs/videos python docs/videos/sprecher/stimme.py klonen 3   # Probe 3 wird die Stimme

Die Referenzaufnahmen bleiben außerhalb des Repositorys (referenz/ ist ausgeschlossen).
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import tempfile
from pathlib import Path

import tonhoehe
from sprechen import STIMME, stille_weg_und_normalisieren

CLI = os.environ.get("VOICESTUDIO_CLI", "voicestudio")
REFERENZ = Path(__file__).resolve().parent / "referenz"
BESCHREIBUNG = "Erklaerstimme DE"
PROBEN = 5
REFERENZTEXT = ("Mit abgen gestaltest du Arbeitsblätter für deine Klasse. Du schreibst Texte, "
                "fügst Übungen und Bilder ein und druckst das Blatt mit Lösungen aus.")


def _cli(*args: str) -> str:
    return subprocess.run([CLI, *args], check=True, capture_output=True, text=True, timeout=900).stdout


def _vorhanden(name: str) -> bool:
    return any(v["name"] == name for v in json.loads(_cli("--json", "voices", "list")))


def proben() -> None:
    REFERENZ.mkdir(parents=True, exist_ok=True)
    for n in range(1, PROBEN + 1):
        ziel = REFERENZ / f"probe-{n}.wav"
        print(f"… Probe {n}", flush=True)
        with tempfile.TemporaryDirectory() as tmp:
            roh = Path(tmp) / "roh.wav"
            # Aussprache „ab-gen“ wie in den Videos; der Referenztext für den Klon bleibt wörtlich
            _cli("speak", "--voice", BESCHREIBUNG, "--engine", "omnivoice", "--language", "de",
                 "--seed", str(n), "-o", str(roh), "--overwrite", REFERENZTEXT.replace("abgen", "ab-gen"))
            stille_weg_und_normalisieren(roh, ziel)
        print(f"   {ziel}  ({tonhoehe.grundton(ziel):.0f} Hz)")
    print("Anhören, dann: stimme.py klonen <Nummer>")


def klonen(nummer: int) -> None:
    probe = REFERENZ / f"probe-{nummer}.wav"
    if not probe.exists():
        raise SystemExit(f"{probe} fehlt – erst „stimme.py proben“")
    if _vorhanden(STIMME):
        raise SystemExit(f"Die Stimme „{STIMME}“ gibt es schon – in VoiceStudio löschen, falls sie ersetzt werden soll")
    _cli("voices", "clone", "--name", STIMME, "--language", "de", "--audio", str(probe), "--ref-text", REFERENZTEXT)
    hz = tonhoehe.grundton(probe)
    (REFERENZ / "grundton.json").write_text(json.dumps({"hz": round(hz, 1), "probe": probe.name}))
    print(f"Stimme „{STIMME}“ angelegt (Referenz {probe.name}, {hz:.0f} Hz)")


def main() -> None:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="befehl", required=True)
    sub.add_parser("proben")
    k = sub.add_parser("klonen")
    k.add_argument("nummer", type=int)
    args = ap.parse_args()
    proben() if args.befehl == "proben" else klonen(args.nummer)


if __name__ == "__main__":
    main()
