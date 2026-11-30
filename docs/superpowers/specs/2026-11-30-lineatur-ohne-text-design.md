# Lineatur ohne Text – Design

Stand: 30. 11. 2026, im Gespräch abgestimmt.

## Absicht

abgen wird auf gedruckte Arbeitsblätter verschlankt. Die „Lineatur“ ist heute zugleich
Schreibzeile und Textfeld (Inhalt, Schrift, Effekte, Rechtschreibung, Textfluss). Das soll
getrennt werden: **Lineatur ist nur Lineatur, Text ist nur Text.** Text auf einer Lineatur
ist ein normales Textfeld, das auf den Schreiblinien einrastet (bereits umgesetzt,
`packages/render/src/lineatureSnap.ts`).

## Ziele

- `linedText` verliert alle Text-Eigenschaften: `content`, `effects`, `font`, `fontSize`,
  `padding`, `autoHeight`. Das Linienverhältnis `"font"` entfällt.
- Verschiebt man eine Lineatur (Ziehen, Pfeiltasten), wandern die Textfelder mit, die auf
  ihr liegen („Mitfahrer“, wie im Grundschulbuch).
- Vorhandene Dokumente (Datenbank, Revisionen, Vorlagen, `.ablatt`, gemeinsamer
  Bearbeitungsstand) werden automatisch umgewandelt: Lineatur mit Text → Lineatur ohne Text
  plus Textfeld darüber, gleiche Schrift, gleiche Zeilen.
- Umgewandelte Textfelder sitzen nach dem ersten Öffnen im Editor genau auf der
  Grundlinie (im Browser gemessen), ohne Eintrag in „Rückgängig“.

## Nicht-Ziele

- Keine Bindung Text ↔ Lineatur im Modell (Variante A): Ändert man später Klassenstufe oder
  Zeilenhöhe, wandert der Text nicht mit.
- Keine Mitfahrer beim Skalieren oder beim Ändern von X/Y im Eigenschaften-Panel.

## Anti-Ziele

- Ein umgewandeltes Blatt darf beim Drucken nicht anders aussehen als vorher, abgesehen von
  Abweichungen unter 0,5 mm.
- Kein Text darf bei der Umwandlung verloren gehen.

## Ansätze

1. **Schemaversion 2 mit Migration und Lesepfad-Umwandlung (gewählt).** Einmalige,
   nachvollziehbare Umwandlung im Modell; Server und Client heben gelesene Dokumente an.
2. Lineatur behält `content`, die Oberfläche blendet ihn nur aus. Verworfen: Das Modell
   bliebe doppeldeutig, Druck und Spieler zeigten weiter Lineatur-Text.
3. Umwandlung nur im Editor beim Öffnen. Verworfen: Druck, Vorschaubilder, Tafelbild und
   Spieler lesen Dokumente ohne Editor.

## Festlegungen

- Die Lineatur-Geometrie (`GRADE_ROW_HEIGHT`, Bänder, `lineatureGeometry`,
  `lineatureFontSizePt`, Zeilenabstand je Schreibzeile) wandert nach `packages/model`, weil
  die Migration sie braucht; `packages/render` exportiert sie unverändert weiter.
- Die Migration schätzt die erste Grundlinie (Innenabstand + halber Durchschuss + 0,8 ×
  Schriftgröße) und markiert das Textfeld mit `pendingLineatureFit: true`. Der Editor misst
  nach dem Laden der Schrift genau nach und entfernt die Markierung.
- Das neue Textfeld bekommt die ID `<Lineatur-ID>-text`, liegt in der Ebenenfolge direkt
  über der Lineatur, übernimmt Inhalt, Effekte und Schrift, hat `autoHeight: true` und die
  Einzüge der Lineatur (Zeilenhaus berücksichtigt). Textfluss-Verweise auf die Lineatur
  zeigen danach auf das Textfeld.
- Akzeptiert: Zufällige Text-Effekte (z. B. geschüttelte Buchstaben) können wegen der neuen
  Feld-ID anders ausfallen.
