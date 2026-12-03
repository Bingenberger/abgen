"""Grundwortschatz Bayern (LehrplanPLUS, Jahrgangsstufen 1/2 und 3/4) in das Listenformat.

Aufruf (braucht `pdftotext` aus poppler-utils):
    python3 -I scripts/wordlists/by.py "5_Grundwortschatz 1_2.pdf" "6_Grundwortschatz 3_4.pdf" \
      > packages/text/src/wordlists/by.json

Quellen: https://www.lehrplanplus.bayern.de/fm/71/5_Grundwortschatz%201_2.pdf
         https://www.lehrplanplus.bayern.de/fm/71/6_Grundwortschatz%203_4.pdf
Jedes Wort steht dort unter genau einem Übungsschwerpunkt („Wörter mit <ie>: …“); der
Schwerpunkt wird ein Kennzeichen. Paare wie „Baum – Bäume“ ergeben beide Wörter.
"""
import json, re, subprocess, sys, unicodedata

RETRIEVED = '2026-12-03'
HEADINGS = ('Nutzung des', 'Wörter beim Schreiben', 'Verschiedenheit von', 'Silbenaufbau und',
            'Verbindung von', 'Schreibungen, für die', 'Wörter aus dem Häufigkeitswortschatz',
            'Wörter mit Rechtschreibbesonderheiten', 'regelhafte Besonderheiten',
            'nicht-regelhafte Besonderheiten', 'Wörter, wenn möglich', 'Flektierte Wörter',
            'Umlautung und Auslautverhärtung, auch', 'Flexions- und Präteritumsformen',
            'Wörter mit regelhaften', 'Wörter mit nicht-regelhaften')
NOISE = re.compile(r'^(\d+|Seite \d von \d|Ergänzende Informationen.*|Hier sind sowohl.*|'
                   r'nungs-h.*|die Unterscheidung.*|und 2:.*)$')
WORD = re.compile(r"^[A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*$")
HAEUFIG = 'Wörter aus dem Häufigkeitswortschatz'


def slug(label):
    s = label.lower()
    for a, b in (('ä', 'ae'), ('ö', 'oe'), ('ü', 'ue'), ('ß', 'sz')):
        s = s.replace(a, b)
    return 'rs-' + re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def groups(path):
    """(Schwerpunkt, Text) in Reihenfolge."""
    text = subprocess.run(['pdftotext', '-layout', path, '-'], check=True, capture_output=True,
                          text=True).stdout
    started, label, body, pending = False, None, [], ''
    for raw in text.splitlines():
        s = unicodedata.normalize('NFC', ' '.join(raw.split()))
        if pending:                      # Überschrift über zwei Zeilen („kombi-“ / „niert“)
            label, pending = pending[:-1] + s, ''
            continue
        if not s or NOISE.match(s):
            continue
        if s.startswith(HEADINGS):
            started = True
            if label and body:
                yield label, ' '.join(body)
            body = []
            if s.endswith('-'):
                pending = s
            else:
                label = s
            continue
        if not started:
            continue
        m = re.match(r'^([^,–]+?)\s*:\s*(.*)$', s)
        if m:
            if label and body:
                yield label, ' '.join(body)
            label, body = m.group(1), [m.group(2)]
        else:
            body.append(s)
    if label and body:
        yield label, ' '.join(body)


def tokens(body):
    body = re.sub(r'(\w)- (\w)', r'\1\2', body)          # Trennung am Zeilenende
    for part in re.split(r'[,–]', body):
        part = re.sub(r'\d+$', '', part.strip())         # Fußnotenzeichen („liebt1“)
        if not part:
            continue
        if not WORD.match(part):
            sys.exit(f'Unbekannter Eintrag: {part!r}')
        yield part


def main(path12, path34):
    words, tags = {}, []
    for path, grade in ((path12, 'k12'), (path34, 'k34')):
        for label, body in groups(path):
            tag = 'haeufig' if label == HAEUFIG else slug(label)
            if tag not in [t['id'] for t in tags] and tag != 'haeufig':
                tags.append({'id': tag, 'label': label, 'group': 'Rechtschreibung'})
            for word in tokens(body):
                entry = words.setdefault(word, {'word': word, 'tags': []})
                for t in (grade, tag):
                    if t not in entry['tags']:
                        entry['tags'].append(t)
    tags = [{'id': 'k12', 'label': 'Klasse 1/2', 'group': 'Klassenstufe'},
            {'id': 'k34', 'label': 'Klasse 3/4', 'group': 'Klassenstufe'},
            {'id': 'haeufig', 'label': 'Häufigkeitswort', 'group': 'Liste'}] + tags
    json.dump({
        'id': 'by',
        'title': 'Grundwortschatz Bayern',
        'state': 'Bayern',
        'source': {
            'publisher': 'ISB Bayern – LehrplanPLUS Grundschule',
            'title': 'Grundwortschatz für die Jahrgangsstufen 1 und 2 sowie 3 und 4',
            'url': 'https://www.lehrplanplus.bayern.de/serviceinformation/l43303',
            'retrieved': RETRIEVED,
        },
        'tags': tags,
        'words': sorted(words.values(), key=lambda e: e['word'].lower()),
    }, sys.stdout, ensure_ascii=False, indent=1)
    sys.stdout.write('\n')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
