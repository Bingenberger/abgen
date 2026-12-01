# Oberfläche, Runde 2 – Design

## Warum

Nach der ersten Runde (Federmäppchen, Karte am Feld, Pastell-Bunt) fielen der Lehrkraft
Stellen auf, die noch unübersichtlich oder unklar sind: Die Kopfzeile „Name/Datum“ auf dem
Blatt lässt sich nicht erkennbar abschalten, das Seiten-Panel ist eine lange Liste ohne
Miniaturen, das ☰-Menü wiederholt fast alles, „Alle Einstellungen“ ist eine Wand aus Kästen,
Silbenfarben verstecken sich als „Texteffekt“, die Texteffekte sind schwer zu überblicken, und
was „Niveau“ bewirkt, erklärt die Oberfläche nicht.

Die Lehrkraft macht für unterschiedliche Gruppen **je ein eigenes Blatt** – Niveaus werden
deshalb zu „Lerngruppen“: dasselbe Blatt in bis zu drei Ausgaben ★ / ★★ / ★★★.

**Begriffe (Entscheidung des Planers):** In der Oberfläche heißt das neue Konzept
„Lerngruppe“ („Erscheint für: alle / ★ / ★★ / ★★★“). „Fassungen …“ im ☰-Menü bleibt der
bestehende Versionsverlauf (`file.revisions`, RevisionDialog). „Gruppieren“ bleibt das
Zusammenfassen von Feldern (`groupId`). Die Entwürfe sagen an einzelnen Stellen „Fassung“ –
gemeint ist dort die Lerngruppen-Ausgabe.

## Ziele

1. Kopfzeile „Name / Datum“ als sichtbarer Schalter.
2. Seiten-Panel mit Reitern **Seiten · Ebenen · Blatt** und **Seitenminiaturen**.
3. ☰-Menü nur mit Befehlen, die es nirgends sonst gibt.
4. „Alle Einstellungen“ mit Reitern; für Text: kompakter Schriftbereich, Lesehilfen als
   Schalter (Silbenfarben, Silbenbögen, Vokalpunkte), Effekte als Kacheln mit Vorschau.
5. „Gruppen“ statt „Niveau“: Fassungen ★ / ★★ / ★★★, je Feld Mehrfachauswahl, Druck aller
   Fassungen in einer PDF, Sterne einmal in der Kopfzeile statt an jedem Feld.

Die gezeigten und gebilligten Entwürfe liegen unter
`docs/superpowers/specs/2026-12-02-oberflaeche-runde2-entwuerfe/runde2.html`. Verbindlich sind
Aufbau, Reiter, Gruppierung und Texte; Maße sind Skizze.

## Nicht-Ziele

- Kein Dunkelmodus (ausdrücklich nicht gewünscht).
- Keine neuen Texteffekte, keine neuen Feldtypen.
- Federmäppchen, Kopfzeile, Karte am Feld bleiben, wie sie sind.

## Anti-Ziele

- Eine Funktion verschwindet (jeder Befehl bleibt über Tastenkürzel und Rechtsklick-Menü
  erreichbar; jede Eigenschaft bleibt in „Alle Einstellungen“).
- Alte Dokumente mit Niveau verlieren ihre Einstellung oder drucken anders als gewollt.

## Entscheidungen

### 1 · Kopfzeile „Name / Datum“

Schalter im Reiter **Blatt**, wirkt auf alle Seiten: an, sobald irgendeine Seite einen Rahmen
hat. Aus = „ohne Rahmen“ für alle Seiten (`assignFrame(null, 'all')`; die Rahmen bleiben in
`document.frames` erhalten). An = der zuletzt benutzte Rahmen (in dieser Sitzung gemerkt),
sonst der erste Rahmen des Dokuments („Standard“), für alle Seiten (_Entscheidung des
Planers_: unterschiedliche Rahmen je Seite stellt man im Rahmendialog wieder ein; kein neues
Modellfeld). „Seitenrahmen bearbeiten …“ öffnet den bestehenden Rahmendialog.

### 2 · Seiten-Panel

- Reiter **Seiten**: Miniaturen aller Seiten (echte verkleinerte Darstellung des Blatts),
  Antippen wechselt die Seite, Ziehen ordnet um, Kachel „＋ Neue Seite“, je Miniatur ein
  „⋯“-Menü mit Duplizieren, Löschen und „Hinweis zur Seite …“.
- Reiter **Ebenen**: die bisherige Ebenenliste.
- Reiter **Blatt**: Format (A4/A5/A3 als Chips, Hoch/Quer), Ränder als Chips
  schmal/normal/breit/eigene … (eigene öffnet die Seiteneinrichtung), Kopfzeile-Schalter,
  „Seitenrahmen bearbeiten …“, Layoutlinien (aufklappbar), „Aufgaben neu würfeln“,
  Zufallszahl klein.
- Die Niveau-Vorschau wandert als Fassungs-Umschalter in die Ecke unten rechts (siehe 5).
- Anheften bleibt.

### 3 · ☰-Menü

Genau: Speichern, Fassungen …, Als Vorlage speichern …, Druckansicht öffnen, Tafelbild öffnen,
Ausschneiden, Kopieren, Einfügen, Alles auswählen, Tastenkürzel und Hilfe – in vier Gruppen mit
Trennlinien, ohne Gruppenüberschriften. Alle anderen Befehle bleiben im Befehlsregister
(Tastenkürzel, Rechtsklick-Menü, Hilfe-Liste) und an ihrem sichtbaren Platz. Der Test in
`commands/menu.test.ts` wird so umgebaut, dass er weiterhin nachweist: jeder Befehl ist über
☰-Menü, Kopfzeile, Federmäppchen, Seiten-Panel, Karte, Ecken oder Rechtsklick sichtbar erreichbar.

### 4 · Alle Einstellungen

- Reiter je nach Feldtyp; für **Text und Sprechblase**: **Text · Effekte · Lage**.
  Für alle anderen Feldtypen: **Feld · Lage** (Feld = die bisherigen typabhängigen Einstellungen,
  in Abschnitte gegliedert statt umrandeter Kästen). Lage = X, Y, Breite, Höhe, Drehung, Sperren,
  Lerngruppe, Tafelbild.
- Reiter **Text**: Schriftauswahl, Größe, Fett/Kursiv/Unterstrichen, Ausrichtung, Farbe in
  einer kompakten Zeile; darunter **Lesehilfen** als Schalter: Silbenfarben, Silbenbögen,
  Vokalpunkte (sind im Modell weiterhin Effekte, erscheinen aber nicht mehr unter „Effekte“);
  darunter Abstände (Zeilenabstand, Innenabstand, Höhe folgt dem Inhalt), Textfluss,
  Rechtschreibung.
- Reiter **Effekte**: Kacheln mit kleiner Vorschau, gruppiert in „Übung daraus machen“
  (Lückentext, Rückwärts, Schütteln, Wörterschlange, Groß/klein, Sätze mischen) und
  „Verfremden“ (Spiegeln, Radierer, Nur Striche, Zeichen markieren). Antippen fügt den Effekt
  hinzu. Darunter steht die Liste der aktiven Effekte in ihrer Reihenfolge, je Eintrag
  aufklappbar mit den bisherigen Einstellungen, nach oben/unten und entfernen – so bleiben
  Reihenfolge und mehrfache Effekte erhalten (_Entscheidung des Planers_, wegen des
  Anti-Ziels). Aktive Effekte sind auf ihrer Kachel markiert.
- Die Karte am Feld und ihre Knöpfe bleiben unverändert.

### 5 · Lerngruppen

- **Modell:** `differentiation` (ein Wert) wird zu `levels?: ('basic'|'standard'|'advanced')[]`
  am Feld; fehlt/leer = auf allen Fassungen. Neue Schemaversion 4 mit Migration:
  `none` → kein Feld; `basic|standard|advanced` → `[wert]`.
- **Am Feld** („Lage“-Reiter und Karte nicht): „Erscheint auf“ mit „allen Blättern“ und
  Mehrfachauswahl ★ / ★★ / ★★★.
- **Editor:** Umschalter „Ansicht für“ in der Ecke unten rechts: Alle · ★ · ★★ · ★★★
  (ersetzt die Niveau-Vorschau); nur sichtbar, wenn mindestens ein Feld einer Lerngruppe
  zugeordnet ist.
- **Druck:** Im Druckdialog „Lerngruppe“: alle genutzten Lerngruppen in einer PDF
  (Voreinstellung, wenn das Blatt Lerngruppen nutzt) oder eine einzelne. Gedruckt werden nur
  Lerngruppen, denen mindestens ein Feld zugeordnet ist (_Entscheidung des Planers_).
- **Reihenfolge (_Entscheidung des Planers_):** je Lerngruppe nacheinander (★, dann ★★,
  dann ★★★); innerhalb einer Lerngruppe alles wie heute (Arbeitsblatt, dann Lösungsblatt;
  Varianten und „zwei auf A4“ wie bisher) – so lässt sich jeder Stapel direkt austeilen.
- **Kennzeichnung:** Sterne nicht mehr an jedem Feld. Auf einer Lerngruppen-Ausgabe steht das
  Sternzeichen einmal klein oben rechts im Seitenrand, außerhalb des Inhaltsbereichs
  (kein Rahmenbaustein, keine Überdeckung mit „Datum“) (_Entscheidung des Planers_).
  Schalter im Druckdialog „Sterne aufs Blatt“ (an).
- Lösungsblätter folgen derselben Lerngruppe.

## Randbedingungen

- Alle Bedienelemente touchtauglich (≥ 44 px), zugängliche Namen, Esc schließt Menüs.
- Bestehende E2E-Tests werden über `e2e/helpers.ts` angepasst; neue Tests für jede Entscheidung.
- iPad-Leistung: keine weichen Schatten auf großen Flächen, kein `:has()` für Layout.
- Server (Druck) und `packages/render` werden für Gruppen angepasst; Migration in
  `packages/model` mit Tests.

## Dem Umsetzenden überlassen

- Erzeugung der Miniaturen (z. B. verkleinerte `PageView`-Darstellung oder vorhandenes
  `pagePreviewSvg`).
- Vorschau-Texte der Effekt-Kacheln, Symbole, genaue Gliederung der „Feld“-Reiter je Typ.
- Wie „Ränder: schmal/normal/breit“ in Millimeter übersetzt werden (Vorschlag 10/15/20 mm).
