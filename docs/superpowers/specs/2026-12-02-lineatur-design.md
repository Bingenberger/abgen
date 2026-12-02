# Lineatur: Klassenstufen, Abstand, seitliche Striche, Hintergrund – Entwurf

Stand: 2026-12-02 · Zweig `lineatur` · von der Lehrkraft freigegeben („Ja“)

## Absicht

Die Schreiblineatur soll aussehen wie in der Schule üblich: Zeilen mit Abstand
dazwischen, links und rechts geschlossen, und je Klassenstufe die richtige Form. Klasse 3
folgt der Vorlage der Lehrkraft (PDF „Lineatur Klasse 3“, Klaus-Groth-Schule). Optional
liegt ein farbiger Kasten hinter dem Block, damit sich die weißen Zeilen abheben.

## Ziele

| Klasse | Linien                                                   | Zeilenhöhe          | Abstand (Vorgabe) | neue Zeile alle |
| ------ | -------------------------------------------------------- | ------------------- | ----------------- | --------------- |
| 1      | Ober-, Mittel-, Grund-, Unterlinie; seitlich geschlossen | 12 mm               | 6 mm              | 18 mm           |
| 2      | wie Klasse 1                                             | 10 mm               | 5 mm              | 15 mm           |
| 3      | geschlossener Mittelband-Kasten, Grundlinie kräftig      | 5 mm                | 12 mm             | 17 mm           |
| 4      | nur Grundlinie                                           | (3,5 mm unsichtbar) | 6,5 mm            | 10 mm           |

- Klasse 3 nach PDF: Kasten 5 mm, Kastenlinien 0,2 mm, Grundlinie (Unterkante) 0,4 mm,
  keine Ober- und Unterlinie, Zeilenvorschub 17 mm.
- Klasse 4: nur die Grundlinie; der „Mittelband“-Wert 3,5 mm bestimmt nur die
  Schriftgröße von Text auf der Lineatur.
- Seitliche Striche (dünn) schließen bei Klasse 1/2 von Ober- bis Unterlinie, bei Klasse 3
  den Kasten. Klasse 4 hat keine.
- **Zeilenabstand** einstellbar (mm); beim Wechsel der Klassenstufe springt er auf die
  Vorgabe der neuen Stufe.
- **Hintergrund** (Farbe, Standard aus): gefülltes Rechteck über das ganze Feld; die
  Zeilen rücken rundum 3 mm ein und sind weiß hinterlegt (eigene Bandfarben gehen vor).
- Schreiblernhaus nur bei Klasse 1 und 2 (bei 3/4 fehlen die Bänder).
- Text auf der Lineatur rastet weiter ein: Schriftgröße nach dem Mittelband, Zeilenabstand
  des Textes = Zeilenvorschub (Zeile + Abstand).

## Nicht-Ziele

Karofeld-Eingabe und proportionale Größenänderung (eigene Vorhaben). Keine weiteren
Lineaturarten (z. B. Lineatur 0 oder Hefte anderer Verlage).

## Alte Blätter

- `rowGap` fehlt: Klasse 1/2 → 0 (unverändert), Klasse 3/4 → Vorgabe der Stufe (die Form
  ändert sich ohnehin; ohne Abstand lägen die Kästen aufeinander).
- Klasse 3/4 sehen anders aus; ein Feld fasst weniger Zeilen, Text darauf kann verrutschen.
  Von der Lehrkraft so gewollt („muss so aussehen“).
- Die Migration alter Dokumente (Schemaversion 1 → 2) rechnet weiter mit der alten
  Geometrie, damit dort umgewandelter Text gleich bleibt.

## Ansätze

Nur ein sinnvoller Weg: die vorhandene Lineatur-Geometrie im Modell um Stil je Stufe,
Abstand und Einzug erweitern. Eine neue Feldart „Lineatur 3“ hätte doppelte Einstellungen
und Einrastlogik bedeutet.

## Festlegungen des Umsetzenden (zur Prüfung)

1. Abstand in mm, Bereich 0–30, Schritt 0,5; unabhängig von „Lineaturhöhe %“.
2. Hintergrund-Einzug fest 3 mm.
3. „Linienverhältnis“ wirkt nur bei Klasse 1/2 und wird sonst ausgeblendet.
