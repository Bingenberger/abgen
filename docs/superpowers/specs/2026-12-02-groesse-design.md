# Größe ändern: Ecken proportional, Inhalt wächst mit – Entwurf

Stand: 2026-12-02 · Zweig `groesse` · Ansatz B von der Lehrkraft gewählt

## Absicht

Ziehen an den Ecken soll jedes Feld proportional vergrößern oder verkleinern. Bei Übungen
soll der Inhalt mitwachsen – heute wächst nur der Rahmen, Kästchen und Schrift bleiben.

## Verhalten

- **Ecken:** Alle Felder halten ihr Seitenverhältnis (heute nur Bilder). Umschalt löst es.
- **Seitenanfasser:** ändern wie bisher nur den Rahmen.
- **Inhalt wächst mit (Ecke):**
  - Übungen (`task`, `wordSearch`, `letterCloud`, `solutionText`, `solutionImage`,
    `selfCheck`): neue Einstellung **„Größe“ in %** (`contentScale`, 25–400 %, Vorgabe
    100 %). Der ganze Inhalt wird gleichmäßig vergrößert (im Druck Vektor). Eine Änderung
    der Prozentzahl in den Eigenschaften vergrößert den Rahmen mit (Ecke oben links fest).
  - Tabelle: Zeilenhöhen, Spaltenbreiten, Innenabstand und Schriftgröße × Faktor.
  - Karofeld: Kästchenbreite und -höhe (und eine gesetzte Schriftgröße) × Faktor.
  - Formen, Piktogramme, Bilder, QR, Diagramm: zeichnen schon passend zum Rahmen.
- **Nur Rahmen (Ecke, proportional):** Textfeld, Sprechblase, Lineatur – Schrift und
  Zeilenhöhe bleiben (Entscheidung der Lehrkraft).
- Mehrere Felder an der Ecke: jedes Feld mit demselben Faktor.
- Ein Ziehen ist ein Rückgängig-Schritt.

## Ansätze

- A: echte Werte überall – verworfen, über 40 Übungsarten mit eigenen Innenmaßen.
- **B (gewählt):** Prozent für Übungen, echte mm-Werte für Tabelle und Karofeld.
- C: Prozent für alles – verworfen, mm-Angaben der Tabelle stimmten nicht mehr.

## Festlegungen des Umsetzenden

1. `contentScale` liegt in der gemeinsamen Feldbasis (optional), wirkt aber nur bei den
   Übungstypen oben. Faktor auf 0,01 gerundet, mm auf 0,1.
2. Tabelle ohne eigene Schriftgröße bekommt beim Skalieren eine (Dokument-Vorgabe × Faktor).
3. Schriftgrößen in einzelnen Tabellenzellen (Textauszeichnung) skalieren nicht mit.
4. Der handgezeichnete Stil liegt mit im skalierten Inhalt und passt sich an.
