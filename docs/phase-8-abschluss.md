# Phase 8 – Abschlussbericht (Endausbau)

Stand: 25.10.2026

## Erfüllte Akzeptanzkriterien

| Schritt   | Kriterium                                                      | Ergebnis                                                                                             |
| --------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 8.1       | Geobrett (alle Aufgabentypen)                                  | erfüllt – Fläche, Umfang, Spiegelbild, Spiegelachse, Drehung, rechte Winkel, Parallelen, Koordinaten |
| 8.1       | Mal-Tabelle mit Summen                                         | erfüllt – Faktoren am Rand, Zeilen- und Spaltensummen, Kontrollzahl, drei Stufen                     |
| 8.1       | Rechenrad                                                      | erfüllt – zwei oder drei Ringe, 3–12 Segmente, Lücken ringweise oder abwechselnd                     |
| 8.1       | Magisches Quadrat                                              | erfüllt – 3 × 3 und 5 × 5, Zauberzahl, Anzahl sichtbarer Felder einstellbar                          |
| 8.1       | Operatorfeld                                                   | erfüllt – mit oder ohne Mitte, 3–10 Strahlen                                                         |
| 8.1       | Diagramm (Balken, Säulen, Kreis)                               | erfüllt – Achsen, Höchstwert, Legende                                                                |
| 8.1       | Formeleditor (AsciiMath)                                       | erfüllt – eigener Übersetzer nach MathML für Brüche, Potenzen, Wurzeln, Rechenzeichen                |
| 8.2       | Kreuzworträtsel                                                | erfüllt – legt die Wörter selbst kreuzend ins Gitter, meldet, was nicht passt                        |
| 8.2       | Silbenrätsel                                                   | erfüllt – Silbenkärtchen gemischt, Schreiblinien darunter                                            |
| 8.2       | Zuordnen per Linie                                             | erfüllt – eigene Paare oder gewürfelte Aufgaben, Lösung als Linien                                   |
| 8.2       | Ankreuzen/Multiple Choice und Richtig/Falsch                   | erfüllt – eigene Fragen oder gewürfelte Rechnungen, Kreuze nur auf dem Lösungsblatt                  |
| 8.2       | Anlauttabelle                                                  | erfüllt – 34 Anlaute, eigene Wörter möglich, Spaltenzahl einstellbar                                 |
| 8.2       | Stellenwerttafel                                               | erfüllt – 2 bis 6 Stellen, Zahl zerlegen oder bilden                                                 |
| 8.2       | Rechengeld                                                     | erfüllt – Münzen und Scheine, kleinste Stückelung, Betrag ablesen oder passend legen                 |
| 8.2       | Mehrsystemblöcke                                               | erfüllt – Tausender, Hunderter, Zehner, Einer als Blockbild                                          |
| 8.2       | Piktogramme für Arbeitsaufträge                                | erfüllt – zwölf Symbole mit Beschriftung                                                             |
| 8.2       | Differenzierungssymbole und Niveau-Varianten                   | erfüllt – Stufe je Feld, Sterne im Editor, Vorschau und Druck je Niveau                              |
| 8.3       | Textbibliothek mit Filtern (Wortanzahl, Thema, Lesewörter)     | erfüllt – zwölf eigene Lesetexte, Klassen 1 bis 4                                                    |
| 8.3       | Wörterbuch mit Grundwortschatz und Buchstabenfiltern           | erfüllt – 2016 Wörter, Filter nach Anfang, Buchstaben und Silbenzahl                                 |
| 8.3       | Bildbibliothek mit Stilvarianten aus frei lizenzierten Quellen | erfüllt – zehn eigene Motive unter CC0, farbig und als Umriss                                        |
| 8.4       | Schulbibliothek für Vorlagen und Blätter                       | erfüllt – Vorlagen seit Phase 4.3, Blätter jetzt freigeben, ansehen und kopieren                     |
| 8.4       | Gemeinsames Bearbeiten (Yjs)                                   | erfüllt – WebSocket je Blatt, Felder einzeln zusammengeführt, Anwesenheitsleiste                     |
| Akzeptanz | Je Feld Generator-Tests und visueller Regressionstest          | erfüllt – 30 neue Property-Tests, zwei neue Vergleichsbilder                                         |

## Prüfumfang

- 494 Unit-Tests (Vitest): 30 neue Property-Tests der Generatoren, 24 für die neuen
  Darstellungen, 9 für die Bibliothek und 5 für das gemeinsame Bearbeiten.
- 321 E2E-Tests (Playwright) auf Desktop-Chromium und Android-Tablet; neu: fünfzehn Tests
  für die neuen Felder, Formate, Differenzierung, Bibliothek, Schulbibliothek und
  gemeinsames Bearbeiten.
- Lint, Formatierung, Typprüfung und Build in allen sechs Paketen grün.

## Prüfung am laufenden Stack (Docker)

Alle vier Container wurden neu gebaut und einmal zusammen geprüft:

| Prüfung                               | Ergebnis                                                        |
| ------------------------------------- | --------------------------------------------------------------- |
| `/api/health`                         | `{"status":"ok","database":"ok"}`                               |
| Lesetexte, Thema und Lesewort         | 12 Texte, 8 Themen, Filter greifen                              |
| Wörterbuch (`Sch`, zwei Silben)       | 8 Treffer aus dem Grundwortschatz                               |
| Bildbibliothek                        | 10 Motive, CC0, SVG über nginx mit `image/svg+xml`              |
| Bibliothek ohne Anmeldung             | 401 – nichts ist offen                                          |
| Blatt für die Schule freigeben        | zweite Lehrkraft sieht es in der Schulbibliothek und kopiert es |
| Gemeinsames Bearbeiten über nginx     | Feld und Anwesenheit kommen im zweiten Fenster an               |
| Gemeinsames Bearbeiten ohne Anmeldung | WebSocket wird mit 1008 „Kein Zugriff" geschlossen              |
| PDF-Druck (Regression Phase 4)        | 200, `application/pdf`, eine Seite, Schriften eingebettet       |

Dabei fiel ein Fehler im Web-Image auf: `docker/web.Dockerfile` baute `@abgen/text`
nicht mit, seit der Renderer die Bibliothek nutzt. Der Filter ist ergänzt, das Image
baut wieder.

## Entscheidungen dieser Phase

Neu in `docs/entscheidungen.md`:

- **E57** Neue Formate erweitern Anhang A, statt ihn zu umgehen.
- **E58** Differenzierung ist eine Sicht, keine Kopie.
- **E59** Eigene Bildbibliothek unter CC0.
- **E60** Der Grundwortschatz dient als Testkorpus und als Wörterbuch.
- **E61** Gemeinsames Bearbeiten über ein Yjs-Dokument je Feld.

## Grenzen und offene Punkte

1. **Textaufgaben** (Anhang C) haben weiterhin keinen Generator; sie brauchen einen
   Themen- und Satzbaukasten, der mit Ihnen abgestimmt werden sollte.
2. **Bildbibliothek:** zehn Motive sind ein Anfang. Weitere Motive können jederzeit als
   SVG in `assets/library/<name>/` gelegt werden – sie erscheinen ohne Codeänderung.
3. **Gemeinsames Bearbeiten** führt Felder zusammen, nicht einzelne Buchstaben in einem
   Textfeld: Wenn zwei Lehrkräfte gleichzeitig denselben Text tippen, gewinnt der letzte
   Stand. Für zeichengenaues Zusammenführen bräuchte TipTap die Yjs-Bindung.
4. **Der Server hält die Yjs-Dokumente im Speicher**; nach einem Neustart beginnt die
   Sitzung neu aus dem gespeicherten Blatt. Für eine Schule reicht das.
5. **Kreuzworträtsel** legt die Wörter mit einem einfachen Verfahren; bei vielen Wörtern
   ohne gemeinsame Buchstaben bleibt eines liegen und wird gemeldet.
6. Die drei fehlenden Schriften aus Anhang D (`grundschrift`, `gruschudru-basic`,
   `fibel-nord`) sind weiterhin offen – sie brauchen eine Lizenz.

## Fragen an den Auftraggeber

1. **Textaufgaben:** Welche Themen sollen die Sachaufgaben abdecken (Einkauf, Zeit, Längen,
   Geld …), und sollen sie ein- oder mehrschrittig sein? Danach bauen wir den Generator.
2. **Bildbibliothek:** Welche Motive fehlen Ihnen am meisten? Wir zeichnen sie nach.
3. **Schulbibliothek:** Zurzeit übernimmt die zweite Lehrkraft ein freigegebenes Blatt
   als Kopie – das Original bleibt der Besitzerin. Soll sie es stattdessen auch direkt
   öffnen und gemeinsam bearbeiten dürfen? Der Kanal dafür wäre schon offen.
