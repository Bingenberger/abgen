# Karofeld: Zeichen direkt ins Kästchen tippen – Entwurf

Stand: 2026-12-02 · Zweig `karofeld-tippen` · Ansatz A von der Lehrkraft gewählt

## Absicht

Lehrkräfte sollen Zahlen und Rechenzeichen direkt in die Kästchen eines Karofelds tippen
können, statt sie zeilenweise im Eingabefeld der Eigenschaften einzutragen.

## Verhalten

- Ist ein Karofeld ausgewählt, zeigt die Feld-Karte zwei Knöpfe: **Schreiben** (Vorgabe)
  und **Ausmalen**. Die Wahl gilt für die Sitzung (nicht im Dokument).
- **Schreiben:** Klick setzt den Cursor ins Kästchen (sichtbarer Rahmen). Ein getipptes
  Zeichen kommt ins Kästchen, der Cursor springt nach rechts (am Zeilenende in die nächste
  Zeile). Pfeiltasten wandern, Rücktaste löscht das Kästchen links vom Cursor (bzw. das
  aktuelle, wenn es belegt ist) und geht zurück, Entf löscht das aktuelle, Enter springt an
  den Anfang der nächsten Zeile, Esc beendet. Leerzeichen leert das Kästchen und geht weiter.
- Ein Zeichen je Kästchen; mehrere getippte Zeichen (z. B. eingefügt) verteilen sich nach rechts.
- Auf dem Tablet erscheint die Bildschirmtastatur (unsichtbares Eingabefeld mit Fokus).
- **Ausmalen:** Klick schaltet wie bisher leer → ausgemalt → durchgestrichen → leer.
- Ausmalen und Zeichen bleiben im selben Kästchen erhalten.
- Das Eingabefeld „Zeichen …“ in den Eigenschaften zeigt immer den aktuellen Stand.
- Jede Eingabe ist ein Rückgängig-Schritt.

## Ansätze

A (gewählt): Umschalter Schreiben/Ausmalen. B (verworfen): Klick schreibt, Doppelklick
malt – auf dem Tablet fummelig.

## Nicht-Ziele

Mehrere Zeichen je Kästchen, Schriftwahl je Kästchen, Eingabe in Aufgabenfeldern.
