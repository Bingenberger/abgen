# Bildbearbeitung und Upload vom Smartphone – Design

## Warum

abgen ist nur noch für gedrucktes Material da. Fotos (Tafelanschrieb, Bastelergebnis,
Buchseite) und Piktogramme müssen dafür zugeschnitten, gedreht und oft in sauberes
Schwarzweiß gebracht werden – heute geht das nur über Zahlenfelder („oben 12 %“). Fotos
entstehen meist am Smartphone und müssen bisher erst auf den Rechner.

## Ziele

- Bildeditor-Dialog wie im Grundschulbuch: Zuschneiden (Rahmen ziehen, Frei/Quadrat/4:3/3:4/16:9),
  links/rechts drehen, spiegeln, Verpixeln (Pinsel), Balken, Effekte (Arbeitsblatt, Schwarzweiß,
  Heller, Kontrast u. a.), Rückgängig.
- Öffnen per Doppelklick aufs Bild und per Knopf „Bild bearbeiten …“ in den Eigenschaften.
- Upload vom Smartphone per QR-Code im Reiter „Hochladen“ des Dialogs „Bild einfügen“.

## Nicht-Ziele

- Keine Bearbeitung direkt auf dem Blatt; keine freie Drehung im Editor (die gibt es am Feld).
- Kein Kamera-/Bildschirmfoto-Reiter, keine Platzhalter.

## Ansätze

- **A – Editor-Dialog, Ergebnis als neues Bild (gewählt).** Bewährte Logik aus dem
  Grundschulbuch; das PDF enthält genau das fertige Bild; verpixelte Gesichter sind wirklich
  weg. Kosten: jede Bearbeitung legt eine Datei an.
- B – Bearbeitung am Feld, Original bleibt, Effekte als Darstellungsfilter. Verworfen: Verpixeln
  wäre nicht sicher (Original im PDF), Druckwiedergabe der Effekte unzuverlässiger.

## Entscheidungen

- **Ergebnis:** PNG (Bild mit Transparenz) bzw. JPEG (Foto ohne Transparenz), längste Seite
  höchstens 2000 px, wird über den normalen Upload (`POST /api/assets`) ins Bildlager gelegt.
  Lizenz und Name werden vom Ausgangsbild übernommen (Name + „ (bearbeitet)“), Schlagwort
  `bearbeitet`.
- **Wiederöffnen ohne Verlust:** Das Bildfeld merkt sich optional
  `edit: { sourceAssetId, steps, effects }`. Erneutes Öffnen startet beim Original und spielt
  die Schritte ab. Fehlt das Original im Dokument, startet der Editor beim aktuellen Bild.
  Neues optionales Feld → keine neue Schemaversion.
- **Feldgröße:** Breite und Position oben links bleiben, die Höhe folgt dem neuen
  Seitenverhältnis. `crop` wird auf 0 und `flip` auf „nicht gespiegelt“ gesetzt; ein vorhandener
  Zuschnitt/Spiegel eines älteren Feldes wird beim ersten Öffnen zu den ersten Editor-Schritten.
- **Eigenschaften:** Die Zahlenfelder „Zuschnitt in %“ und die Spiegeln-Schalter fallen weg
  (Spiegeln ist im Editor). Darstellung, Deckkraft, Weiß transparent, Einfärben, Rahmen bleiben.
- **Fehler im Zuschnitt beheben:** Einseitiger Zuschnitt verrutscht heute das Bild, weil um die
  Mitte skaliert wird. Ältere Dokumente zeichnen künftig richtig.
- **Ein Rückgängig-Schritt im Blatt:** Bild tauschen + Größe ändern ist eine Änderung.

### Upload vom Smartphone

- Im Reiter „Hochladen“: QR-Code mit Link `<Herkunft>/handy/<Token>` und Text „Vom Smartphone“.
- Server: `POST /api/phone-uploads` (angemeldet) erzeugt ein Token (zufällig, 15 Minuten gültig,
  an die Person gebunden). `POST /api/phone-uploads/:token` (ohne Anmeldung, nur mit Token)
  nimmt ein Bild an (PNG/JPEG/WebP, ≤ 10 MB, höchstens 20 je Token).
  `GET /api/phone-uploads/:token` (angemeldet, nur Besitzer) listet eingegangene Bilder,
  `GET /api/phone-uploads/:token/:n` liefert eines.
- Eingegangene Bilder liegen nur im Arbeitsspeicher des Servers und verfallen mit dem Token.
  Sie werden **nicht** sofort zu Assets: Der Rechner holt sie ab und legt sie wie gezogene
  Dateien in den Reiter „Hochladen“ – Lizenzangaben bestätigt die Lehrkraft wie gewohnt
  (vorbelegt mit eigenem Foto).
- Handy-Seite `/handy/<Token>`: eigene, schlanke Seite ohne Anmeldung, „Foto aufnehmen oder
  auswählen“ (Datei-Eingabe mit `accept="image/*"`), verkleinert vor dem Senden auf längste
  Seite 2000 px (JPEG), zeigt gesendete Bilder. Abgelaufenes Token → klare Meldung.
- Der Rechner fragt alle 2 Sekunden nach, solange der Reiter offen ist.
- Annahme: ein Serverprozess (wie heute). Bei mehreren Prozessen bräuchte es einen geteilten Speicher.

## Dem Umsetzenden überlassen

- Aufteilung der Editorlogik in Module, Symbole, genaue Texte der Hinweise.
- Ob die Bildverarbeitung aus dem Grundschulbuch übernommen oder nachgebaut wird (gleiches
  Verhalten, TypeScript, mit Tests).
