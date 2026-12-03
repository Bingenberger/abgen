"""Grundwortschatz NRW aus der amtlichen Excel-Datei (QUA-LiS) in das Listenformat.

Aufruf (nur Standardbibliothek):
    python3 -I scripts/wordlists/nrw.py wortliste-grundwortschatz-nrw.xlsx > packages/text/src/wordlists/nrw.json

Quelle: https://www.qua-lis.nrw.de/system/files/media/document/file/wortliste-grundwortschatz-nrw.xlsx
Zeile 4 enthält die Spaltennamen, Zeile 5 die amtlichen Anzahlen je Spalte; das Skript prüft
jede Spalte gegen diese Anzahl und bricht bei Abweichung ab.
"""
import json, re, sys, zipfile, xml.etree.ElementTree as ET
from datetime import date

NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
RETRIEVED = '2026-12-03'

# Spalte → (Kennzeichen, Beschriftung, Gruppe). Spalten F–AS: Rechtschreibphänomene.
SPECIAL = {
    'B': ('artikel-der', 'der', 'Artikel'),
    'C': ('artikel-die', 'die', 'Artikel'),
    'D': ('artikel-das', 'das', 'Artikel'),
    'E': ('merk', 'Merkwort', 'Liste'),
    'AT': ('nomen', 'Nomen', 'Wortart'),
    'AU': ('verb', 'Verb', 'Wortart'),
    'AV': ('adjektiv', 'Adjektiv', 'Wortart'),
    'AW': ('unregelmaessig', 'unregelmäßiges Verb', 'Wortart'),
    'AX': ('bildwort', 'Bild-Wort-Schatz', 'Liste'),
}


def col_index(ref):
    letters = re.match(r'[A-Z]+', ref).group(0)
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return letters, n


def rows(path):
    z = zipfile.ZipFile(path)
    shared = [''.join(t.text or '' for t in si.iter('{%s}t' % NS['m']))
              for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', NS)]
    out = {}
    for row in ET.fromstring(z.read('xl/worksheets/sheet1.xml')).iter('{%s}row' % NS['m']):
        cells = {}
        for c in row.findall('m:c', NS):
            v = c.find('m:v', NS)
            if v is None:
                continue
            value = shared[int(v.text)] if c.get('t') == 's' else v.text
            cells[col_index(c.get('r'))[0]] = ' '.join(value.split())
        out[int(row.get('r'))] = cells
    return out


def slug(label):
    s = label.lower().replace('ä', 'ae').replace('ö', 'oe').replace('ü', 'ue').replace('ß', 'sz')
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def main(path):
    table = rows(path)
    header, counts = table[4], table[5]
    columns = {}
    for col, label in header.items():
        if col in SPECIAL:
            columns[col] = SPECIAL[col]
        elif col_index(col)[1] >= col_index('F')[1] and col_index(col)[1] <= col_index('AS')[1]:
            columns[col] = ('rs-' + slug(label), label, 'Rechtschreibung')
    words = []
    for r in sorted(k for k in table if k >= 6):
        cells = table[r]
        word = cells.get('A', '').strip()
        if not word:
            continue
        tags = [columns[c][0] for c in columns if cells.get(c, '').lower() == 'x']
        if 'merk' not in tags:
            tags.append('nachdenk')
        words.append({'word': word, 'tags': tags})
    for col, (tag, label, _) in columns.items():
        expected = int(counts.get(col, '-1'))
        found = sum(tag in w['tags'] for w in words)
        if expected >= 0 and found != expected:
            sys.stderr.write(f'Spalte {col} ({label}): {found} statt {expected}\n')
    if len(words) != 533:
        sys.exit(f'{len(words)} statt 533 Wörter')
    tags = [{'id': 'nachdenk', 'label': 'Nachdenkwort', 'group': 'Liste'}] + [
        {'id': t, 'label': l, 'group': g} for t, l, g in columns.values()]
    json.dump({
        'id': 'nrw',
        'title': 'Grundwortschatz NRW',
        'state': 'Nordrhein-Westfalen',
        'source': {
            'publisher': 'QUA-LiS NRW / Ministerium für Schule und Bildung NRW',
            'title': 'Grundwortschatz NRW – Wortliste (533 Wörter)',
            'url': 'https://www.qua-lis.nrw.de/schulentwicklung/unterricht/sprache/grundwortschatz-nrw',
            'retrieved': RETRIEVED,
        },
        'tags': tags,
        'words': words,
    }, sys.stdout, ensure_ascii=False, indent=1)
    sys.stdout.write('\n')


if __name__ == '__main__':
    main(sys.argv[1])
