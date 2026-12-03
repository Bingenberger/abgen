# Lernbausteine aus der Grundschulbuch-Analyse – Entwurf

Stand: 3. Dezember 2026. Auftrag: „Arbeite die Sachen einfach der Reihe nach ab“ –
die fünf nach dem Rechenstrich vorgeschlagenen Bausteine. Rückfragen hat die
Lehrkraft abgewählt; alle Festlegungen unten sind **meine Entscheidung** und
stehen zur Prüfung.

Gemeinsam für alle: nur Papier (kein Antippen), Lösungsblatt zeigt die Lösung in
der Lösungsfarbe, „Neu würfeln“ erzeugt neue Aufgaben, „Größe“ wird beachtet
(Platz = Rahmen ÷ Größe). Neue Aufgabenarten hängen hinten an `TASK_KINDS` an.

## 1. Rechenrahmen (`abacus`)

Zahlen schnell sehen (Kraft der Fünf). Je Stange 10 Kugeln: 5 rot, 5 weiß
(Umriss) – auch schwarz-weiß gedruckt unterscheidbar.

- **Größe:** Zwanzigerrahmen (2 Stangen) oder Hunderterrahmen (10 Stangen).
- **Aufgabe „Ablesen“:** Kugeln sind nach links geschoben, das Kind schreibt die Zahl.
- **Aufgabe „Einzeichnen“:** Die Zahl steht da, alle Kugeln sind Umrisse (links
  bündig, Lücke nach der fünften); das Kind malt von links so viele Kugeln an.
  Lösung: die Kugeln in der Lösungsfarbe ausgemalt.
- Zahlen werden stangenweise gelegt (37 = drei volle Stangen und 7).
- Mehrere Rahmen je Feld, so viele wie passen. Slots `t{i}.value`.

## 2. Entdeckerpäckchen (`discoveryPacket`)

Fünf Aufgaben mit einer Regel: Die erste und die zweite Zahl ändern sich je um
−1, 0, +1 (bis 100 auch ±10), nicht beide um 0. Darunter „Was fällt dir auf?“
mit Schreiblinien.

- **Rechenart:** Plus oder Minus.
- **Musterbruch (wählbar):** Eine der Aufgaben 3–5 passt nicht zur Regel. Im
  Lösungsblatt ist sie eingekreist.
- **Lösung der Schreiblinien:** die Regel in einem Satz (eng gesetzt ab der ersten Linie), etwa „Die erste Zahl wird
  um 1 größer, die zweite um 1 kleiner. Das Ergebnis bleibt gleich.“
- Slots `p{i}.t{k}.a/op/b/result`, `p{i}.break`, `p{i}.rule`.

## 3. Kästchenmuster (`gridPattern`): Spiegeln und Bandornamente

Auf Karo (5 mm). Kästchen werden ausgemalt – ein Geobrett mit Linien gibt es schon.

- **Spiegeln:** zusammenhängende Figur auf einer Seite der Spiegelachse
  (senkrecht oder waagerecht, rot); das Kind malt das Spiegelbild.
- **Bandornament:** ein Muster von 3–4 Kästchen Breite ist zweimal vorgegeben;
  das Kind setzt es bis zum Rand fort.
- **Schwierigkeit:** leicht/mittel/schwer = Anzahl gefüllter Kästchen.
- Slots `size` (Spalten × Zeilen), `axis`, `c{zeile}_{spalte}`.

## 4. Schwungübungen auf der Lineatur

Kein neuer Baustein: die Lineatur bekommt die Eigenschaft **Schwungübung**.

- **Muster:** Girlande, Arkade, Welle, Zacken, Schleife, Treppe (Burg).
- **Vorgabe:** „Nachspuren“ (die ganze Zeile grau gestrichelt, Anfang schwarz)
  oder „Fortsetzen“ (nur der Anfang ist vorgegeben).
- Die Muster liegen im Mittelband, Schleifen reichen ins Oberband.

## 5. Lesemalblatt (`readColor`)

„Lies und male“: kurze Sätze wie „Male den Fisch blau an.“ und darunter
Umrissbilder (die schlichten Lautbilder, die abgen schon hat).

- **Anzahl Sätze** wählbar (1–8); zusätzlich 0–4 Bilder ohne Satz (bleiben weiß).
- Farben: rot, blau, gelb, grün, braun, orange.
- Lösungsblatt: die Bilder in der genannten Farbe ausgemalt.
- Slots `s{k}` (Satz), `p{j}.word`, `p{j}.color`.

## Selbstkontrolle

Entdeckerpäckchen liefern nur die Ergebnisse (nicht Regelsatz und Musterbruch);
Kästchenmuster und Lesemalblatt liefern keine Antworten; Rechenrahmen „Ablesen“ die Zahlen.

## Nicht dabei

Zählen in Mengen („Male zwei Bälle …“), Nachspuren von Wörtern, Spiegeln an
schrägen Achsen, zweifarbige Ornamente – später möglich.
