# Handgezeichneter Stil – Design

## Warum

Die Einstellung „Handgezeichneter Stil“ (`setup.handDrawn`, Seite einrichten) existiert seit
Phase 2, wirkt aber nicht auf die Darstellung (`docs/phase-2-abschluss.md`, Punkt 4). Die
Lehrkraft will damit erreichen, dass ein Blatt **freundlicher wirkt** – weniger „amtlich“, eher
wie von Hand skizziert (Vorbild: Excalidraw). Dies ist Vorhaben 3 von 3.

## Ziele

1. Ist der Stil eingeschaltet, erscheinen **Kästchen, Rahmen und Formen** wie von Hand gezogen:
   leicht krumme, etwas überstehende Striche mit Bleistiftcharakter.
2. Gilt überall gleich: Editor, Druckansicht, PDF, Lösungsblatt, Tafelansicht.
3. Im PDF bleiben die Linien **Vektoren** (druckscharf, keine Pixelbilder).
4. Das Wackeln ist **stabil**: dasselbe Blatt sieht bei jedem Laden und Drucken gleich aus und
   „zittert“ nicht beim Bearbeiten anderer Felder.
5. Ist der Stil aus, ist die Darstellung exakt wie heute.

## Nicht-Ziele

- Handschriftliche Schrift oder Änderungen an Texten.
- Schraffur-Füllungen à la Excalidraw; Flächen bleiben gefüllt wie heute.
- Einstellbare Stärke des Wackelns, Stil je Feld. (Später denkbar, nicht jetzt.)
- Dunkelmodus.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es „funktioniert“)

- **Lineatur wird krumm.** Schreiblinien sind Schreibhilfe und bleiben exakt (Entscheidung der
  Lehrkraft: „Lineatur nein“).
- Schrift, Bilder, Ziffern in Kästchen oder der QR-Code werden verzerrt (QR muss lesbar bleiben).
- Die Linien im PDF werden unscharf oder das PDF wird deutlich größer.
- Werte werden unlesbar: Kästchen so krumm, dass Ziffern über den Rand ragen oder Kästchen
  ineinanderlaufen.
- Bearbeiten wird spürbar träge.

## Ansätze

- **A – Krumme Linien über die fertigen Felder legen (gewählt).** Nach dem Aufbau eines Feldes
  werden seine Rahmen und Kästchenlinien ermittelt, ausgeblendet und an derselben Stelle als
  krumme Vektorlinien darübergezeichnet; SVG-Zeichnungen der Felder werden direkt krumm
  gezeichnet. Erfasst alle Feldarten auf einmal, auch künftige; PDF bleibt scharf. Kosten:
  Rechenzeit nach jedem Neuaufbau, Einzelfälle für ungewöhnliche Rahmen.
- B – Jede Feldart zeichnet selbst krumm. Größte Kontrolle, aber rund 25 Feldarten umbauen; viele
  Kästchen werden vom Browser angeordnet und kennen ihre Lage nicht. Verworfen: Aufwand, Risiko.
- C – SVG-Wackelfilter. Schnell, aber Chromium druckt Filter als Pixelbild → unscharf, große
  Dateien. Verworfen: widerspricht Ziel 3.

Gewählt von der Lehrkraft: A, mit rough.js (MIT, lokal, keine Daten nach außen).

## Wie (entschieden)

**Was krumm wird**

- Rahmenlinien von HTML-Elementen innerhalb eines Feldes (CSS-`border`, auch einseitig wie
  `border-bottom`, gestrichelt bleibt gestrichelt), einschließlich runder Rahmen
  (`border-radius: 50%` → krumme Ellipse; kleine Rundungen → krummes Rechteck).
- SVG-Grundformen innerhalb eines Feldes mit Strich: `line`, `rect`, `circle`, `ellipse`,
  `polyline`, `polygon`, `path`. Füllung bleibt (glatt, unter dem krummen Umriss), nur der
  Umriss wird krumm.
- Betroffen damit u. a.: Formen, Sprechblase, Tabellen, Karofeld/Rechenkaro, Zahlenmauer,
  Zahlenhaus, Rechendreieck, Pfeilbild (Kästchen), Rechenrad, Uhr (Zifferblatt), Zahlenstrahl
  (Grundlinie), Geobrett (Rahmen), Diagramm-Achsen,
  Lösungsfelder, Antwortkästchen, Lückentext-Striche, Seitenrahmen (Kopf/Fuß, siehe unten).

**Was glatt bleibt**

- **Abgelesenes bleibt exakt** (Entscheidung der Lehrkraft): Uhrzeiger und Minutenstriche,
  Striche und Markierungen am Zahlenstrahl, Datenlinien und Balken im Diagramm, Gummis am
  Geobrett, Pfeile und Pfeilspitzen, Lösungsstriche. Krumm werden nur Rahmen und Umrisse
  (Zifferblatt-Kreis, Grundlinie des Zahlenstrahls, Diagramm-Achsen, Geobrett-Rahmen).
  Umsetzung über eine zweite Markierung `data-ab-exact` an den betreffenden SVG-Elementen
  (gilt nur für das Element und seine Kinder, ist keine Lineatur).
- Lineatur (`linedText` und Lineatur innerhalb anderer Felder, z. B. Schreiblinien der
  Textaufgabe) – über eine Markierung `data-ab-straight` an der Wurzel ausgenommen, die auch für
  ihre Kinder gilt.
- Texte, Ziffern, Bilder, QR-Code, Piktogramm-Bilder, Formelsatz.
- Alles außerhalb von Feldern, das zum Editor gehört (Auswahlrahmen, Griffe, Hilfslinien,
  Lerngruppen-Zeichen, Platzhalter-Hinweise des Editors).

**Aussehen**

- rough.js mit geringer Rauheit (Excalidraw-ähnlich „Künstler“-Stufe, nicht „Cartoonist“),
  zwei leicht versetzte Striche je Linie, Strichstärke wie das Original.
- Wackeln in Millimetern begrenzt, unabhängig von der Feldgröße, damit kleine Kästchen lesbar
  bleiben; dichte Raster (Karo) bekommen die schwächste Stufe und nur einen Strich.
- Farbe und Strichstärke werden vom Original übernommen (`currentColor`, Linienstärke-Einstellung).

**Stabilität**

- Zufall nur über einen Startwert aus Feld-ID und Position der Linie im Feld. Gleiches Feld,
  gleiche Größe → gleiche Linien.
- Neu berechnet wird nur, wenn sich das Feld selbst ändert (Größe, Inhalt), nicht wenn ein
  anderes Feld bearbeitet oder das Feld nur verschoben wird.

**Doppelte Kanten**

- Aneinanderstoßende Kästchen (Tabellen mit zusammengelegten Rahmen, Zahlenmauer, Raster)
  dürfen nicht zwei krumme Linien nebeneinander bekommen. Kanten, die auf derselben Linie
  liegen und sich überlappen, werden zu einer Linie zusammengefasst, bevor sie krumm gezeichnet
  werden.

**Ort im Code**

- Gemeinsam im Paket `@abgen/render`, damit Editor, Druckansicht und Tafelansicht es ohne
  eigenen Code bekommen. Eingehängt dort, wo ein Feld gezeichnet wird (`FieldContent` bzw. eine
  Hülle darum), aktiv nur bei `setup.handDrawn`.
- Die Druckansicht meldet sich erst „fertig“ (`data-print-ready`), wenn die krummen Linien –
  nach dem Laden der Schriften – gezeichnet sind; sonst druckt der PDF-Dienst glatte oder
  falsch platzierte Linien.

**Kopf- und Fußzeile** (Festlegung des Entwurfs, nicht der Lehrkraft)

- Der Seitenrahmen (`PageFrameView`) wird ebenfalls krumm, auch die Striche für Name und Datum.
  Er ist kein Feld: eigener Einhängepunkt, Startwert aus Rahmen-ID und Seitennummer.

**Während der Bearbeitung** (Festlegung des Entwurfs)

- Solange ein Feld im Editor direkt bearbeitet wird (Tippen im Feld), zeigt es glatte Rahmen;
  nach Ende der Bearbeitung wird neu krumm gezeichnet. Größenänderung per Ziehen: Neuberechnung
  gebündelt (höchstens einmal je Frame), nie versetzte Linien stehen lassen.

**Vorschauen** (Festlegung des Entwurfs)

- Kleine Vorschauen (Katalog, Bibliothek, Übungsvorschau) zeigen den Stil ebenfalls. Wird das
  messbar träge, wird er dort abgeschaltet und das dokumentiert.

**Kosten-Grenze**

- Ein volles A4-Blatt mit dem Stil darf im Editor beim Ziehen eines Feldes nicht merklich
  ruckeln; Messwert im Plan festlegen (z. B. Neuberechnung eines Feldes deutlich unter einem
  Frame).

## Dem Bauenden überlassen

- Wie die Lage der Rahmen ermittelt wird, solange sie unter Zoom des Editors und bei gedrehten
  Feldern stimmt.
- Wie genau Original-Rahmen ausgeblendet werden (z. B. Klasse am Feld plus CSS), solange
  Ausschalten des Stils exakt den heutigen Zustand ergibt und Layout/Größen sich nicht ändern
  (Rahmenbreite bleibt, nur unsichtbar).
- Feinwerte der Rauheit, nach Augenschein auf Ausdrucken.
- Einzelfälle für Rahmen, die sich nicht sinnvoll krumm zeichnen lassen (z. B. Wolke des
  Schüttelworts, unregelmäßige `border-radius`-Formen): dürfen glatt bleiben, wenn
  dokumentiert.

## Prüfung

- Unit-Tests: Kanten-Zusammenfassung, Startwert-Stabilität, Ausnahmen (Lineatur, QR, Bilder).
- E2E: Stil an → krumme Linien im Editor und in der Druckansicht vorhanden, Original-Rahmen
  unsichtbar, keine krumme Linie in der Lineatur; Stil aus → keine krummen Linien; zweimaliges
  Laden ergibt dieselben Linien; Ziehen eines anderen Feldes ändert die Linien nicht.
- PDF: Ein Blatt mit Stil erzeugen und prüfen, dass es Vektoren enthält (keine eingebetteten
  Pixelbilder für die Linien) und höchstens doppelt so groß ist wie dasselbe Blatt ohne Stil
  (Festlegung des Entwurfs).
- Sichtprüfung durch die Lehrkraft an einem Ausdruck vor dem Zusammenführen.
