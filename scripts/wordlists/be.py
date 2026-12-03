"""Berliner Grundwortschatz 2024 (gültig ab 1. September 2025) in das Listenformat.

Aufruf (braucht `pdftotext` aus poppler-utils):
    python3 -I scripts/wordlists/be.py aktualisierter_Berliner_Grundwortschatz_Planungshilfe_2025-1.pdf \
      > packages/text/src/wordlists/be.json

Quelle: https://bildungsserver.berlin-brandenburg.de/fileadmin/bbb/unterricht/faecher/sprachen/
deutsch/Grundschule/aktualisierter_Berliner_Grundwortschatz_Planungshilfe_2025-1.pdf
Gelesen werden S. 23 (Häufigkeitswörter), S. 24–26 (Jahrgangsstufen 1/2) und S. 27–29 (3/4).
Die Seiten sind mehrspaltig; das Skript liest die Textblöcke mit Koordinaten (`-bbox-layout`),
damit Spalten nicht ineinanderlaufen. Klammerzusätze („der Garten (Gärten)“) sind
Ableitungen und werden nicht als eigene Wörter übernommen.
"""
import html, json, re, subprocess, sys, unicodedata

RETRIEVED = '2026-12-03'
PARTS = [(23, 23, 'haeufig'), (24, 26, 'k12'), (27, 29, 'k34')]
WORD = r"[A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*"
SKIP = re.compile(r'^(\d+|[A-ZÄÖÜ]|Grundwortschatz.*|Planungshilfe.*|Alphabetische Ordnung.*)$')


def blocks(path, page):
    out = subprocess.run(['pdftotext', '-bbox-layout', '-f', str(page), '-l', str(page), path, '-'],
                         check=True, capture_output=True, text=True).stdout
    for block in re.findall(r'<block[^>]*>(.*?)</block>', out, re.S):
        yield [unicodedata.normalize('NFC', html.unescape(' '.join(re.findall(r'>([^<]+)</word>', line))))
               for line in re.findall(r'<line.*?</line>', block, re.S)]


def entries(lines):
    current = ''
    for line in lines:
        line = line.strip()
        if not line or SKIP.match(line):
            continue
        if current and (current.count('(') > current.count(')') or line.startswith('(')):
            current += ' ' + line
            continue
        if current:
            yield current
        current = line
    if current:
        yield current


def main(path):
    words = {}
    for first, last, tag in PARTS:
        for page in range(first, last + 1):
            for lines in blocks(path, page):
                for entry in entries(lines):
                    head = re.sub(r'\s*\(.*$', '', entry).strip()
                    head = re.sub(r'^(\S+), (der|die|das)$', r'\2 \1', head)  # „Zeit, die“
                    m = re.fullmatch(rf'(?:(der|die|das) )?({WORD})', head)
                    if not m:
                        sys.exit(f'S. {page}: unbekannter Eintrag {entry!r}')
                    article, word = m.groups()
                    item = words.setdefault(word, {'word': word, 'tags': []})
                    for t in [tag] + ([f'artikel-{article}', 'nomen'] if article else []):
                        if t not in item['tags']:
                            item['tags'].append(t)
    json.dump({
        'id': 'be',
        'title': 'Grundwortschatz Berlin',
        'state': 'Berlin',
        'source': {
            'publisher': 'LISUM Berlin-Brandenburg / Senatsverwaltung für Bildung Berlin',
            'title': 'Planungshilfe mit aktualisiertem Berliner Grundwortschatz (gültig ab 1. 9. 2025)',
            'url': 'https://bildungsserver.berlin-brandenburg.de/fileadmin/bbb/unterricht/faecher/'
                   'sprachen/deutsch/Grundschule/aktualisierter_Berliner_Grundwortschatz_'
                   'Planungshilfe_2025-1.pdf',
            'retrieved': RETRIEVED,
        },
        'tags': [
            {'id': 'haeufig', 'label': 'Häufigkeitswort', 'group': 'Liste'},
            {'id': 'k12', 'label': 'Klasse 1/2', 'group': 'Klassenstufe'},
            {'id': 'k34', 'label': 'Klasse 3/4', 'group': 'Klassenstufe'},
            {'id': 'nomen', 'label': 'Nomen', 'group': 'Wortart'},
            {'id': 'artikel-der', 'label': 'der', 'group': 'Artikel'},
            {'id': 'artikel-die', 'label': 'die', 'group': 'Artikel'},
            {'id': 'artikel-das', 'label': 'das', 'group': 'Artikel'},
        ],
        'words': sorted(words.values(), key=lambda e: e['word'].lower()),
    }, sys.stdout, ensure_ascii=False, indent=1)
    sys.stdout.write('\n')


if __name__ == '__main__':
    main(sys.argv[1])
