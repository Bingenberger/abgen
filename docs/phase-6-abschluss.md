# Phase 6 – Abschlussbericht

Stand: 25.10.2026

## Erfüllte Akzeptanzkriterien

| Schritt   | Kriterium                                                               | Ergebnis                                                                                                |
| --------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 6.1       | Zehner-, Zwanziger- und Hunderterfeld                                   | erfüllt – Addition in zwei Farben, Subtraktion mit Durchstreichen, Punkte oder Aufgabe gesucht          |
| 6.1       | Hundertertafel                                                          | erfüllt – Ausschnitt, Startzahl (auch Tausendertafel), sichtbare Zahlen zufällig/Zeile/Spalte/Diagonale |
| 6.1       | Zahlenstrahl inklusive Sprungbögen                                      | erfüllt – Schrittweite, Beschriftung, hohe und halbhohe Striche, Kästchen, bis sechs Sprungbögen        |
| 6.1       | Zahlenkette                                                             | erfüllt – Schrittweite, Glieder, plus oder mal, Lücken vorn, hinten oder abwechselnd                    |
| 6.1       | Uhr                                                                     | erfüllt – eine oder zwei Uhrzeiten, Zeiger oder Text vorgegeben, Einschränkung bis 5 Minuten            |
| 6.1       | Schriftliche Verfahren inklusive Subtraktionsverfahren                  | erfüllt – vier Rechenarten, bis fünf Zahlen, Übertragszeile, Division mit Rest                          |
| 6.1       | Halbschriftliches Rechnen                                               | erfüllt – stellenweises Zerlegen mit Rechenweg, Rechenzeichen abschaltbar                               |
| 6.1       | Zerlegungsaufgabe                                                       | erfüllt – Übergang am Zehner, Hunderter oder Tausender                                                  |
| 6.1       | Vergleichsaufgabe                                                       | erfüllt – `<`, `>`, optional `=`, gleichmäßig verteilt, wahlweise mit Rechnungen                        |
| 6.1       | Rechentabelle                                                           | erfüllt – Operator, Zeilen, Spalten, verdeckte Kopfwerte, Einmaleins-Reihen                             |
| 6.1       | Rechendreieck                                                           | erfüllt – Addition oder Multiplikation, Ecken oder Seiten gesucht                                       |
| 6.1       | Pfeilbild                                                               | erfüllt – 2 bis 8 Kästchen, Operatoren eingerahmt, beidseitig, Operatoren auch gesucht                  |
| 6.2       | Textlösung (Ablenker, gleiche Breite pro Seite), Bildlösung             | erfüllt – drei Rahmen, alternative Schreibweisen, Ablenker; Bildlösung mit falschen Bildern             |
| 6.3       | Selbstkontrolle: verknüpfte Felder, Motiv, Anzahl Ablenker, neu mischen | erfüllt – vier Motive, Ablenker aus den Lösungen abgeleitet                                             |
| 6.3       | Automatische Aktualisierung bei neuen Varianten                         | erfüllt – die Selbstkontrolle liest die Lösungen beim Zeichnen (siehe E50)                              |
| 6.4       | Stellenwertfarben auf alle Zahlen anwenden (Seitenoption)               | erfüllt – `setup.placeValueAll`, Ziffer für Ziffer eingefärbt                                           |
| Akzeptanz | Je Feld Generator-Tests und visueller Regressionstest                   | erfüllt – 27 Property-Tests (200 Läufe je Konfiguration) und vier Vergleichsbilder                      |
| Akzeptanz | Selbstkontrolle bleibt nach „Alles neu würfeln“ korrekt                 | erfüllt – eigener E2E-Test prüft Lösungen vor und nach dem Würfeln                                      |

## Prüfumfang

- 413 Unit-Tests (Vitest): 27 neue Property-Tests der Generatoren, 6 für den Lösungsrechner
  der neuen Arten, 16 für die Darstellung (Mathematikfelder, Lösungsfelder, Selbstkontrolle,
  Stellenwertfarben).
- 275 E2E-Tests (Playwright) auf Desktop-Chromium und Android-Tablet; neu: neun Tests für die
  Mathematikfelder, Lösungen, Selbstkontrolle und Stellenwertfarben sowie vier visuelle
  Regressionstests.
- Lint, Formatierung, Typprüfung und Build in allen sechs Paketen grün.

## Entscheidungen dieser Phase

Neu in `docs/entscheidungen.md`:

- **E47** Ein Modul je Feldgruppe statt vierzehn Einzeldateien.
- **E48** Felder mit eigener Darstellung (SVG) lesen dieselben Zellen.
- **E49** Punktefelder speichern jeden Punkt als eigene Zelle.
- **E50** Die Selbstkontrolle liest die Lösungen beim Zeichnen.
- **E51** Stellenwertfarben als Seitenoption.

## Grenzen und offene Punkte

1. **Noch ohne Generator** sind die Aufgabenarten, die der Auftrag erst für den Endausbau
   nennt: magisches Quadrat, Operatorfeld, Rechenrad, Mal-Tabelle mit Summen, Geobrett und
   Textaufgabe (Phase 8).
2. **Schriftliche Subtraktion:** Die drei Verfahren (Ergänzen, Entbündeln, bayerisch) sind
   im Modell vorgesehen; die Darstellung zeigt bisher die gemeinsame Form ohne
   verfahrensspezifische Hilfszeichen.
3. **Hundertertafel:** „Muster frei malen“ (Anhang C) fehlt noch; Kästchen lassen sich
   bisher nur über die sichtbaren Zahlen steuern.
4. **Bildlösung** zeigt im Druck das richtige Bild bzw. ein leeres Feld. Die Ablenkerbilder
   braucht erst der Player in Phase 7.
5. **Manueller Modus** rechnet jetzt auch Rechendreieck, Zahlenkette, Pfeilbild,
   Rechentabelle und Vergleich aus; für Uhr, Zahlenstrahl und die schriftlichen Verfahren
   gibt es noch keine automatische Ergänzung.
6. Die drei fehlenden Schriften aus Anhang D sind weiterhin offen.

## Fragen an den Auftraggeber

Keine blockierenden Fragen. Drei Punkte zur Kenntnis:

1. **Subtraktionsverfahren:** Soll die Darstellung die Hilfszeichen des jeweiligen
   Verfahrens zeigen (Ergänzen mit Übertragspunkten, Entbündeln mit durchgestrichenen
   Ziffern)? Das wäre ein überschaubarer Zusatz.
2. **Punktefelder:** Die Punkte stehen in Blau und Rot. Falls Ihre Schule andere Farben
   nutzt, nehmen wir sie als Einstellung auf.
3. **Selbstkontrolle:** Die Ablenker entstehen aus den Lösungen. Wenn Sie lieber eigene
   Ablenker eintragen möchten, ergänzen wir ein Textfeld dafür.
