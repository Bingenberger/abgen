"""Grundwortschatz Schleswig-Holstein (Leitfaden, IQSH 2018) in das Listenformat.

Aufruf (braucht `pdftotext` aus poppler-utils):
    python3 -I scripts/wordlists/sh.py Grundwortschatz.pdf > packages/text/src/wordlists/sh.json

Quelle: https://fachportal.lernnetz.de/files/Fachanforderungen%20und%20Leitf%C3%A4den/
Grundschule_Primarstufe/Leitf%C3%A4den/Grundwortschatz.pdf
Gelesen werden die alphabetischen Listen: S. 9 Funktionswörter, S. 10–12 Modellwörter 1/2,
S. 13–15 Modellwörter 3/4 (Seitenzahlen der PDF-Datei). Die Seiten sind mehrspaltig; das
Skript liest die Textblöcke mit Koordinaten (`-bbox-layout`). Bei Formenreihen
(„ganz, ganze, ganzer“) und Klammerzusätzen zählt nur das erste Wort.
"""
import html, json, re, subprocess, sys, unicodedata

RETRIEVED = '2026-12-03'
PARTS = [(9, 9, 'funktionswort'), (10, 12, 'k12'), (13, 15, 'k34')]
WORD = r"[A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*"
SKIP = re.compile(r'^(\d+|[A-ZÄÖÜ]|Funktionswörter|Modellwörter.*|Unter Funktionswörtern.*|Sie stellen einen.*)$')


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
                if any(len(line.split()) >= 5 for line in lines):
                    continue  # Fließtext (Einleitung, Fußzeile), keine Wortliste
                for entry in entries(lines):
                    head = re.sub(r'\s*\(.*$', '', entry).strip()
                    head = head.split(',')[0].strip() if not re.search(r', (der|die|das)$', head) else head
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
        'id': 'sh',
        'title': 'Grundwortschatz Schleswig-Holstein',
        'state': 'Schleswig-Holstein',
        'source': {
            'publisher': 'Ministerium für Bildung Schleswig-Holstein / IQSH',
            'title': 'Leitfaden Grundwortschatz (Funktions- und Modellwörter)',
            'url': 'https://fachportal.lernnetz.de/files/Fachanforderungen%20und%20Leitf%C3%A4den/'
                   'Grundschule_Primarstufe/Leitf%C3%A4den/Grundwortschatz.pdf',
            'retrieved': RETRIEVED,
        },
        'tags': [
            {'id': 'funktionswort', 'label': 'Funktionswort', 'group': 'Liste'},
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
