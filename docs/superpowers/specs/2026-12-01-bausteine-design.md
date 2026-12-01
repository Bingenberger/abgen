# Fehlende Bausteine – Design

## Warum

Der Abgleich mit dem Schoolcraft-Handbuch hat gezeigt, welche Bausteine in abgen fehlen oder
nicht funktionieren. abgen ist nur für Gedrucktes da; interaktive Bausteine (Sprachausgabe,
Link, Sound) bleiben deshalb bewusst weg. Dies ist Vorhaben 2 von 3 (davor: Üben – Sortierung,
Aussehen, Fehler; danach: „Handgezeichnet“).

Heutiger Stand:

- **Textaufgabe** (`wordProblem`): Aufgabenart im Modell angelegt, aber ohne Erzeuger,
  Darstellung und Einstellungen. Der Arbeitsauftrag (Abschnitt Arithmetik) verlangt: Themen
  Sachaufgabe, Rätsel, Zeit, Geld; ein- oder mehrschrittig; natürliche oder Kommazahlen;
  Frage/Rechnung/Antwortsatz einzeln sichtbar oder als Lösung; Platz für eine Zeichnung;
  Rechenkaro.
- **Bild als Lösung** (`solutionImage`): Feld im Modell und Renderer vorhanden, aber nicht
  einfügbar (keine Kachel, keine Einstellungen); falsche Bilder werden nicht gezeichnet.
- **Pfeilbild beidseitig**: Häkchen „Beidseitig“ in den Einstellungen vorhanden, der Erzeuger
  schreibt eine Zelle `direction: both`, der Renderer ignoriert sie – auf dem Blatt steht nur „→“.
- **Operatorfeld ohne Mitte**: funktioniert bereits („Mitte zeigen“). Kein Handlungsbedarf.

## Ziele

1. Die Textaufgabe ist eine vollwertige Aufgabenart: einfügen per Kachel, würfeln, Lösungsblatt,
   Selbstkontrolle, Stil der Übungen.
2. Lehrkräfte starten mit mitgelieferten Vorlagen **und** können jeden Text frei umschreiben
   oder ganz eigene Aufgaben mit Platzhaltern anlegen (gewählt: „A und B“).
3. Bild als Lösung ist einfügbar, einstellbar und im Druck sinnvoll.
4. „Beidseitig“ beim Pfeilbild wirkt auf dem Blatt.

## Nicht-Ziele

- Interaktive Bausteine (Sprachausgabe, Link, Sound).
- Eine eigene Vorlagen-Verwaltung für Textaufgaben (Speichern/Teilen eigener Vorlagen). Wer
  eine eigene Textaufgabe wiederverwenden will, nutzt die vorhandene Bibliothek oder dupliziert.
- Mehrere Textaufgaben in einem Feld.
- Änderungen am Operatorfeld.

## Anti-Ziele

- Eine Textaufgabe mit unsinnigen Zahlen (negatives Ergebnis, Division geht nicht auf, Preis
  0 €, Ergebnis außerhalb des Zahlenraums).
- Eine eigene Aufgabe, deren Fehler (Tippfehler in der Rechnung, unbekannter Platzhalter) still
  verschluckt wird: die Lehrkraft muss sehen, was nicht stimmt.
- Vorlagentexte mit Klischees (nur Jungen rechnen mit Fußbällen, nur Mädchen kaufen ein) oder
  Markennamen.
- Ein altes Blatt druckt anders – Ausnahme: „Beidseitig“ beim Pfeilbild wirkte nie und wirkt
  jetzt (Fehlerbehebung).

## Ansätze (Textaufgabe)

- **Gewählt: eigene Aufgabenart mit Erzeuger.** Die Textaufgabe ist ein `task`-Feld wie die
  Zahlenmauer: Erzeuger in `packages/generators`, Darstellung in `packages/render`, Einstellungen
  im Web. Damit gibt es Würfeln, Lösungsblatt, Selbstkontrolle und Druckgleichheit ohne
  Sonderwege.
- Verworfen: Text, Kästchenraster und Linien als Feldgruppe einfügen. Kein Würfeln, keine
  ausgerechnete Lösung – genau das macht die Textaufgabe aus.
- Verworfen: nur eigene Texte (B allein) – ohne Vorlage startet die Lehrkraft jedes Mal bei null.

## Entscheidungen

### Aufbau einer Textaufgabe

Ein Feld enthält genau eine Aufgabe. Von oben nach unten:

```
 Mia hat 14 €. Sie kauft ein Buch für 6 €.        Text
 F: Wie viel Geld hat Mia noch?                   Frage
 ┌─────────────────────────────────┐
 │ Platz für eine Zeichnung        │              abschaltbar
 └─────────────────────────────────┘
 Rechenkaro                                       abschaltbar
 R: 14 € − 6 € = 8 €                              Rechnung
 A: Mia hat noch 8 € übrig.                       Antwort
```

Je Bereich einstellbar, was auf dem Arbeitsblatt steht (auf dem Lösungsblatt steht immer alles
ausgefüllt, in Lösungsfarbe):

| Bereich  | Möglichkeiten                                                               |
| -------- | --------------------------------------------------------------------------- |
| Frage    | vorgegeben · Schreiblinie (Kinder formulieren selbst)                       |
| Rechnung | Schreiblinie · Rechnung ohne Ergebnis · vorgegeben                          |
| Antwort  | Schreiblinie · Satzanfang (Antwortsatz bis vor die erste Zahl) · vorgegeben |

Mehrschrittige Aufgaben: jede Rechnung in eigener Zeile. Bei „Rechnung ohne Ergebnis“ bleibt
jedes Ergebnis leer – auch dort, wo ein späterer Schritt `{=1}` verwendet (sonst wäre der
Zwischenschritt verraten). „Satzanfang“ zeigt den Antwortsatz bis vor das erste Ergebnis
(`{=…}`); vorgegebene Zahlen davor bleiben stehen. _Entscheidungen des Planers._

Standard beim Einfügen: Frage vorgegeben, Rechnung Schreiblinie, Antwort Schreiblinie,
Zeichenplatz aus, Rechenkaro an. Feste Kürzel „F:“, „R:“, „A:“.

### Vorlagen und eigene Texte (eine Form für beide)

Eine Vorlage – mitgeliefert wie eigen – besteht aus:

- **Text** und **Frage** mit Platzhaltern `{a}` … `{f}` für Zahlen.
- **Rechnung(en):** eine je Rechenschritt, als Ausdruck aus Platzhaltern, Zahlen, `+ − · :`
  (auch `- * /` als Eingabe) und Klammern, z. B. `{a} - {b}`. Das Ergebnis von Schritt 1 heißt
  `{=1}`, von Schritt 2 `{=2}` usw.; `{=}` ist das Ergebnis des letzten Schritts.
- **Antwortsatz** mit Platzhaltern und Ergebnissen, z. B. `Mia hat noch {=} übrig.`
- **Zahlen je Platzhalter:** kleinster und größter Wert (Standard: Zahlenraum des Feldes),
  Schrittweite (z. B. 5 für glatte Preise), Format: Zahl · Euro · Uhrzeit · Dauer.
  - Euro: Wert in Cent, gedruckt als „6 €“ bzw. „2,50 €“.
  - Uhrzeit: Wert in Minuten seit Mitternacht, gedruckt als „15:30 Uhr“.
  - Dauer: Wert in Minuten, gedruckt als „45 min“ bzw. „1 h 15 min“.
  - Das Format eines Ergebnisses folgt den Formaten seiner Platzhalter (Euro − Euro = Euro,
    Uhrzeit + Dauer = Uhrzeit, Uhrzeit − Uhrzeit = Dauer). _Entscheidung des Planers._
- **Thema** (Sachaufgabe · Rätsel · Zeit · Geld) und **Schritte** (Anzahl Rechnungen) als
  Merkmale, nach denen gefiltert wird.

Würfeln wählt für jeden Platzhalter einen Wert und verwirft die Wahl, bis alle Bedingungen
stimmen: jedes Zwischen- und Endergebnis ist ganzzahlig (bzw. bei Kommazahlen auf die
eingestellten Stellen genau), nicht negativ und liegt im Zahlenraum des Feldes; Divisionen gehen
auf. Gelingt das nicht, erscheint die gewohnte Warnung des Erzeugers („Mit diesen Vorgaben lässt
sich keine Textaufgabe bilden“). Steht in einem Text kein Platzhalter, wird nichts gewürfelt –
die Lehrkraft kann also auch eine ganz feste Aufgabe schreiben.

**Zahlenraum und Formate** (_Entscheidung des Planers_): Der Zahlenraum des Feldes gilt für Werte
in der gedruckten Einheit – Zahl wie gedruckt, Euro in ganzen Euro, Dauer in Minuten. Uhrzeiten
werden nicht gegen den Zahlenraum geprüft, nur gegen ihr eigenes Min/Max (z. B. 7:00–20:00 Uhr).

**Min/Max der mitgelieferten Vorlagen** (_Entscheidung des Planers_): Jeder Platzhalter nimmt
standardmäßig den Zahlenraum des Feldes; eine Vorlage darf ihn nur dort enger fassen, wo es die
Sache verlangt (Alter eines Kindes, Preis eines Brötchens, Anzahl Tage einer Woche). Eine
Vorlage „passt“, wenn sie sich im Zahlenraum des Feldes lösen lässt (Würfeln gelingt). Damit
bekommt ein Blatt mit Zahlenraum 1000 große Zahlen, wo die Sache es zulässt, und ein Blatt mit
Zahlenraum 20 nur Vorlagen, die mit kleinen Zahlen funktionieren.

**Kommazahlen** (_Entscheidung des Planers_): Einstellung „Kommastellen: 0 · 1 · 2“ (Standard 0).
Bei Euro-Platzhaltern entscheidet sie, ob Cent-Beträge vorkommen. Zahl-Platzhalter bekommen nur
Kommawerte, wenn die Vorlage sie als „kommafähig“ kennzeichnet (Längen, Gewichte, Liter); alle
übrigen bleiben ganz. Jedes Ergebnis darf höchstens so viele Stellen haben wie eingestellt.

### Einstellungen des Feldes

- **Vorlage:** „Zufällig passend“ (Standard) oder eine bestimmte Vorlage aus einer nach Thema
  gruppierten Liste.
- **Filter für „Zufällig passend“:** Thema (eines oder mehrere), Rechenarten, Schritte (1 · 2 ·
  beliebig), Zahlenraum. Es werden nur Vorlagen gewählt, die zu Zahlenraum und Rechenarten passen.
- **Umschreiben:** Schaltfläche „Text bearbeiten“ übernimmt die aktuelle Vorlage in eigene
  Felder (Text, Frage, Rechnungen, Antwortsatz, Zahlen je Platzhalter). Ab dann ist es eine
  eigene Aufgabe; „Zur Vorlage zurück“ verwirft die eigene Fassung.
- **Fehler** in eigener Rechnung (Syntax, unbekannter Platzhalter, Ergebnis-Bezug auf einen
  späteren Schritt) erscheinen als Meldung direkt am Eingabefeld; das Blatt zeigt dann den
  Text ohne ausgerechnete Lösung und im Editor einen Hinweis (nicht im Druck).
- **Anzeige:** die drei Auswahlen aus der Tabelle oben, Zeichenplatz an/aus, Rechenkaro an/aus.
- **Würfeln** (Karte am Feld, Würfel in der Kopfzeile): neue Zahlen; bei „Zufällig passend“ auch
  eine neue Vorlage. Eine eigene Aufgabe behält ihren Text und bekommt nur neue Zahlen.

Die Selbstkontrolle erhält von einer Textaufgabe das Endergebnis (`{=}`), formatiert wie gedruckt
(„8 €“, „15:30 Uhr“). Falsche Antworten der Selbstkontrolle für dieses Ergebnis entstehen aus
nahen Zahlenwerten im selben Format. _Entscheidung des Planers._

### Mitgelieferte Vorlagen

- Etwa 40 Vorlagen, verteilt auf die vier Themen, davon etwa ein Viertel zweischrittig; Spanne
  von Zahlenraum 20 (Klasse 1) bis 1000 und Einmaleins (Klasse 3/4).
- Kurze Sätze in einfacher Sprache, Präsens, Vornamen aus verschiedenen Kulturen, Rollen
  gemischt, keine Marken.
- Die Lehrkraft liest die Texte einmal gegen, bevor der Zweig zusammengeführt wird.
- Liegen als Daten im Erzeuger-Paket (eine Datei), damit sie ohne Code-Kenntnis ergänzt werden
  können.

### Bild als Lösung

- Kachel „Bild als Lösung“ unter Üben → „Lösen & Prüfen“.
- Einstellungen: richtiges Bild und beliebig viele falsche Bilder, ausgewählt aus den Bildern
  des Blatts bzw. der Bildbibliothek (gleicher Weg wie beim Bildfeld).
- **Ohne falsche Bilder** (wie heute): auf dem Arbeitsblatt ein leerer Rahmen (Kinder zeichnen),
  auf dem Lösungsblatt das Bild.
- **Mit falschen Bildern:** alle Bilder in einer Reihe, gemischt (feste Reihenfolge je Feld,
  ändert sich nur beim Würfeln), unter jedem ein Ankreuzkästchen. Auf dem Lösungsblatt ist das
  richtige Kästchen angekreuzt und das Bild in Lösungsfarbe umrandet.
- Seitenverhältnis der Bilder bleibt erhalten.

### Pfeilbild beidseitig

Bei „Beidseitig“ steht unter jedem Vorwärtspfeil „→ +3“ ein Rückwärtspfeil „← −3“ mit der
Umkehraufgabe (+/− und ·/: getauscht). Der Rückwärts-Operator ist vorgegeben oder Lösung genau
wie der Vorwärts-Operator. Gilt auch für vorhandene Blätter mit gesetztem Häkchen. Die
zweite Pfeilzeile passt in die vorhandene Feldgröße (Inhalt wird kleiner, das Feld wächst nicht
und überdeckt nichts darunter). _Entscheidung des Planers._

## Randbedingungen

- Druckgleich zwischen Editor und PDF (gemeinsamer Renderer).
- Die Textaufgabe richtet sich nach dem Stil der Übungen (Klassisch · Freundlich · Bunt) und
  läuft in der Standardgröße beim Einfügen nicht über.
- Touch-Ziele ≥ 44 px, zugängliche Namen.
- Vorhandene Blätter mit einem leeren `wordProblem` (aus Testdaten) dürfen nicht abstürzen.
- Kachel-Vorschau der Textaufgabe wie bei den anderen Übungen.

## Dem Umsetzenden überlassen

- Ausdrucksparser (eigener kleiner Parser, kein `eval`).
- Wie Vorlagen und eigene Fassung im `config` der Aufgabe liegen und welche Zellen `resolved`
  enthält.
- Gestaltung des Eingabebereichs für eigene Aufgaben.
- Größe von Zeichenplatz und Rechenkaro innerhalb der Feldgröße.
