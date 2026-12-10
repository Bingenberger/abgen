# Änderungen

Alle wesentlichen Änderungen an diesem Projekt. Die Phasen beziehen sich auf
`docs/ARBEITSAUFTRAG.md`.

## [Unveröffentlicht]

## [0.3.4] – 2026-12-10

### Neu

- **HTML-Fassung zum Herunterladen:** Jede neue Version hängt `abgen.html` an ihr GitHub-Release.
  Der feste Link `…/releases/latest/download/abgen.html` führt so immer zur neuesten HTML-Datei.
- **Homepage, Erklärvideos und Reels:** Bau-Skripte für abgen.foerster.rocks (Startseite, Videos,
  Handbuch online und als PDF, Materialien) sowie für die Erklärvideos und Reels.

## [0.3.3] – 2026-12-09

### Behoben

- **Kein Einfrieren beim Öffnen eines Blatts:** Die Rechtschreibprüfung baut ihr Wörterbuch jetzt
  im Hintergrund (Web Worker) auf. Bisher stand die Seite dabei mehrere Sekunden still – auf
  Tablets am längsten. Der Editor erscheint sofort; die Markierungen und Vorschläge folgen, sobald
  das Wörterbuch bereit ist. Das gilt auch für die HTML-Fassung.

## [0.3.2] – 2026-12-09

### Behoben

- **Tablet: Scrollen mit dem Finger.** Ein Finger scrollt jetzt durch die Seiten, auf freiem
  Papier und über Feldern, die nicht ausgewählt sind; nach einem schnellen Wisch gleitet die
  Ansicht nach. Bisher zog ein Finger immer ein Auswahlrechteck. Antippen wählt ein Feld aus,
  ein ausgewähltes Feld verschiebt der Finger wie bisher. Das Auswahlrechteck gibt es mit dem
  Finger nach kurzem Halten. Zwei Finger zoomen und verschieben die Ansicht; die Stelle zwischen
  den Fingern bleibt dabei unter den Fingern. Maus und Stift bedienen sich unverändert.

## [0.3.1] – 2026-12-07

### Behoben

- Versionsnummern in Images und `/api/health` korrigiert (inhaltlich wie 0.3.0).

## [0.3.0] – 2026-12-07

### Neu

- **Ordner:** In „Meine Arbeitsblätter“ legt jede Lehrkraft eigene Ordner an (bis zu drei Ebenen,
  auch in der HTML-Fassung, die Sicherung nimmt sie mit). Blätter wandern über „Verschieben …“
  oder durch Ziehen in einen Ordner; neue Blätter landen im offenen Ordner, die Suche findet
  Blätter in allen Ordnern. Ordner lassen sich nur leer löschen.
- **Schulbibliothek mit Ordnern:** Die Betreuung pflegt die Ordner der Schulbibliothek, beim
  Freigeben wählt die Lehrkraft den Ordner. Bisher Freigegebenes liegt unter „Noch nicht
  einsortiert“. Die Betreuung kann Blätter umsortieren und aus der Bibliothek nehmen, ohne sie
  zu verändern. Die Listen zeigen in Ordnern alle Blätter statt höchstens 100.

## [0.2.0] – 2026-12-07

### Neu

- **Arbeitsblatt per Link öffnen:** `?oeffnen=<Adresse einer .ablatt-Datei>` lädt die Datei nach
  einer Rückfrage und öffnet sie im Editor – auch in der HTML-Fassung. Geprüft wird wie beim
  Einlesen von Hand. Der Server der Datei muss den Abruf von anderen Seiten erlauben
  (`Access-Control-Allow-Origin`); GitHub Pages tut das.
- **Schulgalerie in der HTML-Fassung:** „Bild einfügen“ hat auch dort den Reiter Schulgalerie
  (bilder.gsndk.de, CC0). Der Browser fragt die Galerie direkt; sie erlaubt das seit ihrer
  CORS-Freigabe. Der Datenschutzhinweis nennt die Galerie und erscheint deshalb einmal neu.

### Behoben

- **Silbenbögen:** Wörter werden am Zeilenende nicht mehr zwischen zwei Silben ohne Trennstrich
  umbrochen, und ein Satzzeichen rutscht nicht mehr allein in die nächste Zeile.

### Selbsteinschätzung und Aufgabennummern

- **Selbsteinschätzung im Seitenrahmen:** gezeichnete Gesichter statt Schriftzeichen; Gesichter,
  Sterne und Ampel mit 2 bis 5 Stufen, im Rahmen-Dialog wählbar. Ältere Blätter behalten ihre
  Anzahl.
- **Zeilen abwechselnd hinterlegen:** je Kopf- und Fußzeile schaltbar – jede zweite Zeile
  hellgrau, etwa für „So gut kann ich das“.
- **Aufgabennummern** haben eine eigene Schriftfarbe, z. B. Weiß auf einer dunklen Marke.

### Schrift Avela Buch

- **Avela Buch** von Christian Urff (auf Basis von Andika, SIL Open Font License 1.1) als
  Leselernschrift mit Normal, Fett, Kursiv und Fett kursiv – im Editor, im Druck und in der
  HTML-Fassung. Keine Namensnennung nötig.

### Anleitung für KI-Assistenten

- **`docs/ki-anleitung.md`**: Anleitung, mit der eine generative KI fertige `.ablatt`-Dateien
  baut – mit Regeln „eingebaute Funktion statt Nachbau“ (Silbenfarben, Lückentext, Übungen,
  Lineatur mit Text darauf, Lösungen, Lerngruppen, Rätsel, Piktogramme), drei geprüften
  Beispielen und einem aus dem Code erzeugten Nachschlageteil samt JSON-Schema. In der Hilfe
  beider Fassungen zum Herunterladen.
- **Übungen nur mit Vorgaben** werden beim Einlesen erzeugt (Server, HTML-Fassung, Sicherung).
  Unbrauchbare Vorgaben führen zu einer klaren Meldung statt zu einem Abbruch.
- **Abgelehnte Dateien:** Die Übersicht zeigt die ersten zehn Probleme mit Feldpfad.

### HTML-Fassung

- **abgen als eine HTML-Datei** (`pnpm build:html`, rund 10 MB): läuft ohne Server und ohne
  Anmeldung im Browser, auch per Doppelklick als Datei. Veröffentlicht über GitHub Pages
  unter <https://bingenberger.github.io/abgen/>.
- Blätter, Vorlagen, Bilder und das eigene Wörterbuch liegen im Browser (IndexedDB).
  **Alle Blätter sichern / Sicherung einlesen** in der Übersicht, mit Erinnerung nach 14 Tagen.
- **Drucken über den Druckdialog des Browsers** mit Lösungsblatt, Varianten, Lerngruppen und
  zwei A5-Seiten auf A4; Hinweis auf die richtigen Druckeinstellungen beim ersten Mal.
- **Bildersuche direkt** bei ARASAAC und BildWort, mit Datenschutzhinweis vor der ersten Suche.
- Wortlisten, Texte, Schriften und Wörterbücher sind in die Datei eingebettet.
- Funktionen, die einen Server brauchen (Link, gemeinsames Bearbeiten, Schulbibliothek,
  Schulgalerie, Handy, Fassungen, Konten), sind dort ausgeblendet; die Hilfe erklärt unter
  „Über diese Fassung“ den Unterschied.
- Tafelbild-Adressen heißen jetzt `?tafel=<id>` (funktioniert auch unter `file://`);
  `/board/<id>` bleibt gültig.

### Lineatur, Silbenfarben, Export

- **Text wandert mit der Lineatur:** Eingerasteter Text (Schrift und Zeilenabstand der
  Lineatur) fährt beim Verschieben der Lineatur mit – auch wenn er unten übersteht, breiter ist
  oder in der Ebenenfolge darunter liegt.
- **Silbenfarben** wahlweise mit 2, 3 oder 4 Farben; bei zweien wechseln Rot und Blau ab.
- **Als Datei herunterladen (.ablatt)** steht jetzt auch im ☰ Menü. Vor dem Export wird
  gespeichert: Vorher fehlten in der Datei Änderungen der letzten Sekunden (etwa eine gerade
  angelegte Seite).

### Textbibliothek

- **Texte** (Üben → Fertiges, ersetzt die Bibliothek): 180 neu geschriebene Texte für Klasse 1–4
  in 15 Themen (Familie bis Medien & Technik), sieben Textsorten (Erzählung, Sachtext,
  Brief/Nachricht, Tagebuch, Anleitung, Gedicht, Rätsel) und zwölf Grammatik-Schwerpunkten
  (Nomen, Verben, Adjektive, Pronomen, Präsens, Präteritum, Perfekt, Futur, wörtliche Rede,
  Satzarten, zusammengesetzte Nomen, Satzglieder).
- **Filter** nach Thema, Klasse, Länge, Textsorte, Schwerpunkt und enthaltenem Wort.
- **Fassungen:** die meisten Texte kurz, mittel und lang (dieselbe Geschichte, mehr oder weniger
  ausführlich); in der Vorschau umschaltbar, mit Wortzahl.
- **Als Lesetext** (Textfeld, Titel fett) oder **als Abschreibtext** (Text und darunter
  Schreiblinien in der Lineatur der Klasse, so viele Zeilen wie nötig und wie auf die Seite
  passen). Rätsellösungen werden nicht mit eingefügt.
- **Entfallen:** die Bilder der Bibliothek (die Bildsuche ist umfassender); bereits eingefügte
  Bilder bleiben im Dokument.

### Wortlisten-Werkstatt

- **Wortlisten** (Üben → Fertiges, ersetzt das Wörterbuch der Bibliothek): Grundwortschatz von
  Nordrhein-Westfalen, Baden-Württemberg, Bayern, Berlin, Hessen, Rheinland-Pfalz und
  Schleswig-Holstein mit Quellenangabe, dazu die allgemeine abgen-Liste und eigene Listen.
- **Filter:** enthält alle von / eines von / keines von (auch „ie“, „sch“), nur aus diesen
  Buchstaben, Anfang, Ende, Silben- und Buchstabenzahl, Nomen, Kennzeichen der Liste
  (Klassenstufe, Merkwort, Rechtschreibphänomen, Wortart).
- **Auswahl:** Wörter ankreuzen, als eigene Liste speichern; neue Listen anlegen und löschen.
- **Bilder holen:** je Wort der erste Treffer aus BildWort oder ARASAAC, austauschbar über
  „Anderes Bild“, einzeln oder alle als Raster aufs Blatt.
- **Übung erstellen** aus der Auswahl: Wortsuche (Gitter wächst mit dem längsten Wort),
  Schüttelwörter, Kreuzworträtsel, Silbenrätsel, Lückenwörter, ABC-Ordnen, Schreib das Wort zum
  Bild, Wort und Bild verbinden.
- **Neue Aufgabenarten** (Üben → Sprache & Rätsel): **Lückenwörter** (Vokale, bestimmte
  Buchstaben wie „ie“ oder ein zufälliger Buchstabe), **ABC-Ordnen** (Wörter gemischt,
  Lösungsblatt alphabetisch), **Wort zum Bild** (Schreiblinie oder Kästchen je Buchstabe),
  **Wort und Bild** (verbinden; das Lösungsblatt zieht die Linien).

### Silbenteppich, Satzpuzzle, Rechenstrich-Nachbesserung

- **Silbenteppich** (Üben → Sprache & Rätsel): offene Silben im Kästchenraster aus eigenen
  Konsonanten („M L Sch“) und a e i o u (wahlweise auch au ei eu), geordnet je Konsonant oder
  gemischt zum flüssigen Lesen, groß oder klein; jede zweite Zeile hell hinterlegt.
- **Satzpuzzle** (Üben → Sprache & Rätsel): Wörter eines Satzes gemischt als Kärtchen, das
  Satzzeichen eigens, darunter eine Schreiblinie; das Lösungsblatt schreibt den Satz darauf.
  Eigene Sätze (einer je Zeile) oder Beispielsätze für Klasse 1/2.
- **Rechenstrich:** Zehnerstopp bis 1000 ohne holprige Teile (612 − 478 → −400, −70, −2, −6)
  und immer mit echtem Stopp; „Zahlenraum von“ gilt für erste Zahl und Ergebnis; in schmalen
  Feldern nur Wege, deren Stationen nebeneinander passen (unter 76 mm Breite eine Meldung);
  jede Zahl trägt ihren Slot.

### Lernbausteine

- **Rechenrahmen** (Üben → Zahlen & Mengen): Zwanziger- oder Hunderterrahmen, je Stange fünf rote
  und fünf weiße Kugeln. „Zahl ablesen“ zeigt geschobene Kugeln, „Kugeln einzeichnen“ gibt die
  Zahl vor; das Lösungsblatt malt die Kugeln aus. So viele Rahmen, wie ins Feld passen.
- **Entdeckerpäckchen** (Üben → Rechenmuster): fünf Plus- oder Minusaufgaben mit einer Regel,
  darunter „Was fällt dir auf?“ mit 0–3 Schreiblinien. Auf Wunsch passt eine Aufgabe nicht ins
  Muster; das Lösungsblatt kreist sie ein und schreibt die Regel als Satz auf die Linien.
- **Kästchenmuster** (Üben → Größen & Geometrie): auf Karo zu 5 mm eine Figur an einer
  senkrechten oder waagerechten Spiegelachse ergänzen oder ein Bandornament fortsetzen,
  leicht/mittel/schwer. Das Karo bleibt auch im handgezeichneten Stil gerade.
- **Schwungübungen auf der Lineatur:** Girlande, Arkade, Welle, Zacken, Schleife oder Burg je
  Zeile. Der Anfang ist schwarz vorgegeben, der Rest grau gestrichelt zum Nachspuren – oder
  leer zum Fortsetzen.
- **Lesemalblatt** (Üben → Sprache & Rätsel): „Male den Fisch blau an.“ – 1–8 Sätze und bis zu
  vier Bilder ohne Satz; im Lösungsblatt sind die Bilder ausgemalt.
- **Selbstkontrolle:** Entdeckerpäckchen liefern nur die Ergebnisse; Kästchenmuster und
  Lesemalblatt liefern keine Antworten.

### Rechenstrich

- **Neue Aufgabe „Rechenstrich“** (Üben → Zahlen & Mengen): mehrere Rechenstriche
  untereinander, Anzahl nach Feldhöhe. Plus und Minus bis 20, 100 oder 1000.
- **Vier Rechenwege:** schrittweise, Zehnerstopp (auch am Hunderter), Hilfsaufgabe (runden
  und ausgleichen, Ausgleichsbogen unter dem Strich) und Ergänzen (nur Minus).
- **Bögen vorgegeben oder leerer Strich:** vorgegeben stehen Startzahl, Bögen mit Pfeil und
  Sprünge da; beim leeren Strich zeichnen die Kinder selbst. Das Lösungsblatt zeigt immer
  den ganzen Weg, beim leeren Strich mit „Auch andere Wege sind richtig.“
- Jeder Weg hat mindestens zwei Sprünge; Wege, die zur Aufgabenform nicht passen, werden
  nicht angeboten. Die Selbstkontrolle nennt nur die Ergebnisse.

### Feinschliff

- **Handgezeichneter Stil in der Kopfzeile:** Ein Knopf mit Kritzel-Schlaufe neben dem Würfel
  schaltet den Stil für das ganze Blatt ein und aus. Die Einstellung in der Seiteneinrichtung
  bleibt und zeigt denselben Stand.
- **Piktogramme neu gezeichnet:** „Sitzkreis“ zeigt drei Kinder hinter einem Kreis auf dem
  Boden, „Einkreisen“ einen Stift, der eine Schlaufe um ein Wort zieht.
- **Lineaturhöhe auch kleiner:** Erlaubt sind jetzt 50–300 % (bisher erst ab 100 %, kleinere
  Eingaben wurden stillschweigend verworfen).
- **Zahlenfelder:** Beim Tippen zählen nur Werte im erlaubten Bereich; ein Wert außerhalb wird
  beim Verlassen oder mit Enter auf die Grenze gesetzt, und das Feld zeigt den echten Wert.

### Größe ändern

- **Ecken proportional:** An den Ecken behält jedes Feld sein Seitenverhältnis (Umschalt löst
  es). Die Anfasser in der Mitte der Kanten ändern wie bisher nur den Rahmen.
- **Übungen wachsen mit:** Zieht man eine Übung an der Ecke größer, werden Kästchen, Abstände
  und Schrift gleichmäßig größer. Unter „Lage“ steht die **Größe in %** (25–400 %) und lässt
  sich auch dort einstellen.
- **Tabelle und Karofeld** wachsen an der Ecke mit: Spalten, Zeilen, Schrift bzw. Kästchen.
- Textfeld, Sprechblase und Lineatur bekommen an der Ecke nur mehr Platz; Schrift und
  Zeilenhöhe bleiben.

### Karofeld

- **Direkt ins Kästchen tippen:** Kästchen anklicken und Zahlen oder Rechenzeichen tippen –
  ein Zeichen je Kästchen, der Cursor springt weiter. Pfeiltasten, Rücktaste, Entf, Enter
  und Esc wie erwartet; auf dem Tablet erscheint die Bildschirmtastatur.
- **Schreiben / Ausmalen** in der Feld-Karte: Im Modus „Ausmalen“ schaltet ein Klick wie
  bisher leer → ausgemalt → durchgestrichen. Ausgemaltes und Zeichen bleiben zusammen erhalten.
- Das Eingabefeld „Zeichen“ in den Eigenschaften zeigt immer den aktuellen Stand.

### Lineatur

- **Klassenstufen wie in der Schule:** Klasse 1 und 2 mit Ober-, Mittel-, Grund- und
  Unterlinie, Klasse 3 als geschlossener 5-mm-Kasten mit kräftiger Grundlinie (neue Zeile
  alle 17 mm, nach der Vorlage der Klaus-Groth-Schule), Klasse 4 nur Grundlinien im Abstand
  10 mm.
- **Seitlich geschlossen:** Jede Zeile hat links und rechts einen senkrechten Strich.
- **Zeilenabstand** einstellbar (mm); neue Lineaturen bekommen den Abstand ihrer Stufe.
- **Hintergrund:** Auf Wunsch liegt ein farbiges Rechteck hinter dem Block, die Zeilen sind
  weiß und rücken 3 mm ein.
- Ältere Blätter der Klassen 1 und 2 bleiben ohne Abstand; Klasse 3 und 4 zeigen die neue Form.

### Piktogramme

- **39 Piktogramme** für Arbeitsaufträge in vier Gruppen: Arbeitsformen (Einzelarbeit,
  Sitzkreis, Vortragen, leise arbeiten …), Tätigkeiten (ankreuzen, unterstreichen, einkreisen,
  verbinden, rechnen …), Material (Lineal, Radiergummi, Buntstifte, Rechenrahmen, Würfel,
  Plättchen …) und Organisation (Zeit, Tipp, Zusatzaufgabe, Hausaufgabe). Gezeichnet im Stil
  von Tabler Icons; die bisherigen zwölf Symbole sehen jetzt ebenso aus, gespeicherte Blätter
  bleiben gültig.
- **Auswahl als Bildraster** nach Gruppen statt Textliste.
- **Farbige Kachel:** Unter „Hintergrund“ eine Farbe wählen, und das Symbol steht auf einer
  Kachel mit runden Ecken. Neu ist auch die Wahl der **Symbolfarbe** (z. B. Weiß auf Blau).
- Im handgezeichneten Stil bleiben Piktogramme exakt.

### Handgezeichnet

- **Handgezeichneter Stil** (Seiteneinrichtung) wirkt jetzt: Kästchen, Rahmen und Formen –
  Zahlenmauer, Tabelle, Karo, Zifferblatt, Kopf- und Fußzeile – erscheinen wie von Hand
  gezogen, im Editor, in der Druckansicht, im PDF und in den Vorschaubildchen. Lineatur,
  Schreiblinien, Schrift, Bilder, QR-Code und alles, was abgelesen wird (Uhrzeiger,
  Minutenstriche, Zahlenstrahl-Striche, Diagrammdaten, Geobrett-Gummi, Lösungsstriche),
  bleiben exakt. Die Linien bleiben im PDF Vektoren und sehen bei jedem Öffnen gleich aus.

### Bausteine

- **Textaufgabe** unter Üben → Rechnen: Text, Frage, Rechnung und Antwortsatz, auf Wunsch mit
  Platz für eine Zeichnung und Rechenkaro. Rund 45 mitgelieferte Vorlagen zu Sachaufgaben,
  Rätseln, Zeit und Geld (ein- und zweischrittig); „Zufällig passend“ wählt nach Themen,
  Rechenarten, Schritten und Zahlenraum. Mit „Text bearbeiten“ wird jede Vorlage zum eigenen
  Text: Zahlen als Platzhalter `{a}` … `{f}`, die Rechnung z. B. `{a} - {b}`, im Antwortsatz
  `{=}` für das Ergebnis; Formate Zahl, Euro, Uhrzeit und Dauer. Je Bereich einstellbar, ob er
  vorgegeben, als Schreiblinie oder (Antwort) als Satzanfang erscheint. Die Selbstkontrolle
  bekommt das Endergebnis samt Einheit.
- **Bild als Lösung** unter Üben → Lösen & Prüfen: richtiges Bild und beliebig viele falsche
  Bilder zum Ankreuzen; ohne falsche Bilder ein leerer Rahmen zum Zeichnen. Auf dem
  Lösungsblatt ist das richtige Bild angekreuzt.
- **Pfeilbild beidseitig** zeigt jetzt unter jedem Pfeil den Rückwärtspfeil mit der
  Umkehraufgabe (das Häkchen wirkte bisher nicht).

### Üben

- **Alle Übungen direkt im Federmäppchen:** unter „Üben“ nach Themen als Reiter (Rechnen,
  Rechenmuster, Zahlen & Mengen, Größen & Geometrie, Sprache & Rätsel, Lösen & Prüfen,
  Fertiges), jede Übung als Kachel mit kleiner Vorschau. Die Sammelkachel „Aufgabe“ entfällt;
  „Aufgabenart ändern“ bleibt in den Einstellungen.
- **Stil der Übungen** unter Seiten → Blatt: Klassisch, Freundlich (abgerundet, warme Linien,
  vorgegebene Werte auf zartem Grund) oder Bunt (zusätzlich Pastellflächen, kräftigere
  Linien). Neue Blätter starten mit „Freundlich“, ältere bleiben „Klassisch“.
- **Fehler behoben:** Übungen werden in ihrer echten Größe eingefügt und ragen nicht mehr
  über das Blatt; Mehrsystemblöcke mit gegliederten Hunderterplatten und Zehnerstangen;
  Nummern bei Halbschriftlich und Silbenrätsel nicht mehr abgeschnitten; mehr Abstand bei
  Richtig/Falsch, Ankreuzen und Rechengeld; Zehner-, Zwanziger-, Hunderterfeld und Uhr füllen
  ihr Feld; Kreuzworträtsel mit Hinweisliste „Waagerecht / Senkrecht“ und Hinweis je Wort
  (ohne Hinweis eine Schreiblinie); Schüttelwort neu als Wolke mit größeren Buchstaben;
  leere Selbstkontrolle und Textlösung sagen im Editor, was noch fehlt.

### BildWort als SVG

- BildWort-Symbole kommen als SVG ins Bildlager: durchsichtig und in jeder Größe scharf
  (sonst die durchsichtige PNG). Auch die Vorschau in der Suche zeigt sie ohne weißen Hintergrund.
- Bilder an den Ecken behalten beim Skalieren ihr Seitenverhältnis (Umschalt löst es).

### Oberfläche, Runde 2

- **Lerngruppen statt Niveau:** Felder erscheinen für alle oder nur für ★ / ★★ / ★★★ (auch
  mehrere). Beim Drucken bekommt jede genutzte Lerngruppe ein eigenes Blatt (Voreinstellung),
  das Sternzeichen steht klein oben rechts im Rand statt an jedem Feld. Unten rechts lässt
  sich die Ansicht auf eine Lerngruppe umschalten. Ältere Blätter werden übernommen
  (Schemaversion 4).
- **Seiten:** Reiter Seiten (Miniaturen mit Duplizieren, Verschieben, Hinweis, Löschen),
  Ebenen und Blatt (Format, Hoch/Quer, Ränder schmal/normal/breit, Kopfzeile „Name / Datum“
  an/aus, Seitenrahmen, Layoutlinien, Aufgaben neu würfeln).
- **☰ Menü** mit zehn Einträgen; alles andere steht an seinem festen Platz (Kopfzeile,
  Federmäppchen, Karte, Seiten, Ecken) und weiter im Rechtsklick-Menü und bei den
  Tastenkürzeln. Der Zoomwert unten rechts stellt per Antippen 100 % ein.
- **Alle Einstellungen** mit Reitern: Text · Effekte · Lage (andere Felder: Feld · Lage).
  Schrift, Größe, Fett/Kursiv/Unterstrichen, Ausrichtung und Farbe kompakt für das ganze
  Feld; Silbenfarben, Silbenbögen und Vokalpunkte als Schalter „Lesehilfen“; Effekte als
  Kacheln mit Vorschau, darunter die aktiven Effekte in ihrer Reihenfolge.
- Behoben: Schrift und Schriftgröße fehlten bei neuen Textfeldern in den Einstellungen.

### Neue Oberfläche

- Frische Farbwelt „Pastell-Bunt“ mit runder Schrift (Nunito, mitgeliefert) für alle Seiten.
- Editor neu aufgebaut: eine Kopfzeile (Logo, Titel, Speicherstand, Rückgängig, Prüfen,
  Gemeinsam bearbeiten, Teilen, Drucken, ☰ Menü) statt App-Kopf, Titelzeile und Menüleiste.
- „Federmäppchen“ unten mit fünf farbigen Themen (Schreiben, Üben, Gestalten, Bilder,
  Seiten) ersetzt die lange Feldliste; Suche über alle Themen; Felder lassen sich weiter
  aufs Blatt ziehen. Neu: „Zuletzt benutzt“ bei Bildern, „Vorlage einfügen“ (als neue
  Seiten hinter der aktuellen).
- Karte am gewählten Feld mit dem Wichtigsten (Neu würfeln, Bild bearbeiten, Duplizieren,
  Ebene, Sperren, Löschen; bei mehreren Feldern Ausrichten und Verteilen; beim Schreiben die
  Textleiste). „Alle Einstellungen …“ öffnet die Seitenleiste mit allen Eigenschaften; sie
  bleibt offen, bis man sie schließt.
- Thema „Seiten“ zum Anheften: Seitenliste, Ebenen, Format, Rahmen, Hinweis, Layoutlinien,
  Niveau-Vorschau. Unten rechts „Seite 1 / 2“ zum Blättern und Zoom, unten links Einrasten,
  Raster und Layoutlinien.
- „Prüfen“ in der Kopfzeile findet unbekannte Wörter im ganzen Blatt und springt zum Feld.
- Übersicht ohne großes Banner. Kein Befehl ist verschwunden: alles steht im ☰ Menü,
  im Rechtsklick-Menü und bei den Tastenkürzeln.
- Behoben: Nach Rückgängig konnte die Seitenanzeige auf eine nicht mehr vorhandene Seite
  zeigen; Zahlenfelder übernahmen beim schnellen Tippen kurz den alten Wert;
  „Dieses Blatt ist leer.“ lag über dem Rahmenkopf.

### Bildeditor und Fotos vom Smartphone

- Doppelklick auf ein Bild (oder „Bild bearbeiten …“ in den Eigenschaften) öffnet den
  Bildeditor: Zuschneiden mit Rahmen (Frei, Quadrat, 4:3, 3:4, 16:9), links/rechts drehen,
  spiegeln, Verpixeln mit dem Pinsel, Balken, Effekte (Arbeitsblatt, Schwarzweiß, Heller,
  Kontrast u. a.) und Rückgängig. Das Ergebnis wird als neues Bild mit der Lizenz des
  Ausgangsbildes gespeichert; das Feld merkt sich Original und Schritte, erneutes Bearbeiten
  beginnt verlustfrei beim Original. Verpixelte Stellen sind im PDF wirklich unkenntlich.
- Die Zahlenfelder „Zuschnitt in %“ und die Spiegeln-Schalter entfallen.
- Einseitig zugeschnittene Bilder älterer Blätter verrutschen nicht mehr.
- Im Reiter „Hochladen“ steht ein QR-Code: Fotos vom Smartphone erscheinen nach wenigen
  Sekunden im Dialog, die Lizenz wird wie gewohnt bestätigt. Der Link gilt 15 Minuten.

### Bilder aus ARASAAC, BildWort und der Schulgalerie

- „Bild einfügen“ hat die Reiter Hochladen, ARASAAC, BildWort (symbole.urff.app) und
  Schulgalerie (bilder.gsndk.de). Ein Klick auf ein Suchergebnis übernimmt das Bild ins
  eigene Bildlager; Lizenz und Bildnachweis setzt der Server aus der Quelle (ARASAAC
  CC BY-NC-SA 4.0, BildWort CC BY 4.0, Schulgalerie CC0) – sie erscheinen im PDF.
- Suche, Vorschauen und Übernahme laufen über den Server; der Browser spricht keine
  fremden Dienste an. Nur feste Bildadressen der jeweiligen Sammlung werden geladen
  (Zeit- und Größengrenze, keine Umleitungen). Bei BildWort wird die Fassung des Symbols
  gemerkt; Suchen aus abgen landen nicht in deren Redaktionsliste.
- Neue Einstellungen `GALLERY_ORIGIN` und `GALLERY_TOKEN_FILE`.

### Zwei A5-Seiten auf ein A4-Blatt

- Bei A5-Blättern bietet der Druckdialog „Auf A4-Bögen“: einzeln, „zwei auf A4 – jede
  Seite doppelt“ (zum Halbieren) oder „zwei auf A4 – fortlaufend“. Die Seiten bleiben in
  Originalgröße: hoch nebeneinander auf A4 quer, quer übereinander auf A4 hoch. Kleine
  Schnittmarken in der Mitte der Außenkanten zeigen, wo halbiert wird.
- Gilt für PDF und Vorschau (`zweiAufA4=doppelt|fortlaufend`), auch mit Lösungsblatt und
  Varianten; die Beschnittzugabe ist dabei abgeschaltet. Der Server lehnt die Option für
  Blätter ab, die nicht A5 sind.
- Ist der PDF-Dienst belegt (eine Lehrkraft druckt gerade), wartet der PDF-Abruf kurz
  und versucht es erneut, statt sofort einen Fehler zu zeigen.
- Ein neues Textfeld übernimmt den Fokus nur noch, wenn nicht schon in ein anderes
  Eingabefeld geschrieben wird – schnell eingetippte Werte (etwa für „X“) landen nicht
  mehr im Text.

### Ohne digitales Arbeitsblatt (Schemaversion 3)

- abgen erstellt nur noch Material zum Drucken; interaktive Blätter übernimmt das
  Grundschulbuch. Entfallen sind der Spieler (`/play/<Code>`), Antwortflächen, Hilfen,
  Abgaben, Rückmeldeübersicht, Spielcodes, der Offline-Betrieb und die Feldtypen
  „Vorlesen“ und „Link“. Alte Spieladressen zeigen einen Hinweis.
- Das Tafelbild bleibt und ist jetzt über „Datei › Tafelbild öffnen“ und den
  Teilen-Dialog erreichbar. Das QR-Code-Feld verweist auf eine beliebige Adresse.
- Gespeicherte Blätter werden beim Lesen umgewandelt (Migration 2→3). Die Datenbank-
  tabellen der Spielcodes und Abgaben bleiben unangetastet stehen.
- Der frühere Service Worker meldet sich auf bereits genutzten Geräten ab und löscht
  seine Zwischenspeicher.

### Bilder hineinziehen und einfügen

- Bilddateien (PNG, JPG, SVG, WebP) lassen sich auf das Blatt ziehen oder mit Strg+V
  einfügen. Der Dialog „Bild einfügen“ öffnet sich mit Vorschau und Dateinamen; nach dem
  Bestätigen der Lizenz liegt das Bild mittig an der Ablegestelle (bei Strg+V in der
  sichtbaren Mitte). Mehrere Bilder bekommen dieselbe Lizenz und liegen versetzt.
- Der zuletzt angegebene Urheber wird beim nächsten Bild vorgeschlagen.
- Andere hineingezogene Dateien (z. B. PDF) öffnet der Browser nicht mehr anstelle des
  Editors.
- Bilder auf dem Blatt lassen sich wieder verschieben, ohne dass der Lizenzdialog
  aufgeht und eine Kopie entsteht: Das eingebaute Ziehen des Browsers startet auf der
  Zeichenfläche nicht mehr (markierter Text im Texteditor bleibt ziehbar).

### Lineatur ohne Text (Schemaversion 2)

- Die Lineatur trägt nur noch Linien; Text darauf ist ein eigenes Textfeld, das auf den
  Schreiblinien einrastet. Schrift, Effekte, Rechtschreibung und Textfluss gehören zum
  Textfeld; das Linienverhältnis „nach Schriftgröße“ entfällt.
- Verschiebt man eine Lineatur (Ziehen, Pfeiltasten), fahren die Textfelder darauf mit;
  gesperrte bleiben liegen.
- Alte Blätter werden automatisch umgewandelt (Migration 1→2, auch beim Lesen aus
  Datenbank, Revisionen, Vorlagen und gemeinsamem Bearbeitungsstand): Lineatur mit Text
  → Lineatur plus Textfeld darüber mit gleicher Schrift und gleichen Zeilen. Editor,
  Druckansicht und Tafelbild messen solche Texte beim ersten Anzeigen genau auf die
  Grundlinie ein; der Editor speichert die gemessene Lage einmal nach.
- „Höhe folgt dem Inhalt“ legt keine Schritte mehr in „Rückgängig“ an.

### Textfelder wie im Grundschulbuch

- Neue Felder landen in der Mitte des sichtbaren Teils der Seite (auf ganze Millimeter,
  nie deckungsgleich auf einem anderen Feld) statt links oben.
- In ein neues Textfeld schreibt man sofort. Ein gewähltes Textfeld öffnet sich auch durch
  erneutes Antippen oder mit der Eingabetaste. Ein frisch eingefügtes Textfeld, das leer
  und unberührt bleibt, verschwindet wieder samt seinem Schritt in der Historie.
- Neue Textfelder wachsen mit dem Inhalt; mit einem Folgefeld (Textfluss) bleibt die
  Höhe fest.
- Strg+V mit Text aus einer anderen App legt ein Textfeld an (ein Absatz je Zeile);
  kopierte Felder des Editors gehen weiterhin vor.
- „An Lineatur einrasten“ (Ansicht, standardmäßig an, Alt setzt es beim Ziehen aus):
  Ein Textfeld über einer Lineatur setzt seine erste Grundlinie auf die nächste
  Schreiblinie, die Kleinbuchstaben füllen das Mittelband und jede weitere Zeile steht
  in der nächsten Schreibzeile. Die Grundlinie wird mit der echten Schrift gemessen.
- Verschieben beginnt erst nach einigen Pixeln Bewegung; ein Tipp verschiebt nichts mehr.
- Beim Schreiben steht der Text genau dort, wo er danach steht: Der Editor verwendet
  dieselben Absatz- und Listenklassen wie Ansicht und Druck (vorher rutschte er um den
  Absatzabstand des Browsers nach unten).
- Flüssigeres Tippen: Das Rechtschreib-Panel prüft während des Schreibens erst nach
  einer Tipppause und merkt sich Vorschläge je Wort; Autosave und Editor-Ansicht zeichnen
  nicht mehr bei jedem Zeichen die ganze Oberfläche neu, unveränderte Felder bleiben
  stehen, und die Tastenkürzel-Hilfe wird erst beim Öffnen aufgebaut.

### Lineatur

- Neues Schreiblernhaus: schmal, mit runden Ecken – rotes Dach im Oberband, gelbes Haus
  mit Bogentür und Fenster im Mittelband, brauner Keller im Unterband. Mit Haus sind die
  drei Bänder wie Himmel, Haus und Keller getönt; eigene Bandfarben gehen vor.
- „Haus-Farbe“: bunt (Vorgabe) oder schwarz-weiß – dieselbe Form als Umrisszeichnung in
  der Linienfarbe, Keller gestrichelt, Bänder nicht getönt (`writingHouseStyle`).
- Neue Lineaturen (auch in den Startvorlagen) haben das Linienverhältnis 1 : 1 : 1.

## [0.1.0] – 2026-11-04

### Verlässliche Unterrichtsabläufe nach dem Grundschul-Audit

- Geldaufgaben passen zu den erlaubten Stückelungen; Additionen ohne Übertrag prüfen
  alle Stellen. Gemischte Zahlenmauern behalten eindeutige Vorgaben. Bei Divisionen
  steuert die Einmaleins-Auswahl den Divisor.
- Alle 31 Standardformate besitzen die benötigten digitalen Antwortflächen. Auswahl-
  und Bildantworten lassen sich per Tippen bedienen; Kreuzungsbuchstaben werden nur
  einmal gezählt. Geldbeträge, Bezahlungen, Uhrzeiten, alternative Zahlenmauern und
  Silbenwörter in freier Reihenfolge werden passend geprüft. Großschreibung ist für
  Textlösungen einstellbar.
- Kinderwechsel trennen Antworten und Versuche. Der Abschluss gilt für das gesamte
  Blatt, und Fehlversuche werden mit dem aktuellen Stand abgegeben. Offline-Abgaben
  bleiben bis zur Bestätigung gespeichert und werden bei Wiederverbindung nachgesendet.
  Veraltete Blattfassungen werden erkannt; die Rückmeldeübersicht zeigt Einzelantworten.
- Startvorlagen halten Abstand zur Kopfzeile; Rechenzeilen werden vollständig gezeigt.
  Drei zusätzliche Vorlagen führen Zehnerübergang, Uhrzeiten und Leseverständnis ein.
  Die Lauttabelle zeigt druckbare Bilder und Groß-/Kleinbuchstaben.
- Die Grundlinienmessung von Schreiblineaturen addiert Verschiebungen nicht mehr
  mehrfach auf. Leere Lineaturen benötigen keine Textmessung; gefüllte bleiben auch
  beim Laden von Schriften und beim Zoomen stabil.
- Der Druckdialog weist auf gemessene Überlagerungen und abgeschnittene Inhalte hin.
  Neu gewürfelte Vorschau und PDF verwenden denselben Seed. Die Tafelansicht bietet
  die Vergrößerung einzelner Felder; Aufgabenanweisungen lassen sich vorlesen.
- Eigene Aufgabenlisten werden erst nach der Eingabe übernommen, sodass Zeilenumbrüche
  erhalten bleiben. Ankreuzfragen besitzen eigene Auswahl- und Lösungseinstellungen;
  weitere Aufgabenarten lassen sich über einen Zellen-Dialog manuell bearbeiten.

Details, Prüfungen und Grenzen: `docs/grundschul-audit/UMSETZUNG.md`.

### Direkte Auswahl beim Einfügen und Bearbeiten

- Formen, Raster und Aufgaben werden in einer Galerie mit tatsächlichen Vorschauen
  ausgewählt und unmittelbar eingefügt. Aufgaben lassen sich nach Themen filtern und
  durchsuchen; die Werkzeugsuche bietet passende Formen und Aufgaben direkt an.
- Menü, Tastenkürzel und Kontextmenü öffnen dieselbe Auswahl. Die vorherigen Dropdowns
  für den nächsten Einfügevorgang entfallen. Escape verwirft die Auswahl und gibt den
  Fokus an den Auslöser zurück.
- Der Eigenschaftsbereich zeigt kurze Auswahlen als beschriftete Icon-Schalter und Farben
  als Palette mit eigener Farbwahl. Formen und Aufgabentypen lassen sich nachträglich
  visuell ändern. Lange Listen wie Schriften und Textfluss-Ziele bleiben auswählbar.
- Regressionstests für Galerie, Suche, Einfügen, Abbrechen, Farbwahl, mobile Bedienung
  und Tastatursteuerung der Schalter ergänzt; bestehende Bedienungstests angepasst.

### Zuverlässigkeit und Ladezeit (26.10.2026)

- Autosave speichert einen festen Dokumentstand und sichert Änderungen während laufender
  Anfragen anschließend nach. Gleichzeitige Aufrufer warten auf dieselbe Warteschlange;
  Speicherfehler bleiben sichtbar und werden an explizite Aufrufer weitergegeben.
- PDF-Export und Druckvorschau warten auf erfolgreiches Speichern. Bei einem Speicherfehler
  entsteht kein PDF aus einem veralteten Stand; die Vorschau schließt ihr leeres Fenster.
  Der Editor bleibt beim Verlassen oder Abmelden nach einem Speicherfehler geöffnet.
- Ansichten, Texteditor und Tabelleneditor werden bei Bedarf geladen. Die gemeinsame
  Darstellung hat einen eigenen CSS-Einstieg ohne das Laden aller Renderer. Der Service
  Worker aktualisiert HTML aus dem Netz und hält den Offline-Neustart des Players vor.
- Grundschrift von Christian Urff und Fibel Nord von Peter Wiegel liegen mit ihren
  Original-Lizenzen lokal vor. Elf der zwölf Allowlist-Schriften sind eingebunden;
  für Gruschudru Basic fehlen weiterhin die vom Auftraggeber bereitzustellenden Dateien.
- Regressionstests für verzögerte und fehlgeschlagene Speicheranfragen, PDF-Reihenfolge,
  Druckvorschau und Offline-Neustart ergänzt.

### Phase 8 – Endausbau

**8.1 Restliche Mathematikfelder**

- Magisches Quadrat (3 × 3 und 5 × 5), Operatorfeld, Rechenrad mit zwei oder drei Ringen,
  Mal-Tabelle mit Zeilen-, Spalten- und Kontrollsumme sowie Geobrett mit allen
  Aufgabentypen (Fläche, Umfang, Spiegelbild, Spiegelachse, Drehung, rechte Winkel,
  Parallelen, Koordinaten).
- Diagramm als Säulen, Balken oder Kreis und ein Formelfeld, das AsciiMath in MathML
  übersetzt (Brüche, Potenzen, Wurzeln).

**8.2 Neue Formate**

- Kreuzworträtsel (legt die Wörter selbst kreuzend ins Gitter), Silbenrätsel, Zuordnen per
  Linie, Ankreuzen, Richtig/Falsch, Anlauttabelle, Stellenwerttafel, Rechengeld und
  Mehrsystemblöcke.
- Piktogramme für Arbeitsaufträge (zwölf Symbole) und Differenzierung: Jedes Feld kann ein
  Niveau tragen; der Editor zeigt die Sterne und blendet auf Wunsch andere Stufen aus, der
  Druck kennt die Niveau-Variante.

**8.3 Inhalte**

- Textbibliothek mit zwölf Lesetexten und Filtern nach Thema, Wortanzahl und Lesewort.
- Wörterbuch aus dem Grundwortschatz (2016 Wörter) mit Filtern nach Anfangsbuchstaben,
  enthaltenen Buchstaben und Silbenzahl.
- Bildbibliothek mit zehn eigenen Motiven, je farbig und als Umriss, unter CC0.

**8.4 Zusammenarbeit**

- Schulbibliothek: Blätter für die Schule freigeben, in der Übersicht ansehen und als
  eigene Kopie übernehmen (Vorlagen konnten das schon seit Phase 4.3).
- Gemeinsames Bearbeiten über Yjs: Zwei Lehrkräfte arbeiten gleichzeitig am selben Blatt,
  sehen einander in einer kleinen Leiste und stören sich nicht, solange sie verschiedene
  Felder bearbeiten.

### Phase 7 – Digitale Arbeitsblätter und Tafelbild

**7.1 Player**

- `/play/<Code>` zeigt dasselbe Dokument wie das Papierblatt – mit Eingabefeldern darüber.
  Ein Blatt aus Phase 6 ist damit ohne Änderung digital lösbar.
- PWA: Manifest, Service Worker und Browserspeicher; ein geladenes Blatt lässt sich ohne
  Netz weiterlösen, der Stand bleibt erhalten.

**7.2 Eingabearten**

- Tippen, Ziehen aus der Lösungsleiste und Auswählen – je nach Lösungsziel.
- Prüfen je Seite mit Häkchen und Kreuz, Versuche begrenzbar.

**7.3 Assistenz** (PIN-geschützt)

- Größere Lösungskärtchen, Lösungen sortieren oder zusammenfassen, nur noch gebrauchte
  Lösungen zeigen, Vorlesen per Sprachausgabe, Belohnung, Versuche je Lösung.

**7.4 Audio und Links**

- Vorlese-Feld mit Sprachausgabe oder eigenem Ton (Upload oder Aufnahme im Browser),
  wahlweise als unsichtbare Tippfläche.
- Link-Feld mit drei Sicherheitsstufen (direkt öffnen, nachfragen, nur erlaubte Seiten).

**7.5 Verteilen**

- Kurzcode je Blatt (sechs Zeichen ohne O/0 und I/1) und QR-Code im Teilen-Dialog.
- QR-Code-Feld für das Arbeitsblatt selbst.

**7.6 Tafelbild**

- `/board/<id>` in 16:9 oder 4:3, skaliert vom iPad bis zum 4K-Display.
- Felder beweglich, beim Start unsichtbar oder per Antippen aufdeckbar; Lösungen
  aufdecken, neue Variante würfeln, Vollbild und Zurücksetzen.

**7.7 Rückmeldung**

- Pseudonyme Kürzel, Ergebnisse als `submissions` mit Dokumentfassung, Übersicht im
  Teilen-Dialog. Gesammelt wird nur, wenn die Lehrkraft es einschaltet.

**Akzeptanz**

- E2E-Test: ein Blatt aus Phase 6 ohne Änderung digital gelöst; Tafelbild geprüft auf
  Tablet-Profil und mit 4K-Viewport.

### Phase 6 – Weitere Mathematik, Lösungen und Selbstkontrolle

**6.1 Vierzehn neue Aufgabenarten**

- **Zahlvorstellung:** Zehner-, Zwanziger- und Hunderterfeld (Addition in zwei Farben oder
  Subtraktion mit Durchstreichen), Hundertertafel (Ausschnitt, Startzahl, sichtbare Zahlen
  zufällig, zeilen-, spalten- oder diagonalweise).
- **Größen:** Zahlenstrahl mit Schrittweite, Beschriftung, Kästchen und Sprungbögen; Uhr
  analog mit Uhrzeit darunter, ein oder zwei Uhrzeiten, volle/halbe/Viertelstunde/5 Minuten.
- **Strukturen:** Rechendreieck (plus oder mal), Pfeilbild (2–8 Kästchen, Operatoren
  wahlweise gesucht), Zahlenkette (Schrittweite, Glieder, plus oder mal), Rechentabelle
  (Operator, Zeilen, Spalten, verdeckte Kopfwerte).
- **Verfahren:** schriftliches Rechnen (vier Rechenarten, bis fünf Zahlen, Übertrag, Rest),
  halbschriftliches Rechnen mit Rechenweg, Zerlegungsaufgaben am Zehner, Hunderter oder
  Tausender, Vergleichsaufgaben mit `<`, `>` und optional `=`.
- Für jede Art gibt es Generator-Tests (200 Läufe je Konfiguration) und eine Darstellung,
  die Lösungen nur auf dem Lösungsblatt zeigt.

**6.2 Lösungsfelder**

- Textlösung mit Rahmen (Unterstrich, Kasten, keiner), alternativen Schreibweisen,
  Ablenkern und gleicher Breite für alle Lösungen einer Seite.
- Bildlösung mit richtigem Bild und beliebig vielen falschen.

**6.3 Selbstkontrolle**

- Feld mit verknüpften Lösungen, Motiv (Streifen, Schlange, Auto, Igel), Anzahl der
  Ablenker und „Neu mischen“. Nach „Alles neu würfeln“ passt es automatisch zu den neuen
  Zahlen.

**6.4 Stellenwertfarben**

- Seitenoption „Auf alle Zahlen anwenden“: Jede Ziffer bekommt die Farbe ihrer Stelle.

**Akzeptanz**

- Generator-Tests je Feld sowie vier neue visuelle Regressionstests
  (`mathe-struktur.png`, `mathe-zahlvorstellung.png`, `mathe-verfahren.png`,
  `loesungsfelder.png`).
- E2E-Test: Die Selbstkontrolle bleibt nach „Blatt neu würfeln“ korrekt.

### Phase 5 – Sprache und Deutsch

**5.1 Silbenmodul** (`packages/text`)

- Sprechsilben in drei Stufen: Korrektur im Dokument, persönliches Wörterbuch, Regelschicht
  über den TeX-Trennmustern (`de-1996`, dieselben wie bei Hyphenopoly, als reines JavaScript).
- Die Regelschicht macht aus Schreibsilben Sprechsilben: „A-mei-se“, „O-ma“, „Ei-er“,
  „A-pril“, „Zu-cker“, „Mag-net“.
- Testkorpus mit 2016 Wörtern des Grundwortschatzes (Grundwörter, Zusammensetzungen,
  Vor- und Nachsilben); das Modul trifft ihn vollständig.
- Dialog „Silbentrennung korrigieren“ mit `=`-Schreibweise – für dieses Blatt oder dauerhaft
  im eigenen Wörterbuch.

**5.2 Text-Effekte** (nicht-destruktiv)

- Silbenfarben, Silbenbögen, Vokalpunkte.
- Zeichen markieren: Vokale, Umlaute, Konsonanten, erster und letzter Buchstabe, eigene Zeichen.
- Lückentext in allen Modi (ganzes Wort, Wortanfang, Wortinneres, Wortende, Buchstabe,
  Buchstabengruppe), zufällig oder für alle passenden Wörter, Lücke als Linie, Kästchen oder
  Punkte, Lösungswörter wahlweise angehängt.
- Schütteln (Buchstaben, Wortinneres, Wortfolge), Rückwärts, Wörterschlange, Sätze mischen –
  mit Schreiblinie zum Aufschreiben.
- Groß-/Kleinschreibung, Spiegeln, Radierer, Nur Striche (ersetzen die Spezialschriften).
- Effekte lassen sich stapeln, umsortieren und einzeln entfernen; der Quelltext bleibt
  immer unverändert.

**5.3 Wortsuchrätsel**

- Rastergröße, drei Schwierigkeiten (nur vorwärts, auch schräg, auch rückwärts), eigene
  Wortliste und gespeicherte Themenlisten, Umlaute behalten oder ausschreiben,
  Schreibweise, Suchwörter anfügen, Anfangsbuchstaben hervorheben.
- Wörter, für die kein Platz ist, meldet der Editor; das Lösungsblatt hebt die Treffer hervor.

**5.4 Schüttelwort**

- Buchstaben oder Buchstabengruppen verteilt in Kreis, Herz, Stern, Wolke oder in einer
  Reihe, Anfangsbuchstabe hervorhebbar, Farben einfarbig, nach Silben oder bunt.

**Akzeptanz**

- Silbenmodul: 100 % Treffer auf dem Testkorpus (Vorgabe: mindestens 98 %).
- Effekte sind kombinierbar, abschaltbar und lassen den Quelltext unverändert –
  geprüft in Unit- und E2E-Tests sowie zwei neuen visuellen Regressionstests.

### Phase 4 – PDF, Vorlagen, Austausch (MVP)

**4.1 PDF-Dienst**

- Eigener Container mit Chromium druckt die Druckansicht des Editors
  (`/print/<id>?mode=worksheet|solution|both&variant=<n>`); Schriften sind eingebettet,
  Linien bleiben Vektoren, die Seitengröße kommt in mm aus dem Dokument.
- Optional 3 mm Beschnittzugabe mit Schnittmarken für den Profidruck.
- Der Dienst arbeitet ohne Konto: Die API gibt ihm je Auftrag einen Token, der nur fünf
  Minuten und nur für dieses eine Blatt gilt.

**4.2 Druckdialog**

- Arbeitsblatt, Lösungsblatt oder beides; 1 bis 26 Varianten (A, B, C …) in einem PDF.
- „Aufgaben für diesen Druck neu würfeln“ – das gespeicherte Blatt bleibt unverändert.
- Schaltfläche „Vorschau“ öffnet dieselbe Ansicht im Browser.

**4.3 Vorlagen**

- Sechs mitgelieferte Startvorlagen: Leeres A4, Mathe-Übungsblatt, Lineaturblatt,
  Wochenplan, Memory-Karten und Bingo.
- Eigenes Blatt als Vorlage ablegen, mit Kategorie und Geltungsbereich (nur ich oder ganze
  Schule), Favoriten und Standardvorlage für „Neues Arbeitsblatt“.
- Aus einer Vorlage entsteht ein Blatt mit frischem Seed; die Aufgaben werden neu gewürfelt.

**4.4 Austausch**

- Export und Import als `.ablatt` (ZIP mit `document.json`, `manifest.json` und den Bildern);
  beim Einlesen wird jede Bilddatei gegen ihren SHA-256 geprüft.
- Privater Link zum Teilen: lesen und als PDF herunterladen, ohne Konto und ohne Änderungen.
  Links lassen sich jederzeit zurückziehen.

**Akzeptanz (MVP)**

- E2E-Test auf dem Tablet-Profil: Kopfzeile, Text, Bild und drei Aufgabenfelder gestalten,
  als PDF mit Lösungsblatt und zwei Varianten drucken (vier Seiten) und als Vorlage ablegen.

### Phase 3 – Aufgaben-Framework und erste Aufgabenfelder

**3.1 Generator-Framework** (`packages/generators`)

- Seedbarer PRNG (sfc32 mit xmur3-Streuung); der Seed einer Aufgabe entsteht aus
  `hash(document.seed, item.id, generator.reseed, variantIndex)` – gleiches Blatt, gleiche Zahlen.
- Gemeinsame Bausteine: Zahlenraum, Rechenart, Übergänge (Zehner, Hunderter, Tausender –
  mit, ohne oder beliebig), Ziffernmuster (`x` = beliebige Ziffer), Null erlaubt, Aufgabentyp.
- Vertrag je Feldtyp: `generate(config, rng, capacity) → Cell[]` und `validate(config) → Warning[]`.
- Widersprüchliche Vorgaben brechen nach 10 000 Versuchen ab und werden als Warnung angezeigt,
  nicht als Endlosschleife.

**3.2 Aufgabenfelder im Editor**

- Gemeinsamer Renderer: Zellen werden nach ihrem `slot` angeordnet; Zahlenmauer und Zahlenhaus
  zeichnen jede Zelle als Kästchen, im Rechenpäckchen wird nur die Lücke eingerahmt.
- Modus „gewürfelt“ und „von Hand“; Zellen lassen sich direkt beschreiben
  (Eingabetaste = nächste Zelle, Esc = zurück zur Feldebene, Alt+L = Vorgabe/Lösung).
- Von Hand ergänzte Aufgaben rechnen eindeutige Lücken selbst aus.
- „Neu würfeln“ für das Feld (auch über das Eigenschaften-Panel) und für das ganze Blatt.

**3.3 Erste Aufgabenfelder**

- **Rechenpäckchen:** plus, minus, mal, geteilt (auch mit Rest), Lücke an jeder Stelle,
  Ziffernmuster, Übergänge, Strategiepäckchen (Analogie, Tauschaufgabe, Umkehraufgabe,
  Nachbaraufgabe).
- **Zahlenmauer:** 2–5 Ebenen, plus oder mal, Vorgaben unten, oben, in Lücken oder gemischt.
- **Zahlenhaus:** Zerlegungen einer Zahl, Dach vorgegeben oder gesucht, Hälften, gemischt.

**3.4 Lösungsblatt**

- Rendermodus `solution` zeigt alle Lösungszellen in der Lösungsfarbe; im Editor sind sie
  ebenfalls sichtbar, auf dem Arbeitsblatt nicht.

**Akzeptanz**

- Property-Tests mit 1000 Läufen je Konfiguration für alle drei Felder.
- Generator-Snapshots für feste Seeds; ein Blatt mit allen drei Feldern ergibt nach dem
  Neuladen dasselbe Arbeits- und Lösungsblatt.

### Phase 2 – Grundfelder und Seitenrahmen

**Gemeinsamer Renderer**

- Alle Feldtypen werden von `packages/render` gezeichnet; Editor, Druckansicht und
  später PDF-Dienst und Player zeigen dasselbe (Anhang A.1).
- Druckansicht unter `/?druck=<id>` (Lösungsblatt mit `&variante=loesung`), ohne
  Editor-Oberfläche; Lizenzhinweise stehen auf der letzten Seite.

**Werkzeugleiste**

- Felder per Klick oder Drag & Drop auf das Blatt einfügen; Bilder über einen Dialog
  mit Lizenzangaben.

**2.1 Textfeld** – TipTap mit dem Schema aus Anhang A.5: Formatierung je Auswahl, Listen,
Einzüge, Zeichen- und Zeilenabstand, Sonderzeichen, automatische Höhe, `*` wird zum
Malpunkt, Textfluss ins Folgefeld, Zeilennummern, Rahmen.

**2.2 Sprechblase und Gedankenwolke** – mit ziehbarer Spitze.

**2.3 Formen** – Linie, Pfeil, Bogen, Rechteck (auch abgerundet), Raute, Ellipse,
Vieleck, Stern, Dreieck und Bruchkreis mit Linienstil, Füllung und Formparametern.

**2.4 Bild** – Upload (PNG, JPG, SVG, WebP) mit Lizenzangaben, Speicherung per SHA-256,
Zuschneiden, Spiegeln, Deckkraft, Weiß transparent, Graustufen/Umriss, Rahmen.

**2.5 Tabelle** – Zeilen und Spalten, gleichmäßig verteilen, Innenabstand, Zellen
markieren, Zellhintergrund, Rahmen je Linie, Zellen verbinden und trennen, Text je Zelle.

**2.6 Nummerierung** – fortlaufend über Seiten, Formate, Startwert, manuell überschreibbar.

**2.7 Schreiblineaturen** – Klassen 1 bis 4, Lineaturhöhe 100–300 %, Linienverhältnis,
Zeilen einfärben, Hauptzeile hervorheben, Schreiblernhaus, Text sitzt auf der Grundlinie.

**2.8 Karofeld** – Karos, Kreise, Achtecke, Punkte und isometrisches Raster, ein Zeichen
je Kästchen, Kästchen per Klick füllen oder durchstreichen, schmale Spalten für Komma und
Klammern, dicker Rand, Lösungsstrich, Kästchenfarbe.

**2.9 Seitenrahmen** – Kopf- und Fußzeile aus Bausteinen, Aufgabenblöcke, Punktespalte,
auf alle Seiten anwenden.

**2.10 Seiteneinrichtung** – Format, eigenes Maß, Ausrichtung, Ränder, beidseitig,
Liniendicke, Lösungsfarbe, Stellenwertfarben, Region.

**2.11 Hinweise für Lehrkräfte** – je Seite, wird nie gedruckt.

**Akzeptanz**

- Visueller Regressionstest der Druckansicht für jeden Feldtyp (Playwright-Screenshots).
- Rechtschreibprüfung mit Hunspell (de-DE, de-AT, de-CH) in Text, Lineatur, Tabelle und
  Sprechblase, mit Vorschlägen und persönlichem Wörterbuch je Konto.

**Kontoverwaltung (Vorgabe V5)**

- Erstes Konto betreut die Instanz; Konten anlegen mit Einmal-Passwort, Passwörter
  zurücksetzen (beendet die Sitzungen), Rollen ändern, Konten sperren, eigenes Passwort
  ändern.

### Phase 1 – Editor-Kern

**1.1 Seitenansicht**

- Alle Seiten in mm untereinander, A4/A5 hoch und quer, Ränder sichtbar, optionales Raster.
- Zoom per Strg+Mausrad um die Zeigerposition, über die Tastatur (`+`, `-`, `0`) und
  „Seite einpassen“ (`9`).

**1.2 Felder bearbeiten**

- Auswählen per Klick, Auswahlrechteck, Umschalt/Strg+Klick und Tab zwischen überlappenden
  Feldern; Verschieben, Skalieren an acht Anfassern, Drehen drehbarer Typen.
- Pointer Events für Maus, Stift und Touch; Anfasser 44 px auf Touch und zoomunabhängig.

**1.3 Ausrichten und Einrasten**

- Einrastziele: Kanten, Mittelachsen, gleiche Abstände mit mm-Anzeige, gleiche Breite/Höhe,
  Textgrundlinie, Seitenränder, Aufgabenblöcke, Layoutlinien und Raster.
- Schwelle in Bildschirmpixeln (Maus 6, Touch 12), Priorität Objekte > Ränder > Layoutlinien
  > Raster, Umschalt beschränkt auf eine Achse, Alt bzw. zweiter Finger setzt das Einrasten
  > aus, Drehen rastet in 15°-Schritten.

**1.4 Anordnen**

- Ebenen (vor, zurück, ganz vor, ganz zurück), Ebenenliste mit Drag & Drop, flache Gruppen,
  Ausrichten, Verteilen, Größe angleichen, Duplizieren, Ausschneiden/Kopieren/Einfügen auch
  seitenübergreifend, Pfeiltasten 1 mm bzw. 5 mm, Layoutlinien mit Verankerung.
- Jeder Befehl liegt im Menü, im Kontextmenü und auf einem Tastenkürzel; Übersicht im
  Hilfe-Dialog (F1).

**1.5 Undo/Redo**

- Immer-Patches, 200 Schritte, ein Ziehvorgang ist ein Schritt.

**1.6 Eigenschaften-Panel**

- Bereiche „Feld“ (Typ, Sperre, Schrift) und „Form“ (X, Y, Breite, Höhe, Drehung, 0,1 mm),
  Änderung beim Tippen und per Mausrad über dem Feld, Mehrfachauswahl mit gemeinsamen Werten.

**1.7 Speichern, Laden, Konten**

- Anmeldung mit E-Mail und Passwort (Argon2id, Sitzungscookie); das erste Konto einer Instanz
  wird in der Oberfläche angelegt, weitere nur mit `ALLOW_REGISTRATION=true`.
- Dokumentliste mit Vorschaubild, Suche nach Titel und Tags, Anlegen und Löschen.
- Autosave 1,5 s nach der letzten Änderung, jede Speicherung legt eine Revision an;
  Fassungen-Dialog mit Rücksprung. Nach dem Neuladen ist der Stand identisch.
- Speicher hinter einer Schnittstelle: PostgreSQL im Betrieb, Arbeitsspeicher für Tests.

### Phase 0 – Fundament

**0.1 Repository und Werkzeuge**

- Monorepo mit pnpm-Workspaces: `apps/web`, `apps/server`, `packages/model`,
  `packages/generators`, `packages/text`, `packages/render`.
- TypeScript (strict), ESLint, Prettier, Vitest, Playwright, GitHub-Actions-CI
  (Format, Lint, Typecheck, Tests, Build, E2E).

**0.2 Dokumentmodell**

- Anhang A als Zod-Schemas mit abgeleiteten Typen in `packages/model`: Dokument,
  Seiteneinrichtung, Seitenrahmen, alle 19 Feldtypen, Text-Effekte, Aufgaben, Lösungen,
  Assets.
- Referenzprüfung (Rahmen, Gruppen, Assets, Verankerungen, Textfluss, doppelte IDs) mit
  deutschen Fehlermeldungen samt Pfad.
- Beispieldokument aus Anhang A.9, Migrationsgerüst (`migrate`), `createDocument()`.

**0.3 Schriften-Pipeline**

- 9 der 12 Allowlist-Schriften eingebunden (WOFF2 + TTF/OTF + Lizenzdatei);
  `grundschrift`, `gruschudru-basic` und `fibel-nord` stehen als `pending` aus (Anhang D).
- `pnpm fonts:fetch` lädt aus den Originalquellen und erzeugt WOFF2;
  `pnpm fonts:check` bricht den Build bei fehlender Lizenz- oder Schriftdatei ab.
- Ansicht „Schriften“ im Editor mit Textprobe, Lizenz und offenen Punkten.

**0.4 Betrieb**

- `docker-compose.yml` mit `web`, `server`, `pdf` und `postgres`, Healthchecks,
  `.env.example` und Beispielkonfiguration für den nginx des Servers.
- Datenbankschema und Migrationen (Drizzle) für `users`, `documents`,
  `document_revisions`, `templates`, `assets`, `user_dictionaries`, `submissions`.
- API mit `/api/health` und `/api/fonts`; PDF-Dienst als Gerüst (rendert ab Phase 4).
