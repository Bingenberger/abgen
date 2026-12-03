"""Grundwortschatz Hessen und Rheinland-Pfalz in das Listenformat.

Beide Länder ordnen ihre Wortliste nach Rechtschreibphänomenen; Rheinland-Pfalz hat die
hessische Handreichung übernommen. Aufruf (braucht `pdftotext` aus poppler-utils):
    python3 -I scripts/wordlists/phaenomene.py he grundwortschatz.pdf > packages/text/src/wordlists/he.json
    python3 -I scripts/wordlists/phaenomene.py rp RP-07956534_GWS_BM_2021.pdf > packages/text/src/wordlists/rp.json

Quellen: siehe CONFIG. Jede Überschrift wird ein Kennzeichen; Paare wie „Ball – Bälle“
ergeben beide Wörter. Die alphabetische Wiederholung der Funktionswörter wird übersprungen.
"""
import json, re, subprocess, sys, unicodedata

RETRIEVED = '2026-12-03'
CONFIG = {
    'rp': {
        'title': 'Grundwortschatz Rheinland-Pfalz',
        'state': 'Rheinland-Pfalz',
        'header': 'Grundwortschatz Rheinland-Pfalz',
        # S. 113–115 lautgetreue Wörter und Funktionswörter, S. 118–122 Phänomene
        'pages': [(113, 115), (118, 122)],
        # S. 114: Eine Fußnote überlagert im Satzspiegel die Wortliste; dort hilft nur die
        # Lesereihenfolge des PDFs („-raw“).
        'raw': {114},
        'until_heading': set(),
        'source': {
            'publisher': 'Ministerium für Bildung Rheinland-Pfalz / Pädagogisches Landesinstitut',
            'title': 'Grundwortschatz Rheinland-Pfalz – Handreichung (2021), Wortliste',
            'url': 'https://static.bildung-rp.de/pl-materialien/Allgemein/RP-07956534_GWS_BM_2021.pdf',
        },
    },
    'he': {
        'title': 'Grundwortschatz Hessen',
        'state': 'Hessen',
        'header': 'Handreichung zum Grundwortschatz Hessen',
        # S. 109–111 lautgetreue Wörter und Funktionswörter, S. 113 (nach der Tabelle) bis 117
        'pages': [(109, 111), (113, 117)],
        'raw': set(),
        'until_heading': {113},
        'source': {
            'publisher': 'Hessisches Kultusministerium',
            'title': 'Handreichung zum Grundwortschatz Hessen, Anhang: Wortliste',
            'url': 'https://www.fortbildung.kultus.hessen.de/sites/kultus.hessen.de/files/2022-06/'
                   'grundwortschatz.pdf',
        },
    },
}
HEADING = re.compile(r'^(Lautgetreue|Wörter|Komplexe|Merkwörter|Merkschreibungen|Mehrsilbige|Einsilbige|Funktionswörter|'
                     r'Ableitbare|Fremdwörter|Monatsnamen)\b')
SKIP_SECTION = 'Funktionswörter in alphabetischer Reihenfolge'
WORD = re.compile(r"^[A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*$")


def slug(label):
    s = label.lower()
    for a, b in (('ä', 'ae'), ('ö', 'oe'), ('ü', 'ue'), ('ß', 'sz')):
        s = s.replace(a, b)
    return 'rs-' + re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def sections(path, cfg):
    current, lines = None, []
    for page in [p for first, last in cfg['pages'] for p in range(first, last + 1)]:
        mode = '-raw' if page in cfg['raw'] else '-layout'
        waiting = page in cfg['until_heading']
        text = subprocess.run(['pdftotext', mode, '-f', str(page), '-l', str(page), path, '-'],
                              check=True, capture_output=True, text=True).stdout
        for raw in text.splitlines():
            s = unicodedata.normalize('NFC', ' '.join(raw.split()))
            # Fußnote („* / + Zu diesen Funktionswörtern gehören …“) abschneiden
            s = re.sub(r'\s*[*+]?\s*Zu diesen Funktionswörtern.*$', '', s).strip()
            if not s or s.startswith(cfg['header']) or s in ('*', '+') \
                    or re.fullmatch(r'\d+', s) or s in ('Funktionswörter', 'Anhang'):
                continue
            if waiting and not HEADING.match(s):
                continue
            waiting = False
            if HEADING.match(s):
                if current:
                    yield current, lines
                current, lines = s, []
            else:
                lines.append(s)
    if current:
        yield current, lines


def tokens(lines):
    body = ''
    for line in lines:                       # Zeilenende = Trennung („kom-“) oder neues Wort
        body = body[:-1] + line if body.endswith('-') else (f'{body}, {line}' if body else line)
    for part in re.split(r'[,–]', body):
        part = part.replace('*', '').replace('+', '').strip()
        part = re.sub(r'^\((?:du|ein|sich)\)\s+', '', part)   # „(du) läufst“
        part = re.sub(r'\s+\([^)]*\)$', '', part)              # „genug (genügende)“
        part = re.sub(r'^\(([^)]*)\)$', r'\1', part)           # „(nichts)“
        if not part:
            continue
        if not WORD.match(part):
            sys.exit(f'Unbekannter Eintrag: {part!r}')
        yield part


def main(state, path):
    cfg = CONFIG[state]
    words, tags = {}, []
    for heading, body in sections(path, cfg):
        if heading == SKIP_SECTION:
            continue
        tag = slug(heading)
        group = 'Funktionswörter' if 'Funktionswörter' in heading else 'Rechtschreibung'
        if tag not in [t['id'] for t in tags]:
            tags.append({'id': tag, 'label': heading, 'group': group})
        for word in tokens(body):
            entry = words.setdefault(word, {'word': word, 'tags': []})
            if tag not in entry['tags']:
                entry['tags'].append(tag)
            if group == 'Funktionswörter' and 'funktionswort' not in entry['tags']:
                entry['tags'].append('funktionswort')
    tags.insert(0, {'id': 'funktionswort', 'label': 'Funktionswort', 'group': 'Liste'})
    json.dump({
        'id': state,
        'title': cfg['title'],
        'state': cfg['state'],
        'source': {**cfg['source'], 'retrieved': RETRIEVED},
        'tags': tags,
        'words': sorted(words.values(), key=lambda e: e['word'].lower()),
    }, sys.stdout, ensure_ascii=False, indent=1)
    sys.stdout.write('\n')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
