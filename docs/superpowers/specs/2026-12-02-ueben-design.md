# Üben: Sortierung, Aussehen, Fehler – Design

## Warum

Die Lehrkraft findet die Bausteine unter „Üben“ schlecht sortiert, teils fehlerhaft und im
Aussehen „bieder“ – sowohl in der Auswahl im Federmäppchen als auch auf dem gedruckten Blatt.
Heute stehen unter „Üben“ sechs Kacheln; 31 Aufgabenarten verstecken sich hinter „Aufgabe“ in
einem Katalog-Dialog, Sprachübungen sind zwischen Kachel und Katalog verteilt.

Dies ist Vorhaben 1 von 3 (danach: fehlende Bausteine laut Schoolcraft-Handbuch, dann
„Handgezeichnet“).

## Ziele

1. **Auswahl A1:** Alle Übungen stehen direkt im Federmäppchen unter „Üben“, nach Themen als
   Reiter; jede Übung ist eine Kachel mit kleiner Vorschau statt Symbol; Suche über alle Themen.
2. **Druckstil:** drei Stile für Übungen auf dem Blatt – **Klassisch** (heute), **Freundlich**
   (B2, Standard für neue Blätter), **Bunt & kräftig** (B3); umschaltbar unter Seiten → Blatt.
3. **Fehler beheben** (Liste unten), so dass jede Übung beim Einfügen sauber und lesbar
   erscheint.

Gebilligte Entwürfe: `docs/superpowers/specs/2026-12-02-ueben-entwuerfe/ueben.html`
(A1 und B2/B3 verbindlich in Aufbau und Wirkung; Maße Skizze).

## Nicht-Ziele

- Neue Bausteine (Textaufgabe, Bild als Lösung, Varianten) – Vorhaben 2.
- „Handgezeichnet“ – Vorhaben 3.
- Interaktive Bausteine (Sprachausgabe, Link, Sound) – bewusst nicht, abgen ist nur für Druck.
- Änderungen an Aufgaben-Generatoren außer zur Behebung der unten genannten Fehler.

## Anti-Ziele

- Ein altes Blatt druckt nach dem Update in einem anderen **Stil**, ohne dass die Lehrkraft
  etwas umstellt. (Die Fehlerbehebungen unten gelten dagegen für alle Blätter – sie reparieren
  Kaputtes; _Entscheidung des Planers_.)
- Eine Übung oder Variante ist danach schwerer zu finden als heute.
- Der Stil „Freundlich“ verliert auf einem Schwarzweiß-Kopierer Lesbarkeit.

## Entscheidungen

### Themen und Zuordnung (A1)

Reiter in dieser Reihenfolge, je Übung eine Kachel (Name wie heute im Katalog):

| Thema              | Übungen                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rechnen            | Rechenpäckchen, Schriftliches Rechnen, Halbschriftliches Rechnen, Zerlegungsaufgabe, Vergleichsaufgabe                                            |
| Rechenmuster       | Zahlenmauer, Zahlenhaus, Rechendreieck, Pfeilbild, Zahlenkette, Rechentabelle, Magisches Quadrat, Operatorfeld, Rechenrad, Mal-Tabelle mit Summen |
| Zahlen & Mengen    | Zehnerfeld, Zwanzigerfeld, Hunderterfeld, Hundertertafel, Zahlenstrahl, Stellenwerttafel, Mehrsystemblöcke                                        |
| Größen & Geometrie | Uhr, Rechengeld, Geobrett                                                                                                                         |
| Sprache & Rätsel   | Wortsuche, Schüttelwort, Kreuzworträtsel, Silbenrätsel, Anlauttabelle                                                                             |
| Lösen & Prüfen     | Richtig/Falsch, Ankreuzen, Zuordnen, Textlösung, Selbstkontrolle, Nummer                                                                          |
| Fertiges           | Bibliothek, Vorlage einfügen                                                                                                                      |

- Jede Aufgabenart ist eine eigene Kachel (kein Zwischenschritt über den Katalog). Ein Klick
  fügt mit den Standardeinstellungen ein, Ziehen aufs Blatt geht wie bei anderen Kacheln.
- Die Vorschau zeigt die echte Übung in klein (Rendering mit festem Seed), nicht ein Symbol.
- Der Katalog-Dialog für Aufgaben bleibt erhalten für „Aufgabenart ändern“ in den
  Einstellungen; zum Einfügen wird er nicht mehr gebraucht. Die Sammelkachel „Aufgabe“
  entfällt; der Befehl „Aufgabe“ (Rechtsklick-Menü, öffnet den Katalog) bleibt
  (_Entscheidung des Planers_). Formen- und Raster-Kataloge
  (Gestalten/Schreiben) bleiben wie sie sind.
- Die Suche im Federmäppchen findet jede Übung direkt (heute schon für Aufgabenarten).

### Druckstil (B1–B3)

- Neues Blattmerkmal `setup.taskStyle: 'classic' | 'friendly' | 'colorful'`, optional.
  **Fehlt es (alte Blätter), gilt `classic`** – alte Blätter drucken unverändert.
  Neue Blätter (Fabrik, Vorlagen beim Anlegen) bekommen `friendly`. Keine neue
  Schemaversion (optionales Feld).
- Umschalten unter Seiten → Blatt als Auswahl „Stil der Übungen: Klassisch · Freundlich · Bunt“.
- **Freundlich:** abgerundete Kästen (Radius ~1 mm), Linien warmes Dunkelgrau, etwas
  kräftiger als heute, vorgegebene Werte/Zellen auf zartem Grund (#f3eee6), etwas mehr
  Abstand. Muss schwarzweiß gedruckt klar lesbar bleiben (Grund hell genug, Linien dunkel genug).
- **Bunt & kräftig:** wie Freundlich, zusätzlich Pastellflächen für Strukturelemente (z. B.
  Mauersteine, Kästchen von Richtig/Falsch), dickere Linien, fettere Ziffern.
  _Entscheidung des Planers:_ **keine** größere Schrift und kein zusätzlicher Abstand, der die
  Feldgröße sprengt – Stile ändern nur Linien, Rundungen, Flächen und Schriftstärke innerhalb
  der vorhandenen Feldmaße (nichts läuft über, Felder werden nicht verändert).
- Die Pastelltöne für „Bunt“ sind die zarten Töne der Farbwelt Pastell-Bunt (Koralle, Mint,
  Sonnengelb, Himmelblau, Flieder als helle Flächen), fest im Renderer hinterlegt.
- _Zusammenspiel (Entscheidung des Planers):_ `lineWeight` wirkt in allen Stilen als Faktor auf
  die Linienstärke. Stellenwertfarben (`placeValueColors`) haben Vorrang vor den Pastellflächen
  von „Bunt“; die Lösungsfarbe (`solutionColor`) bleibt unverändert.
- _Welche Blätter `friendly` bekommen (Entscheidung des Planers):_ neue leere Blätter und Blätter
  aus mitgelieferten Startvorlagen. Eigene gespeicherte Vorlagen behalten ihren Stil (alte ohne
  Angabe: Klassisch). „Vorlage einfügen“ übernimmt den Stil des Zielblatts.
- Der Stil wirkt auf alle Übungsfelder (Aufgaben, Wortsuche, Schüttelwort, Kreuzworträtsel,
  Silbenrätsel, Anlauttabelle, Selbstkontrolle, Textlösung) und gleichermaßen im Editor, im
  Druck/PDF, im Lösungsblatt und im Tafelbild. Text-, Bild-, Formen-, Tabellen- und
  Lineaturfelder bleiben unberührt.

### Fehler, die behoben werden

Beim Einfügen jeder Übung mit Standardeinstellungen gesehen:

1. Mehrsystemblöcke: zeichnen große leere Quadrate statt Hunderterplatten/Zehnerstangen/
   Einerwürfel und ragen über das Blatt.
2. Halbschriftliches Rechnen: Nummerierung der Zwischenschritte links abgeschnitten.
3. Silbenrätsel: Nummerierung links abgeschnitten, Schreiblinien laufen über den rechten Rand.
4. Richtig/Falsch, Ankreuzen: Kästchen und Text berühren sich, zu eng.
5. Rechengeld: Münz-/Scheinbeschriftungen überlappen.
6. Hunderterfeld: die Rechnung überlappt das Raster.
7. Zahlenstrahl: läuft bis an den rechten Feldrand, letzte Beschriftung abgeschnitten.
8. Kreuzworträtsel: es fehlen die Hinweise (Fragen) zu den Wörtern.
9. Zehnerfeld und Uhr: Standardgröße beim Einfügen viel zu klein.
10. Selbstkontrolle und Textlösung: zeigen nur leere Platzhalter ohne Hinweis, was zu tun ist
    (Editor-Hinweis im Feld, nicht im Druck).
11. Schüttelwort: Buchstaben wirken zufällig verstreut und klein; Standarddarstellung soll
    sofort als „Wolke“ erkennbar sein.

Für jeden Fehler gibt es einen Test, der ihn vorher zeigt.

_Entscheidungen des Planers zu den Fehlern:_

- Alle Behebungen gelten auch für vorhandene Blätter (sie waren fehlerhaft).
- Schüttelwort (#11): Lesbarkeit (Größe, Abstände) wird für alle besser; nur **neu eingefügte**
  Schüttelwörter starten in der Darstellung „Wolke“, vorhandene behalten ihre Darstellung.
- Kreuzworträtsel (#8): Unter dem Gitter steht eine nummerierte Hinweisliste „Waagerecht /
  Senkrecht“. Jedes Wort bekommt ein optionales Hinweisfeld in den Einstellungen; ohne
  eigenen Hinweis steht dort eine Schreiblinie zum Selbstausfüllen. Gilt auch für vorhandene
  Kreuzworträtsel.

## Randbedingungen

- Alle Übungen bleiben druckgleich zwischen Editor und PDF (gemeinsamer Renderer in
  `packages/render`).
- Touch-Ziele ≥ 44 px, zugängliche Namen; Farbwelt Pastell-Bunt in der Oberfläche.
- iPad-Leistung: Vorschauen im Federmäppchen werden einmal erzeugt und zwischengespeichert,
  nicht bei jedem Öffnen neu.

## Dem Umsetzenden überlassen

- Umsetzung der Stile (z. B. CSS-Variablen am Blatt, die Kästen, SVG-Linien und Flächen nutzen).
- Wie die Kachel-Vorschauen erzeugt werden (klein gerenderte Felder oder vorab erzeugte SVGs).
- Genaue Pastellzuordnung in „Bunt“, Radien, Strichstärken.
