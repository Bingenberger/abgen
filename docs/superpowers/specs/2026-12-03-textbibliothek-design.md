# Textbibliothek – Konzept (Dezember 2026)

## Absicht

Die Bibliothek ist heute „eher Mittelgut“: 12 kurze Lesetexte und ein Reiter mit 10 Bildern.
Die Bilder sind durch die Bildsuche (BildWort, ARASAAC, Schulgalerie) überholt und fallen weg.
Übrig bleibt eine **Textbibliothek**, die deutlich mehr Vielfalt bietet. Die Lehrkraft nutzt
die Texte

- als **Lesetexte**,
- als **Abschreibtexte**,
- als **Grundlage für den Grammatikunterricht** („heute üben wir das Präteritum“).

Dafür braucht es viele thematische Settings, verschiedene Längen, verschiedene Textsorten und
Texte, in denen ein Grammatik-Phänomen gezielt gehäuft vorkommt.

## Ziele

- Rund **160–200 neu geschriebene Texte** (eigens für abgen, CC0), Klasse 1–4.
- Filter nach **Thema, Klasse, Länge, Textsorte, Grammatik-Schwerpunkt** und enthaltenem Wort.
- Jeder Text in bis zu **drei Fassungen** (kurz, mittel, lang) derselben Geschichte bzw.
  desselben Sachverhalts; in der Vorschau umschaltbar.
- Einfügen **als Lesetext** (Textfeld) oder **als Abschreibtext** (Textfeld plus passende
  Schreiblinien in der Lineatur der Klasse).
- Ein Prüfskript (als Test) sichert, was sich maschinell prüfen lässt.

## Nicht-Ziele

- Fertige Grammatik-Aufgaben aus einem Text („Markiere alle Verben“, „Setze ins Präteritum“)
  – spätere Stufe, setzt auf dieser Bibliothek auf.
- Eigenes Layout je Textsorte (Briefkopf, Rezeptkarte), Vorlesefunktion, Lesbarkeitsindex.
- Eigene Texte der Lehrkraft in der Bibliothek speichern (kann später kommen).

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- Texte aus Lesebüchern/Kinderbüchern oder deren Nachahmung (Figuren, Handlungen).
- Rechtschreib- oder Grammatikfehler in den Texten.
- Ein Text trägt einen Grammatik-Schwerpunkt, den er kaum enthält.
- Klischees und Stereotype (Rollenbilder, Herkunft); Gewalt, Angst als Selbstzweck, Marken.
- Klasse-1-Texte mit langen, verschachtelten Sätzen.

## Gewählter Weg

**Weg 1 – Textdateien je Thema, neuer Texte-Dialog** (gewählt von der Lehrkraft).

Verworfen:

- _Weg 2 – jede Fassung als eigener Text:_ Liste dreimal so lang, die Fassungen einer
  Geschichte gehören nicht mehr erkennbar zusammen.
- _Weg 3 – zusätzlich Grammatikübungen aus dem Text:_ eigenes großes Projekt; kommt später
  auf Weg 1.

## Inhalt (Entscheidungen der Lehrkraft und meine Vorschläge)

Entschieden: neu geschriebene Texte; Lesen, Abschreiben, Grammatik; Textsorten als Filter
(Variante C); rund 15 Themen, alle Klassen, kurze/mittlere/lange Fassung; Umfang 150–200.

Meine Festlegungen (vom Plan übernommen, korrigierbar):

**Themen (15):** Familie · Freundschaft · Schule · Tiere · Natur & Wald · Jahreszeiten &
Wetter · Feste & Feiern · Sport & Spiel · Essen & Kochen · Verkehr & Unterwegs · Berufe ·
Körper & Gesundheit · Reisen & Ferien · Fantasie & Abenteuer · Medien & Technik.

**Textsorten (7):** Erzählung · Sachtext · Brief/Nachricht · Tagebuch · Anleitung (Rezept,
Bastel-, Spielanleitung) · Gedicht · Rätsel.

**Grammatik-Schwerpunkte (12):** Nomen & Artikel · Verben · Adjektive · Pronomen ·
Präsens · Präteritum · Perfekt · Futur · wörtliche Rede · Satzarten · zusammengesetzte Nomen ·
Satzglieder (klare Hauptsätze, Subjekt–Prädikat–Objekt). Ein Text hat 0–2 Schwerpunkte.
Futur, Pronomen und Satzglieder erst ab Klasse 3; Perfekt ab Klasse 2.

**Längen in Wörtern je Klasse** (kurz / mittel / lang):

| Klasse | kurz   | mittel  | lang    |
| ------ | ------ | ------- | ------- |
| 1      | 15–30  | 31–50   | 51–80   |
| 2      | 30–50  | 51–90   | 91–140  |
| 3      | 50–90  | 91–150  | 151–220 |
| 4      | 70–120 | 121–200 | 201–300 |

Gedichte und Rätsel dürfen nur eine Fassung haben (Länge dann nach Wortzahl eingeordnet).

**Abdeckung (Mindestwerte, vom Test geprüft):**

- jedes Thema in jeder Klasse mindestens 2 Texte,
- jede Textsorte mindestens 10 Texte,
- jeder Schwerpunkt mindestens 8 Texte (in den Klassen, für die er gilt),
- mindestens 60 % der Texte (ohne Gedicht/Rätsel) haben alle drei Fassungen.

**Schreibregeln:**

- Klasse 1: kurze Hauptsätze (im Schnitt höchstens 8 Wörter), lautgetreue, häufige Wörter,
  Druckschrift-tauglich; Klasse 2: wenige Nebensätze; Klasse 3/4: abwechslungsreicher Satzbau.
- Fassungen erzählen dasselbe; die längere ergänzt, die kürzere lässt weg (keine anderen
  Fakten).
- Namen vielfältig und alltagsnah; keine Marken, keine realen Personen.
- Sachtexte sachlich richtig und für Kinder überprüfbar; keine Zahlen ohne Gewähr.
- Gedichte mit Reim und gleichmäßigem Takt; Rätsel mit eindeutiger Lösung (Lösung als eigenes
  Feld, wird nicht mit eingefügt).
- Aktuelle Rechtschreibung (ß/ss), Anführungszeichen „…“.
- Die 12 bisherigen Texte werden ins neue Format übernommen (ggf. um Fassungen ergänzt).

## Technik

**Daten:** `packages/text/src/texts/<thema>.json` (ein File je Thema), vom Build mit nach
`dist/texts` kopiert (wie die Wortlisten). Je Text:

```json
{
  "id": "bei-oma",
  "title": "Bei Oma",
  "topic": "familie",
  "grade": 1,
  "type": "erzaehlung",
  "focus": ["praesens", "nomen"],
  "variants": { "kurz": "…", "mittel": "…", "lang": "…" },
  "solution": "nur bei Rätseln"
}
```

Absätze mit Leerzeile (`\n\n`), Gedichtzeilen mit `\n`. Themen-, Textsorten- und
Schwerpunkt-Bezeichnungen stehen einmal in `packages/text/src/texts/index.ts` (IDs →
deutsche Namen). Die bisherige Konstante `LIBRARY_TEXTS` entfällt; `findTexts` filtert über
die Dateien.

**Prüfung (Vitest in `packages/text`):** Schema und eindeutige IDs; Wortzahl jeder Fassung im
Bereich ihrer Klasse; kurz < mittel < lang; Abdeckung wie oben; Heuristiken je Schwerpunkt:
wörtliche Rede → mindestens zwei „…“-Paare; Satzarten → mindestens ein `?` und ein `!`;
Klasse 1 → mittlere Satzlänge ≤ 8 Wörter; Gedicht → mindestens 4 Zeilen; Rätsel → Lösung
vorhanden. Präteritum/Perfekt/Futur → typische Formen (z. B. „wird … “ bei Futur,
Hilfsverb + Partizip bei Perfekt) mindestens dreimal – grob, aber fängt Verwechslungen.

**Server:** `GET /api/library/texts` mit Filtern `topic, grade, type, focus, length,
contains`; Antwort `{ texts, facets }` (Themen, Textsorten, Schwerpunkte mit Anzahl).
`/api/library/images`, `/api/library/files/*`, `readImageLibrary` und `assets/library/`
entfallen; bereits eingefügte Bibliotheksbilder liegen als Assets im Dokument und bleiben.

**Web:** Der Dialog „Bibliothek“ wird zum Dialog **„Texte“** (Kachel unter Üben → Fertiges,
Befehl `insert.library` bleibt). Links Filter, Mitte Trefferliste (Titel, Klasse, Textsorte,
Schwerpunkte, Wortzahl), rechts Vorschau mit Umschalter kurz/mittel/lang und zwei Knöpfen:

```
┌ Texte ─────────────────────────────────────────────────────────────┐
│ Thema [alle ▾]  Klasse [2 ▾]  Länge [mittel ▾]                     │
│ Textsorte [alle ▾]  Schwerpunkt [Präteritum ▾]  Enthält [      ]   │
├──────────────────────────────┬─────────────────────────────────────┤
│ ▸ Der verlorene Schlüssel    │ Der verlorene Schlüssel  Kl. 2      │
│   Erzählung · Präteritum · 74│ [kurz] [mittel] [lang]              │
│ ▸ Ein Brief an Opa           │ Gestern suchte Lara ihren …         │
│   Brief · Präteritum · 61    │                                     │
│ …                            │ [Als Lesetext] [Als Abschreibtext]  │
└──────────────────────────────┴─────────────────────────────────────┘
```

- **Als Lesetext:** Textfeld (170 mm breit, Höhe wächst mit), Titel als fett gesetzter erster
  Absatz, Absätze und Gedichtzeilen bleiben erhalten.
- **Als Abschreibtext:** dasselbe Textfeld, darunter ein Schreiblinien-Feld (`linedText`) in
  der Lineatur der Textklasse mit so vielen Zeilen, wie der Text grob braucht (Zeichen je
  Zeile aus Lineatur und Breite geschätzt, plus eine Reserve); passt es nicht mehr auf die
  Seite, endet es am unteren Rand.
- Rätsel: Lösung wird nicht eingefügt.

## Dem Umsetzenden überlassen

- Genaue Schätzung „Zeichen je Zeile“ je Lineatur; Lage der Felder auf der Seite (freier Platz
  wie bei anderen Einfügungen).
- Reihenfolge der Treffer (Vorschlag: Klasse, dann Titel).
- Aufteilung des Schreibens in Pakete je Thema; jedes Paket muss das Prüfskript bestehen.
- Kleinere Bedienfragen im Dialog (Tastatur, leere Treffer).
