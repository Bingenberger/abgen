# Ohne digitales Arbeitsblatt – Design

Stand: 30. 11. 2026, im Gespräch abgestimmt (Variante 1).

## Absicht

abgen wird ein Werkzeug für gedrucktes Arbeitsmaterial. Interaktive Arbeitsblätter
übernimmt das Grundschulbuch. Das digitale Arbeitsblatt (Spieler) fällt deshalb weg; das
**Tafelbild bleibt**, um ein Blatt an der Tafel zu besprechen.

## Ziele

- Entfernen: Spieler (`/play/<Code>`, `?spielen=`), Antwortflächen, Hilfen, Prüfen und
  Abgaben, Rückmeldeübersicht, Spielcodes im Teilen-Dialog, Offline-Betrieb, die Server-
  Routen `/api/play…` und die Antwortauswertung (`targets.ts`: `solutionTargets`,
  `evaluateAnswers`), soweit nur der Spieler sie nutzt.
- Aus dem Datenmodell (Schemaversion 3): Feldtypen `audio` („Vorlesen“) und `link` (ihr
  gedruckter Inhalt wird zu Textfeldern),
  `hidden.digital`, `page.digital`, Ausgabe `setup.output: "digital"` (wird `"paper"`).
  Alte Dokumente werden beim Lesen umgewandelt (Migration 2→3).
- Der Service Worker des Spielers wird durch einen ersetzt, der sich abmeldet und seine
  Zwischenspeicher löscht; die App meldet vorhandene Registrierungen ab.
- QR-Code-Feld bleibt, beschrieben als „QR-Code zu einer Adresse“.

## Nicht-Ziele

- Keine Änderung am Tafelbild (`/board/<id>`, Tafel-Verhalten der Felder, `hidden.board`,
  Ausgabe `"board"`), an Lösungsblatt, Lösungsfeldern, Selbstkontrolle, Varianten,
  Teilen-Link (ansehen, PDF), Vorlagen, Schulbibliothek, gemeinsamem Bearbeiten.
- Datenbanktabellen `play_codes` und `submissions` bleiben stehen (keine Löschung von
  Ergebnissen); ihr Schema bleibt in `schema.ts`, nur der Code, der sie benutzt, fällt weg.

## Anti-Ziele

- Kein gedrucktes Blatt darf sich durch die Umwandlung ändern. Link-Felder druckten ihre
  Beschriftung bzw. Adresse, Vorlese-Felder „▶ Vorlesetext“ (außer unsichtbar): Diese
  werden zu Textfeldern mit demselben Inhalt; nur nie Gedrucktes entfällt (Korrektur nach
  der Gesamtprüfung).
- Kein Gerät darf nach dem Update in einer alten, zwischengespeicherten App hängen bleiben.

## Ansätze

1. **Code entfernen, Daten ruhen lassen (gewählt).**
2. Nur ausblenden – verworfen: verschlankt nichts.
3. Wie 1 plus Tabellen löschen – verworfen für jetzt: löscht Ergebnisse von Kindern
   endgültig; nur als eigener, bestätigter Schritt.

## Dem Umsetzer überlassen

- Reihenfolge der Entfernungen, solange jeder Commit-Stand die Tests seines Pakets besteht.
- Ob Helfer in `targets.ts` an anderer Stelle gebraucht werden: dann bleiben sie.
