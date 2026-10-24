# Phase 3 – Abschlussbericht

Stand: 24.10.2026

## Erfüllte Akzeptanzkriterien

| Schritt   | Kriterium                                                                                             | Ergebnis                                                                                      |
| --------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 3.1       | Seedbarer PRNG, Seed aus `hash(document.seed, item.id, reseed, variantIndex)`                         | erfüllt – sfc32 mit xmur3-Streuung, `seedFor()` in `packages/generators/src/rng.ts`           |
| 3.1       | Gemeinsame Bausteine: Zahlenraum, Rechenart, Übergänge, Ziffernmuster, Null erlaubt, Aufgabentyp      | erfüllt – `packages/generators/src/blocks.ts`                                                 |
| 3.1       | Vertrag `generate(config, rng, capacity) → Cell[]` und `validate(config) → Warning[]`                 | erfüllt – ein Register je Aufgabenart, `generateTask()` als gemeinsame Tür                    |
| 3.1       | 1000 Läufe je Konfiguration ohne Regelverstoß                                                         | erfüllt – Property-Tests für alle drei Felder                                                 |
| 3.1       | Widersprüchliche Konfigurationen liefern Warnungen, Abbruch nach höchstens 10 000 Versuchen           | erfüllt – `attempt()` bricht ab, die Warnung steht im Eigenschaften-Panel                     |
| 3.2       | Generischer Renderer für Zellen nach `slot`                                                           | erfüllt – `packages/render/src/fields/task.tsx`, ein Layout je Aufgabenart                    |
| 3.2       | Modusumschaltung gewürfelt/von Hand, Zellen direkt editieren (Enter = nächste Zelle, Esc = Feldebene) | erfüllt – Zelleneditor im Editor, Alt+L schaltet Vorgabe/Lösung um                            |
| 3.2       | „Neu würfeln“ für Feld und ganzes Blatt                                                               | erfüllt – Schaltfläche im Panel, Befehle im Menü „Bearbeiten“                                 |
| 3.2       | Manueller Modus berechnet eindeutige Lösungen                                                         | erfüllt – `solveTask()` füllt nur eindeutig bestimmte Zellen, Eingaben bleiben stehen         |
| 3.3       | Rechenpäckchen (Anhang C)                                                                             | erfüllt – vier Rechenarten, Rest, Lücke an jeder Stelle, Muster, Übergänge, Strategiepäckchen |
| 3.3       | Zahlenmauer (Anhang C)                                                                                | erfüllt – 2–5 Ebenen, plus oder mal, Vorgaben unten/oben/Lücken/gemischt                      |
| 3.3       | Zahlenhaus (Anhang C)                                                                                 | erfüllt – Zerlegungen, Dach vorgegeben oder gesucht, Hälften, gemischt                        |
| 3.4       | Rendermodus `solution` zeigt Lösungszellen in der Lösungsfarbe                                        | erfüllt – Arbeitsblatt ohne, Lösungsblatt mit Lösungen; im Editor zur Kontrolle sichtbar      |
| Akzeptanz | Ein Blatt mit den drei Feldern erzeugt reproduzierbar identisches Arbeits- und Lösungsblatt           | erfüllt – E2E-Test vergleicht beide Blätter vor und nach dem Neuladen                         |
| Akzeptanz | Generator-Snapshots für feste Seeds                                                                   | erfüllt – Snapshot-Tests je Aufgabenart in `packages/generators/src/tasks.test.ts`            |

## Prüfumfang

- 274 Unit-Tests (Vitest), davon 49 in `packages/generators` (Property-Tests mit 1000 Läufen
  je Konfiguration, Seed-Reproduzierbarkeit, Snapshots, Lösungsrechner).
- 200 E2E-Tests (Playwright) auf Desktop-Chromium und Android-Tablet, darunter zehn neue
  Tests für Aufgabenfelder und zwei zusätzliche visuelle Regressionstests
  (Arbeitsblatt und Lösungsblatt einer Zahlenmauer).
- Lint, Formatierung, Typprüfung und Build in allen sechs Paketen grün.

## Entscheidungen dieser Phase

Neu in `docs/entscheidungen.md`:

- **E32** Seed je Aufgabe aus Dokument-Seed, Feld-Kennung, `reseed` und Variantennummer;
  „Neu würfeln“ erhöht nur `reseed`, damit das übrige Blatt gleich bleibt.
- **E33** Ein Register für die Aufgabenarten statt Vererbung – spätere Felder kommen ohne
  Änderung an Editor, Renderer oder Modell dazu.
- **E34** Abbruch nach 10 000 Versuchen mit einer Warnung statt einer Endlosschleife.
- **E35** Im Modus „von Hand“ haben selbst getippte Zellen Vorrang; alle übrigen Lösungszellen
  werden vor jedem Nachrechnen geleert.
- **E36** Zahlenmauer und Zahlenhaus zeichnen jede Zelle als Kästchen, das Rechenpäckchen nur
  die gesuchte Zahl.

Strategiepäckchen entstehen aus einer gemeinsamen Grundaufgabe; aus mehreren Versuchen wird
das Päckchen genommen, das den Zahlenraum am besten ausnutzt.

## Grenzen und offene Punkte

1. **Weitere Aufgabenarten** (Rechenketten, Zahlenstrahl, Platzhalteraufgaben, Tauschaufgaben
   als eigenes Feld, Sachaufgaben, Uhrzeit, Geld, Maße, Lesen/Schreiben) folgen laut Auftrag in
   den Phasen 5 und 6; ihre Aufgabenarten sind im Modell bereits vorgesehen.
2. **Varianten** (`variantIndex`) sind im Seed berücksichtigt, bekommen ihre Oberfläche aber
   erst mit dem PDF-Export in Phase 4.
3. **Kapazität:** `generate()` bekommt die verfügbare Höhe als `capacity` und kürzt die Anzahl
   der Zeilen; eine Warnung „passt nicht aufs Feld“ gibt es noch nicht.
4. Die drei fehlenden Schriften aus Anhang D (`grundschrift`, `gruschudru-basic`, `fibel-nord`)
   sind weiterhin offen.

## Fragen an den Auftraggeber

Keine blockierenden Fragen. Zwei Punkte zur Kenntnis, falls gewünscht anders:

1. **Kästchen um Vorgaben.** In Zahlenmauer und Zahlenhaus steht jede Zahl in einem Kästchen,
   im Rechenpäckchen nur die gesuchte Zahl. Falls die Vorgaben dort ohne Kästchen stehen sollen,
   ist das eine Einstellung von wenigen Zeilen.
2. **Lösungen im Editor.** Im Editor sind Lösungen in der Lösungsfarbe sichtbar, damit die
   Lehrkraft die Aufgabe prüfen kann; gedruckt werden sie nur auf dem Lösungsblatt.
