"""Grundwortschatz Baden-Württemberg aus dem amtlichen PDF in das Listenformat.

Aufruf (braucht `pdftotext` aus poppler-utils):
    python3 -I scripts/wordlists/bw.py gws-bw.pdf > packages/text/src/wordlists/bw.json

Quelle: https://km.baden-wuerttemberg.de/fileadmin/redaktion/m-km/intern/PDF/Publikationen/
Grundschule/2020_Grundwortschatz_für_den_Rechtschreibunterricht_an_den_Grundschulen_in_
Baden-Württemberg_-_Klassen_1_-_4.pdf
Gelesen werden die Wörterlisten für die Schülerinnen und Schüler (Seiten 99–116: Klassen 1/2,
117–134: Klassen 3/4); Artikel stehen dort vor den Nomen.
"""
import json, re, subprocess, sys

RETRIEVED = '2026-12-03'
PARTS = [(99, 116, 'k12'), (117, 134, 'k34')]
START = 'Wörterlisten für die Schülerinnen und Schüler der Klassen'
WORD = r"[A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*"


def pages(path, first, last):
    return subprocess.run(['pdftotext', '-layout', '-f', str(first), '-l', str(last), path, '-'],
                          check=True, capture_output=True, text=True).stdout


def parse(text):
    started = False
    for line in text.splitlines():
        s = ' '.join(line.split())
        if s.startswith(START):
            started = True
            continue
        if not started or not s or 'Notizen' in s or re.fullmatch(r'\d+|1/2|3/4', s):
            continue
        s = re.sub(r'^(?:1/2|3/4)\s+', '', s)
        if re.fullmatch(r'[A-ZÄÖÜ][a-zäöü]', s):
            continue
        m = re.fullmatch(rf'(?:(der|die|das) )?(?:\((?:ein|sich)\) )?({WORD})(?:\(-\))?', s)
        if not m:
            sys.exit(f'Unbekannte Zeile: {s!r}')
        yield m.group(1), m.group(2)


def main(path):
    words = {}
    for first, last, grade in PARTS:
        for article, word in parse(pages(path, first, last)):
            entry = words.setdefault(word, {'word': word, 'tags': []})
            for tag in [grade] + ([f'artikel-{article}', 'nomen'] if article else []):
                if tag not in entry['tags']:
                    entry['tags'].append(tag)
    json.dump({
        'id': 'bw',
        'title': 'Grundwortschatz Baden-Württemberg',
        'state': 'Baden-Württemberg',
        'source': {
            'publisher': 'Ministerium für Kultus, Jugend und Sport Baden-Württemberg',
            'title': 'Grundwortschatz für den Rechtschreibunterricht an den Grundschulen in '
                     'Baden-Württemberg – Klassen 1–4 (2020)',
            'url': 'https://km.baden-wuerttemberg.de/fileadmin/redaktion/m-km/intern/PDF/'
                   'Publikationen/Grundschule/2020_Grundwortschatz_f%C3%BCr_den_'
                   'Rechtschreibunterricht_an_den_Grundschulen_in_Baden-W%C3%BCrttemberg_-_'
                   'Klassen_1_-_4.pdf',
            'retrieved': RETRIEVED,
        },
        'tags': [
            {'id': 'k12', 'label': 'Klasse 1/2', 'group': 'Klassenstufe'},
            {'id': 'k34', 'label': 'Klasse 3/4', 'group': 'Klassenstufe'},
            {'id': 'nomen', 'label': 'Nomen', 'group': 'Wortart'},
            {'id': 'artikel-der', 'label': 'der', 'group': 'Artikel'},
            {'id': 'artikel-die', 'label': 'die', 'group': 'Artikel'},
            {'id': 'artikel-das', 'label': 'das', 'group': 'Artikel'},
        ],
        'words': list(words.values()),
    }, sys.stdout, ensure_ascii=False, indent=1)
    sys.stdout.write('\n')


if __name__ == '__main__':
    main(sys.argv[1])
