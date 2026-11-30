# Arbeitsauftrag: Browserbasierter Arbeitsblatt-Editor für Grundschulen

Stand: 23.10.2026 · Auftraggeber: Florian Emrich-Förster

Dieses Dokument ist der vollständige Auftrag an den Coding Agenten. Es enthält Ziel, Rahmenbedingungen, Arbeitsschritte in Phasen mit Akzeptanzkriterien und im Anhang das verbindliche Dokumentmodell, die Schrift-Allowlist und eine Feldreferenz.

---

## 1. Ziel

Ein selbst gehostetes, browserbasiertes Werkzeug, mit dem Grundschullehrkräfte Arbeitsblätter gestalten: Papier (PDF), Lösungsblatt, digitales Arbeitsblatt (Tablet/Browser) und Tafelbild. Funktionsumfang im Endausbau mindestens auf dem Niveau des Worksheet Crafter, aber ohne Kopie: eigene Oberfläche, eigene Grafiken, eigene Begriffe, wo sinnvoll.

Zielgeräte: Desktop (Linux, Windows, macOS), iPad und Android-Tablets im Browser. Bedienung muss mit Maus **und** Touch funktionieren.

## 2. Verbindliche Rahmenbedingungen

1. **Sprache:** Oberfläche, Fehlermeldungen und Dokumentation auf Deutsch. Code, Bezeichner und Commit-Messages auf Englisch.
2. **Stack:**
   - Frontend: React + TypeScript + Vite
   - Rich Text: TipTap (ProseMirror)
   - Zustand: Zustand + Immer (Patches für Undo/Redo); Yjs erst in einer späteren Phase
   - Zeichenfläche: absolut positionierte HTML-Elemente für Text, SVG für Formen und Aufgabenfelder, alle Koordinaten in mm (CSS-Einheit `mm`)
   - Backend: Node.js + Fastify, PostgreSQL (Dokumente als `jsonb`), Asset-Dateien im Dateisystem, adressiert per SHA-256
   - PDF: headless Chromium (Playwright) rendert die Druckansicht serverseitig
   - Tests: Vitest (Unit), Playwright (E2E und visuelle Regression)
   - Betrieb: Docker Compose auf einem Ubuntu-Server hinter nginx
3. **Schriften:** Ausschließlich frei lizenzierte Schriften aus der Allowlist (Anhang B). Jede Schrift wird mit ihrer Lizenzdatei ausgeliefert. Keine anderen Schriften, keine Systemschriften-Abhängigkeit im PDF.
4. **Material:** Keine Bilder, Texte oder Sounds aus dem Worksheet Crafter oder anderen proprietären Quellen. Jedes Asset hat Lizenzangaben (Anhang A, `Asset.license`).
5. **Datenschutz:** Keine Tracker, keine externen CDNs zur Laufzeit, alle Schriften und Bibliotheken lokal gebündelt. Schülerdaten nur pseudonym (ab Phase 7).
6. **Dokumentmodell:** Anhang A ist verbindlich. Abweichungen nur nach Rückfrage; Erweiterungen sind erlaubt, wenn sie rückwärtskompatibel sind und dokumentiert werden.
7. **Determinismus:** Alle Generatoren und Zufallseffekte arbeiten mit einem seedbaren PRNG. Gleiches Dokument ergibt immer dasselbe Blatt.

## 3. Arbeitsweise für den Agenten

- Arbeite die Schritte **in Reihenfolge** ab. Beginne einen Schritt erst, wenn die Akzeptanzkriterien des vorherigen erfüllt sind.
- Pro Schritt: kurze Planung, Umsetzung, Tests, Aktualisierung von `docs/` und `CHANGELOG.md`, ein oder mehrere Commits.
- Jeder Generator und jeder Text-Effekt bekommt Unit-Tests mit festen Seeds (Snapshot der erzeugten Zellen).
- Jeder Feldtyp bekommt einen visuellen Regressionstest (Playwright-Screenshot der Druckansicht).
- Bei Unklarheiten, die das Dokumentmodell oder die Bedienung betreffen: nachfragen statt raten. Bei rein technischen Detailfragen: sinnvoll entscheiden und in `docs/entscheidungen.md` festhalten.
- Keine Funktion aus einer späteren Phase vorziehen, außer sie ist Voraussetzung.

---

## 4. Arbeitsschritte

### Phase 0 – Fundament

**0.1 Repository und Werkzeuge**
- Monorepo mit pnpm-Workspaces:
  - `apps/web` (Editor)
  - `apps/server` (API, PDF-Dienst)
  - `packages/model` (Typen, Zod-Schemas, Migrationen)
  - `packages/generators` (Aufgabengeneratoren)
  - `packages/text` (Silben, Text-Effekte)
  - `packages/render` (gemeinsamer Renderer für Editor, PDF, Player)
- ESLint, Prettier, TypeScript strict, Vitest, Playwright, GitHub-Actions-CI (Lint, Typecheck, Tests).
- *Akzeptanz:* `pnpm install && pnpm test && pnpm build` läuft grün; CI läuft auf Push.

**0.2 Dokumentmodell**
- Typen aus Anhang A in `packages/model` umsetzen, dazu Zod-Schemas, ein Beispieldokument (Anhang A.9) und ein Migrationsgerüst (`migrate(doc) → aktuelles schemaVersion`).
- *Akzeptanz:* Das Beispieldokument validiert; ein ungültiges Dokument liefert verständliche Fehler; Migration von Version 1 auf 1 ist ein No-op mit Test.

**0.3 Schriften-Pipeline**
- Schriften aus Anhang B als WOFF2 (Editor) und TTF/OTF (PDF) in `assets/fonts/<id>/` ablegen, jeweils mit Lizenzdatei.
- Registry `FONTS: Record<FontId, { name, files, license, purpose }>` in `packages/model`.
- Skript, das fehlende Lizenzdateien als Fehler meldet.
- *Akzeptanz:* Alle Allowlist-Schriften laden im Editor und erscheinen eingebettet im PDF; der Build bricht ab, wenn einer Schrift die Lizenzdatei fehlt.

**0.4 Betrieb**
- `docker-compose.yml` mit `web`, `server`, `postgres` und `pdf` (Playwright/Chromium), Beispiel-nginx-Konfiguration, `.env.example`.
- Datenbankmigrationen (z. B. mit Kysely oder Drizzle).
- *Akzeptanz:* `docker compose up` startet eine lauffähige Instanz mit leerem Editor.

### Phase 1 – Editor-Kern

**1.1 Seitenansicht**
- Seiten in mm rendern (A4, A5, hoch/quer), Ränder sichtbar, mehrere Seiten untereinander.
- Zoom per Strg+Mausrad, Pinch und Tastatur; „Seite einpassen“.
- *Akzeptanz:* Eine 210 × 297-mm-Seite wird bei 100 % in realer Größe angezeigt (bei korrekter Bildschirm-DPI); Zoom bleibt flüssig bei 50 Feldern.

**1.2 Felder bearbeiten**
- Auswählen (Klick, Rechteck, Strg/Umschalt+Klick, Tab zwischen überlappenden Feldern), Verschieben, Skalieren an Anfassern, Drehen (nur drehbare Typen).
- Pointer Events für Maus, Stift und Touch; Anfasser auf Touch mindestens 44 px.
- *Akzeptanz:* Alle Aktionen funktionieren mit Maus und auf einem iPad (Safari) und einem Android-Tablet (Chrome).

**1.3 Ausrichten und Einrasten (Smart Guides)**

Einrastziele:
- Kanten (links, rechts, oben, unten) anderer Felder der Seite
- Mittelachsen anderer Felder und der Seite
- gleiche Abstände zwischen Feldern, mit mm-Anzeige
- gleiche Breite/Höhe beim Skalieren
- Textgrundlinie der ersten Zeile von Text-, Nummerierungs- und Lineaturfeldern
- Seitenränder und Aufgabenblöcke des Seitenrahmens
- Layoutlinien
- optionales Raster (Standard 5 mm)

Verhalten:
- Schwelle in Bildschirmpixeln: Maus ca. 6 px, Touch ca. 12 px, unabhängig vom Zoom.
- Priorität: Objekte vor Rändern vor Layoutlinien vor Raster; der nächstliegende Kandidat gewinnt.
- Farbige Hilfslinien und Abstandslabels erscheinen nur während des Ziehens.
- Alt (Touch: zweiter Finger) deaktiviert das Einrasten vorübergehend; Umschalt beschränkt auf eine Achse.
- Drehen rastet in 15°-Schritten ein.
- Einstellungen sind Benutzereinstellungen, keine Dokumentdaten.
- *Akzeptanz:* Unit-Tests für die Snap-Berechnung (Kanten, Mitten, Abstände, Grundlinie); E2E-Test, der ein Feld auf gleiche Höhe mit einem anderen zieht und die Koordinaten prüft.

**1.4 Anordnen**
- Ebenen (vor, zurück, ganz vor, ganz zurück, Ebenenliste mit Drag & Drop).
- Gruppen (flach, keine Verschachtelung).
- Ausrichten und Verteilen für Mehrfachauswahl, Größe angleichen.
- Duplizieren, Kopieren und Einfügen (auch seitenübergreifend), Pfeiltasten 1 mm bzw. Umschalt+Pfeil 5 mm.
- Layoutlinien mit Verankerung.
- *Akzeptanz:* Alle Befehle per Menü, Kontextmenü und Tastenkürzel; Tastenkürzel-Übersicht im Hilfe-Dialog.

**1.5 Undo/Redo**
- Über Immer-Patches, mindestens 100 Schritte, gruppiert pro Benutzeraktion (ein Ziehvorgang = ein Schritt).
- *Akzeptanz:* Jede Änderung aus 1.2–1.4 ist rückgängig machbar.

**1.6 Eigenschaften-Panel**
- Zwei Bereiche: „Feld“ (typabhängig) und „Form“ (X, Y, Breite, Höhe, Drehung in mm/Grad, 0,1 mm genau).
- Bei Mehrfachauswahl nur gemeinsame Eigenschaften, Änderung wirkt auf alle.
- *Akzeptanz:* Werte ändern sich live beim Tippen und beim Mausrad über dem Eingabefeld.

**1.7 Speichern, Laden, Konten**
- Einfache Anmeldung (E-Mail + Passwort, optional später LDAP/OIDC), Dokumentliste mit Vorschaubild, Suche nach Titel und Tags.
- Autosave mit Revisionen (`document_revisions`), Rücksprung auf frühere Revision.
- *Akzeptanz:* Nach Neuladen ist der Stand identisch; Revisionen sind auswählbar.

### Phase 2 – Grundfelder und Seitenrahmen

Für jeden Typ: Erstellen aus Werkzeugleiste (Drag & Drop und Klick), Bearbeiten, Eigenschaften, Druckdarstellung. Details in Anhang C.

- **2.1 Textfeld** mit TipTap: Formatierung pro Auswahl, Listen, Einzüge, Zeichen- und Zeilenabstand, Sonderzeichen-Auswahl, automatische Höhe, `*` wird zum Malpunkt, Textfluss in Folgefeld, Zeilennummern, Rahmen.
- **2.2 Sprechblase und Gedankenwolke:** wie Textfeld, mit verschiebbarer Spitze.
- **2.3 Formen:** Linie, Pfeil, Bogen, Rechteck (auch abgerundet), Raute, Ellipse/Kreis, Vieleck, Stern, Bruchkreis; Linienstil und Füllung.
- **2.4 Bild:** Upload (PNG, JPG, SVG, WebP), Asset mit Lizenzangaben, Zuschneiden, Spiegeln, Drehen, Transparenz, Weiß transparent, Graustufen/Umriss, Rahmen.
- **2.5 Tabelle:** Zeilen/Spalten, Zellen markieren, Rahmen pro Linie, Zellhintergrund, Zellen verbinden, gleichmäßig verteilen, Innenabstand.
- **2.6 Nummerierung:** automatische Zählung über Seiten, manuell überschreibbar.
- **2.7 Schreiblineaturen** Klasse 1–4: Lineaturhöhe 100–300 %, Linienverhältnis, Zeilen einfärben, Hauptzeile hervorheben, Schreiblernhaus (Kl. 1–2), Text in Lineatur.
- **2.8 Karofeld:** Kästchengröße, ein Zeichen pro Kästchen, Komma und Klammer als Zusatzzeichen, Lösungsstrich, dicke Ränder, Kästchenfarbe, Darstellungen (Karo, Punkte, Kreise, isometrisch).
- **2.9 Seitenrahmen:** Kopf- und Fußzeile aus Bausteinen (Name, Datum, Klasse, Titel, Seitenzahl, Freitext, Bild, Selbsteinschätzung), Aufgabenblöcke, Punktespalte; auf alle Seiten anwenden.
- **2.10 Seiteneinrichtung:** Format, Ränder, beidseitig, globale Liniendicke, Lösungsfarbe, Stellenwertfarben, Region.
- **2.11 Hinweise für Lehrkräfte** pro Seite (nicht gedruckt).
- *Akzeptanz Phase 2:* Für jeden Typ ein visueller Regressionstest der Druckansicht; Rechtschreibprüfung (Hunspell, de_DE/de_AT/de_CH, eigenes Wörterbuch) in Text, Lineatur, Tabelle und Sprechblase.

### Phase 3 – Aufgaben-Framework und erste Aufgabenfelder

**3.1 Generator-Framework** (`packages/generators`)
- Seedbarer PRNG (z. B. mulberry32/xoshiro).
- Seed-Herleitung: `hash(document.seed, item.id, generator.reseed, variantIndex)`.
- Gemeinsame Bausteine: Zahlenraum, Rechenart, Übergänge (Zehner/Hunderter/Tausender: mit/ohne/beliebig), Ziffernmuster (`x` = beliebige Ziffer, `0` = Null, Länge = Stellenzahl), Null erlaubt, Aufgabentyp (welche Slots `given`/`solution` sind).
- Vertrag je Feldtyp: `generate(config, rng, capacity) → Cell[]` und `validate(config) → Warning[]`.
- *Akzeptanz:* 1000 Läufe je Konfiguration ohne Verstoß gegen die Regeln (Property-Tests); widersprüchliche Konfigurationen liefern Warnungen statt Endlosschleifen (Abbruch nach maximal 10 000 Versuchen).

**3.2 TaskItem-Infrastruktur**
- Generischer Renderer für Zellen nach `slot`, Modusumschaltung generiert/manuell, Zellen direkt editieren (Enter = nächste Zelle, Esc = Feldebene), „Neu würfeln“ (Feld und ganzes Blatt).
- Manueller Modus berechnet fehlende Lösungen automatisch, wo eindeutig.

**3.3 Erste Felder:** Rechenpäckchen, Zahlenmauer, Zahlenhaus (Details Anhang C).

**3.4 Lösungsblatt**
- Renderer-Modus `solution`: alle `role: "solution"`-Zellen und `solution`-Marks in Lösungsfarbe sichtbar.
- *Akzeptanz Phase 3:* Ein Blatt mit den drei Feldern erzeugt reproduzierbar identisches Arbeits- und Lösungsblatt; Generator-Snapshots für feste Seeds.

### Phase 4 – PDF, Vorlagen, Austausch (Abschluss MVP)

- **4.1 PDF-Dienst:** Chromium rendert `/print/:docId?mode=worksheet|solution&variant=n`; Schriften eingebettet, Vektorgrafik, Ränder exakt; Option Beschnittzugabe (3 mm) für Profidruck.
- **4.2 Druckdialog:** Arbeitsblatt, Lösungsblatt oder beides; Anzahl Varianten (A, B, C …), pro Druckauftrag neu würfeln oder stabil.
- **4.3 Vorlagen:** Dokument als Vorlage speichern, Kategorien, Favoriten, Standardvorlage für „Neu“, Geltungsbereich privat oder Schule. Mitgelieferte Startvorlagen: Leeres A4, Mathe-Übungsblatt, Lineaturblatt, Wochenplan, Memory-Karten, Bingo.
- **4.4 Austausch:** Export/Import als `.ablatt` (ZIP mit `document.json` und Assets); Teilen per privatem Link (Lesen + PDF-Download).
- *Akzeptanz Phase 4 (MVP):* Eine Lehrkraft kann auf einem Tablet ein Mathe-Blatt mit Kopfzeile, Text, Bild und drei Aufgabenfeldern gestalten, als PDF mit Lösungsblatt und zwei Varianten drucken und als Vorlage speichern.

### Phase 5 – Sprache und Deutsch

- **5.1 Silbenmodul** (`packages/text`): Sprechsilben in drei Stufen: Dokument-Korrekturen (`document.language.syllableOverrides`), persönliches Wörterbuch, Regelschicht über Hyphenopoly-Mustern. Testkorpus mit mindestens 2000 Wörtern des Grundwortschatzes, darunter Fälle wie „A-mei-se“, „O-ma“, „Ei-er“. Dialog „Silbentrennung korrigieren“ mit `=`-Schreibweise.
- **5.2 Text-Effekte** (nicht-destruktiv, Anhang A.5):
  - Silbenfarben, Silbenbögen, Vokalpunkte
  - Zeichen farbig markieren (Vokale, Umlaute, Konsonanten, erster/letzter Buchstabe, eigene Regeln)
  - Lückentext (alle Modi, zufällig/manuell, Lösungswörter anhängen)
  - Schütteln (Buchstaben, Wortinneres, Wortfolge), Rückwärts, Wörterschlange, Sätze mischen
  - Groß-/Kleinschreibung
  - Spiegeln, Radierer, Nur-Striche (ersetzen die Spezialschriften)
- **5.3 Wortsuchrätsel:** Größe, Schwierigkeit/Richtungen, Wortliste und eigene Themenlisten, Umlautbehandlung, Schreibweise, Suchwörter anfügen, Anfangsbuchstaben hervorheben.
- **5.4 Schüttelwort:** Buchstaben/Gruppen in Motiv oder Liste verteilt.
- *Akzeptanz Phase 5:* Effekte sind kombinierbar, abschaltbar und lassen den Quelltext unverändert; Silbenmodul erreicht ≥ 98 % Treffer auf dem Testkorpus.

### Phase 6 – Weitere Mathematik, Lösungen und Selbstkontrolle

- **6.1 Felder:**
  - Zehner-, Zwanziger- und Hunderterfeld
  - Hundertertafel
  - Zahlenstrahl (inkl. Sprungbögen)
  - Zahlenkette
  - Uhr
  - Schriftliche Verfahren (inkl. Subtraktionsverfahren)
  - Halbschriftliches Rechnen
  - Zerlegungsaufgabe
  - Vergleichsaufgabe
  - Rechentabelle
  - Rechendreieck
  - Pfeilbild
- **6.2 Lösungsfelder:** Textlösung (mit Ablenkern, gleiche Breite pro Seite), Bildlösung.
- **6.3 Selbstkontrolle:** verknüpfte Felder, Motiv, Anzahl Ablenker, neu mischen, automatische Aktualisierung bei neuen Varianten.
- **6.4 Stellenwertfarben** auf alle Zahlen anwenden (Seitenoption).
- *Akzeptanz:* Je Feld Generator-Tests und visueller Regressionstest; Selbstkontrolle bleibt nach „Alles neu würfeln“ korrekt.

### Phase 7 – Digitale Arbeitsblätter und Tafelbild

- **7.1 Player** (`/play/:code`): rendert dasselbe Modell interaktiv, PWA mit Offline-Speicher.
- **7.2 Eingabearten** je Lösungsziel: Drag & Drop aus Lösungsleiste, Tippen, Auswahl; Prüfung pro Seite, begrenzte Versuche.
- **7.3 Assistenz:** größere Ziehobjekte, Lösungen sortiert/zusammengefasst, nur gültige Lösungen, Vorlesen per Web Speech API, Belohnungsanimation, PIN-geschützte Einstellungen.
- **7.4 Audio und Links:** Vorlese-Feld (TTS), eigene Sounds (Upload, Aufnahme im Browser), Link-Feld.
- **7.5 Verteilen:** Kurzcode und QR-Code pro Blatt; QR-Code-Feld für Blätter.
- **7.6 Tafelbild-Modus:** 16:9 bzw. 4:3, Interaktionen je Feld (beweglich, beim Start unsichtbar, Sichtbarkeit per Antippen), Lösungen aufdecken, Varianten-Würfel, Bedienleiste, Vollbild, Zurücksetzen.
- **7.7 Rückmeldung (optional):** pseudonyme Schüler-Codes, Ergebnisse als `submissions` mit Dokumentrevision, Übersicht für die Lehrkraft.
- *Akzeptanz:* Ein Blatt aus Phase 6 ist ohne Änderung digital lösbar; Tafelbild läuft auf einem 4K-Display und auf einem iPad.

### Phase 8 – Endausbau

- **8.1 Restliche Mathe-Felder:**
  - Geobrett (alle Aufgabentypen)
  - Mal-Tabelle mit Summen (Malifant-artig, eigenes Design)
  - Rechenrad
  - Magisches Quadrat
  - Operatorfeld
  - Diagramm (Balken, Säulen, Kreis)
  - Formeleditor (AsciiMath)
- **8.2 Neue Formate** (über den Worksheet Crafter hinaus):
  - Kreuzworträtsel
  - Silbenrätsel
  - Zuordnen per Linie
  - Ankreuzen/Multiple Choice
  - Richtig/Falsch
  - Anlauttabelle
  - Stellenwerttafel
  - Rechengeld
  - Mehrsystemblöcke
  - Piktogramme für Arbeitsaufträge
  - Differenzierungssymbole und Niveau-Varianten
- **8.3 Inhalte:** Textbibliothek mit Filtern (Wortanzahl, Thema, enthaltene Lesewörter), Wörterbuch mit Grundwortschatz und Buchstabenfiltern, Bildbibliothek mit Stilvarianten aus frei lizenzierten Quellen.
- **8.4 Zusammenarbeit:** Schulbibliothek für Vorlagen und Blätter, gemeinsames Bearbeiten (Yjs).
- *Akzeptanz:* jeweils wie in den vorherigen Phasen.

---

## Anhang A – Dokumentmodell (verbindlich)

### A.1 Grundsätze

1. **Ein Modell, vier Ausgaben:** Arbeitsblatt, Lösungsblatt, digitales Blatt und Tafelbild lesen dasselbe Dokument.
2. **Einheiten:** Alle Längen in mm (0,1 mm Auflösung), gemessen vom Inhaltsbereich innerhalb der Ränder; negative Werte erlauben Platzierung im Rand.
3. **Konfiguration und Seed sind die Wahrheit:** Das Ergebnis wird zusätzlich als `resolved` gespeichert, damit Generator-Updates alte Blätter nicht verändern.
4. **Rollen statt eigener Lösungsstruktur:** Jede Zelle ist `given`, `solution` oder `blank`. Lösungsblatt, Selbstkontrolle und digitale Prüfung leiten sich daraus ab.
5. **Text-Effekte sind nicht-destruktiv:** Effekte liegen als Liste am Text; der Quelltext bleibt unverändert.
6. **Material per Referenz:** Bilder, Sounds und Schriften liegen in `assets` mit Lizenz.
7. **Nur Allowlist-Schriften.**
8. **`schemaVersion` mit schrittweisen Migrationen.**

Konventionen: IDs als UUIDv7-Strings, Farben als `#rrggbb` oder Token (`solution`, `placeValue.ones`), Zeitangaben ISO 8601.

### A.2 Dokument und Seiteneinrichtung

```ts
type Id = string;            // UUIDv7
type Mm = number;            // Millimeter, 0,1 mm Auflösung
type Color = string;         // "#rrggbb" oder Token-Name

interface WorksheetDocument {
  schemaVersion: 1;
  id: Id;
  meta: DocumentMeta;
  setup: PageSetup;
  styles: DocumentStyles;
  frames: Record<Id, PageFrame>;     // wiederverwendbare Seitenrahmen
  assets: Record<Id, Asset>;
  pages: Page[];                     // Reihenfolge = Seitenfolge
  groups: Record<Id, Group>;         // flach, keine verschachtelten Gruppen
  seed: number;                      // Basis-Seed des Dokuments
  language: { syllableOverrides: Record<string, string> };   // "Ameise": "A=mei=se"
}

interface DocumentMeta {
  title: string;
  description?: string;
  subject?: "deutsch" | "mathematik" | "sachunterricht" | "englisch" | string;
  grades?: (1 | 2 | 3 | 4)[];
  tags: string[];
  authorId: Id;
  createdAt: string;
  updatedAt: string;
  templateOf?: Id;
}

interface PageSetup {
  output: "paper" | "digital" | "board";
  size: { width: Mm; height: Mm };   // A4 = 210 × 297
  orientation: "portrait" | "landscape";
  margins: { top: Mm; right: Mm; bottom: Mm; left: Mm };
  duplex: boolean;                   // Ränder auf geraden Seiten spiegeln
  boardAspect?: "16:9" | "4:3";
  lineWeight: number;                // Faktor, 1,0 = Standard
  solutionColor: Color | null;       // null = Lösungen nicht einfärben
  placeValueColors: PlaceValueColors | null;
  locale: "de-DE" | "de-AT" | "de-CH" | "en-US";
  handDrawn: boolean;
  grid: { step: Mm; visible: boolean };
}

interface PlaceValueColors { ones: Color; tens: Color; hundreds: Color; thousands: Color }

interface DocumentStyles {
  defaultFont: FontRef;
  defaultFontSize: number;           // pt
  textColor: Color;
}

interface FontRef { family: FontId; weight?: 400 | 700; italic?: boolean }
```

Ein Arbeitsheft für den Profidruck ist kein eigener Ausgabetyp, sondern ein Papier-Dokument plus Exportprofil (Beschnitt).

### A.3 Seiten und Seitenrahmen

```ts
interface Page {
  id: Id;
  frameId?: Id;
  items: Item[];                     // Reihenfolge = Ebenen, hinten → vorne
  guides: LayoutGuide[];
  teacherNote?: RichText;            // wird nie gedruckt
  digital?: { isCoverPage?: boolean };
}

interface LayoutGuide { id: Id; axis: "horizontal" | "vertical"; position: Mm; printable: boolean }

interface PageFrame {
  id: Id;
  name: string;
  header: FrameRow[];
  footer: FrameRow[];
  taskBlocks: number;                // 1 = keine Unterteilung
  pointsColumn: { enabled: boolean; sumInFooter: boolean };
  lines: { id: string; visible: boolean; weight: number; color: Color }[];
  font: FontRef;
  fontSize: number;
}

interface FrameRow { blocks: FrameBlock[] }

type FrameBlock =
  | { kind: "name";  label: string }
  | { kind: "date";  label: string }
  | { kind: "class"; label: string }
  | { kind: "pageNumber"; format: "n" | "n/m" }
  | { kind: "title" }
  | { kind: "text"; content: RichText }
  | { kind: "image"; assetId: Id }
  | { kind: "selfAssessment"; style: "smileys" | "stars" | "traffic" };
```

### A.4 Felder: gemeinsame Basis

```ts
interface ItemBase {
  id: Id;
  x: Mm; y: Mm; width: Mm; height: Mm;
  rotation: number;                  // Grad
  locked: boolean;
  groupId?: Id;
  anchors?: { guideId: Id }[];
  hidden?: { paper?: boolean; digital?: boolean; board?: boolean };
  board?: BoardInteraction;
  differentiation?: "none" | "basic" | "standard" | "advanced";
}

interface BoardInteraction {
  movable: boolean;
  visibleAtStart: boolean;
  toggleOnTap: boolean;
  variants?: { show: boolean; count: number };
}

interface Group { id: Id; memberIds: Id[]; board?: BoardInteraction }

type Item =
  | TextItem | BubbleItem | LinedTextItem | TableItem | NumberingItem
  | ImageItem | ShapeItem | QrItem | ChartItem | FormulaItem
  | GridItem
  | TaskItem
  | SolutionTextItem | SolutionImageItem | SelfCheckItem
  | WordSearchItem | LetterCloudItem
  | AudioItem | LinkItem;
```

Typspezifische Kernfelder (vom Agenten als Interfaces auszuformulieren):

| Typ | Kernfelder |
| --- | --- |
| `text`, `bubble` | `content: RichText`, `effects: TextEffect[]`, `border`, `lineNumbers?`, `flowTo?: Id`; Bubble: `shape: "speech" \| "thought"`, `tail: {x, y}`, `fillBackground` |
| `linedText` | `grade: 1–4`, `lineHeightPercent: 100–300`, `ratio: "auto" \| "1:1:1" \| "1:2:1"`, `rowFill?`, `gapFill?`, `highlightMainRow`, `writingHouse?: "left" \| "right" \| "both"`, `writingHouseStyle?: "color" \| "mono"` – seit Schemaversion 2 ohne Text; Text darauf ist ein `text`-Feld |
| `table` | `rows`, `cols` (mm), `cells[r][c]: { content, fill?, borders, span? }`, `padding` |
| `numbering` | `auto: boolean`, `value?: string` |
| `image` | `assetId`, `crop`, `flip`, `recolor?`, `whiteToTransparent`, `opacity`, `style: "color" \| "bw" \| "outline"`, `border?` |
| `shape` | `kind` (line, arrow, arc, rect, roundRect, diamond, ellipse, polygon, star, pyramid, fractionCircle), `stroke`, `fill: none \| solid \| pattern \| grid`, Formparameter |
| `grid` | `cellWidth`, `cellHeight`, `display: "squares" \| "circles" \| "octagons" \| "dots" \| "iso"`, `cells: GridCell[]` |
| `qr`, `link`, `audio` | `content` / `url` / `speechText` + `lang`, `security`, `soundAssetId` |
| `chart` | `kind: "bar" \| "column" \| "pie"`, `points: {value, label, color}[]`, Achsen, Legende |
| `formula` | `source: string` (AsciiMath), `fontSize` |
| `wordSearch` | `cols`, `rows`, `difficulty`, `words: string[]`, `umlauts`, `case`, `appendWords`, `highlightFirst`, `reseed` |
| `letterCloud` | `text`, `motif`, `highlightFirst`, `colorVariant` |

### A.5 Text

```ts
type RichText = PMDoc;   // ProseMirror-JSON: paragraph, bulletList, orderedList, listItem, hardBreak

type Mark =
  | { type: "bold" } | { type: "italic" } | { type: "underline" }
  | { type: "font"; attrs: FontRef }
  | { type: "size"; attrs: { pt: number } }
  | { type: "color"; attrs: { color: Color } }
  | { type: "spacing"; attrs: { letter: number } }      // em
  | { type: "gap"; attrs: { id: Id; length?: Mm } }    // manuell gesetzte Lücke
  | { type: "solution" };                               // nur auf dem Lösungsblatt sichtbar

type TextEffect =
  | { type: "syllableColors"; palette: Color[]; scope?: Range }
  | { type: "syllableArcs" }
  | { type: "vowelDots" }
  | { type: "highlightChars"; rules: CharRule[] }
  | { type: "cloze"; mode: ClozeMode; placement: "random" | "manual";
      count?: number; minWordLength: number; gapStyle: "line" | "box" | "dots";
      appendSolutions?: { order: "original" | "alpha" | "random"; separator: string } }
  | { type: "shuffle"; mode: "letters" | "inner" | "words"; writeLine: boolean }
  | { type: "reverse"; mode: "all" | "letters" | "words"; writeLine: boolean }
  | { type: "wordSnake"; case: "keep" | "upper" | "lower"; stripPunctuation: boolean }
  | { type: "shuffleSentences" }
  | { type: "case"; to: "upper" | "lower" }
  | { type: "mirror" }
  | { type: "eraser"; strength: number }
  | { type: "strokesOnly" };

type ClozeMode = "word" | "wordStart" | "wordInner" | "wordEnd" | "letter" | "letterGroup" | "punctuation";

interface CharRule {
  match: "vowels" | "umlauts" | "consonants" | "first" | "last" | { chars: string; caseSensitive: boolean };
  position: "any" | "start" | "end";
  color: Color;
}

interface Range { from: number; to: number }
```

- Effekte werden in Listenreihenfolge angewendet.
- Zufällige Effekte ziehen ihren Seed aus `document.seed` + Feld-ID + `reseed`-Zähler am Effekt.
- Silbenauflösung: `document.language.syllableOverrides` → persönliches Wörterbuch → Regelschicht.

### A.6 Aufgabenfelder

```ts
interface TaskItem extends ItemBase {
  type: "task";
  kind: TaskKind;
  mode: "generated" | "manual";
  config: TaskConfig;
  generator: { version: string; reseed: number };   // z. B. "numberWall@1.0.0"
  resolved: Cell[];
  display: TaskDisplay;
  font?: FontRef; fontSize?: number;
}

interface Cell {
  slot: string;                      // z. B. "r0c2", "roof", "ring3", "hand.minute"
  value: string | number | null;
  role: "given" | "solution" | "blank";
  style?: { fill?: Color; border?: "none" | "line" | "box" };
  distractors?: (string | number)[];
}

type TaskKind =
  | "numberWall" | "numberHouse" | "numberTriangle" | "magicSquare"
  | "arrowChain" | "operatorWheel" | "calcWheel" | "decomposition"
  | "operations" | "comparison" | "arithmeticTable" | "multiplicationGrid"
  | "writtenMethod" | "partialWrittenMethod"
  | "numberLine" | "numberChain" | "tenFrame" | "twentyFrame" | "hundredFrame"
  | "hundredChart" | "clock" | "geoboard" | "wordProblem";

interface NumberRange { min: number; max: number }
type Crossing = "with" | "without" | "any";
type DigitPattern = string;          // "x0" = Zehnerzahl
type Operation = "add" | "sub" | "mul" | "div";

interface BaseTaskConfig {
  range: NumberRange;
  taskType: string;                  // welche Slots given/solution sind, je Kind definiert
  allowZero?: boolean;
  patterns?: Record<string, DigitPattern>;
}

interface NumberWallConfig extends BaseTaskConfig { levels: number; operation: "add" | "mul" }

interface OperationsConfig extends BaseTaskConfig {
  operations: Operation[];
  strategy?: "none" | "analogy" | "inverse" | "swap" | "neighbour";
  crossing?: { tens?: Crossing; hundreds?: Crossing; thousands?: Crossing };
  timesTables?: number[];
  remainder?: boolean;
}

interface WrittenMethodConfig extends BaseTaskConfig {
  operation: Operation; operands: number; carry: boolean;
  subtractionMethod?: "complement" | "borrow" | "bavarian";
  remainder?: boolean;
}

interface ClockConfig extends BaseTaskConfig {
  given: "hands" | "text"; restrict: "full" | "half" | "quarter" | "5min" | "any";
  twoTimes: boolean;
}

type TaskConfig = NumberWallConfig | OperationsConfig | WrittenMethodConfig | ClockConfig /* … je Kind */;
```

- **Generator-Vertrag:** `generate(config, rng, capacity) → Cell[]` und `validate(config) → Warning[]`.
- **Seed:** `hash(document.seed, item.id, generator.reseed, variantIndex)`.
- **Varianten-Druck:** Variante *n* wird mit `variantIndex = n` neu berechnet und nicht gespeichert; Variante 0 ist das gespeicherte Blatt.

### A.7 Lösungen, Selbstkontrolle, Ergebnisse

```ts
interface SolutionTextItem extends ItemBase {
  type: "solutionText";
  answer: string;
  accept?: string[];
  distractors: string[];
  frame: "underline" | "box" | "none";
  equalWidthOnPage: boolean;
}

interface SolutionImageItem extends ItemBase {
  type: "solutionImage";
  correctAssetId: Id;
  distractorAssetIds: Id[];
}

interface SelfCheckItem extends ItemBase {
  type: "selfCheck";
  linkedItemIds: Id[];
  motif: "snake" | "car" | "hedgehog" | "rect";
  distractorCount: number;
  reseed: number;
}

// abgeleitet, nicht gespeichert
interface SolutionTarget {
  itemId: Id; slot?: string;
  expected: string | number | { assetId: Id };
  accept?: string[];
  input: "dragDrop" | "typed" | "choice";
}
```

Ergebnisse von Kindern liegen getrennt:

```ts
Submission { documentId, documentRevision, pseudonymId, answers, attempts, completedAt }
```

### A.8 Assets und Speicherung

```ts
interface Asset {
  id: Id;
  kind: "image" | "sound" | "font";
  mime: string;
  hash: string;                      // SHA-256
  variants?: { color?: Id; bw?: Id; outline?: Id };
  meta: { name: string; tags: string[]; widthPx?: number; heightPx?: number; durationMs?: number };
  license: License;
}

interface License {
  spdx: "OFL-1.1" | "CC-BY-3.0" | "CC-BY-4.0" | "CC-BY-SA-4.0" | "CC0-1.0" | "Pixabay" | "own" | string;
  author?: string;
  sourceUrl?: string;
  attributionRequired: boolean;
  attributionText?: string;
}

type FontId =
  | "playwrite-de-va" | "playwrite-de-la" | "playwrite-de-sas" | "playwrite-de-grund"
  | "playwrite-at" | "grundschrift" | "gruschudru-basic" | "fibel-nord"
  | "andika" | "atkinson" | "abeezee" | "opendyslexic";
```

| Tabelle | Inhalt |
| --- | --- |
| `documents` | `id`, `owner_id`, `title`, `output`, `updated_at`, `body jsonb` |
| `document_revisions` | `document_id`, `revision`, `body jsonb`, `created_at` |
| `templates` | wie `documents` + `category`, `scope: private \| school` |
| `assets` | Metadaten und Lizenz; Datei unter `/assets/<hash>` |
| `user_dictionaries` | `user_id`, `syllables jsonb`, `spelling jsonb`, `wordsearch_topics jsonb` |
| `submissions` | siehe A.7 |

Weitere Regeln:
- **Import:** Validierung per Zod; unbekannte Felder werden verworfen, unbekannte Schriften auf die Standardschrift gesetzt.
- **Austausch:** `.ablatt` = ZIP mit `document.json` und Assets.

### A.9 Beispieldokument

```json
{
  "schemaVersion": 1,
  "id": "doc-01",
  "seed": 48211,
  "meta": { "title": "Zahlenmauern bis 20", "subject": "mathematik", "grades": [1],
            "tags": ["Addition"], "authorId": "u-01",
            "createdAt": "2026-10-23T15:00:00Z", "updatedAt": "2026-10-23T15:00:00Z" },
  "language": { "syllableOverrides": {} },
  "setup": { "output": "paper", "size": { "width": 210, "height": 297 },
             "orientation": "portrait", "margins": { "top": 15, "right": 15, "bottom": 15, "left": 15 },
             "duplex": false, "lineWeight": 1, "solutionColor": "solution",
             "placeValueColors": null, "locale": "de-DE", "handDrawn": false,
             "grid": { "step": 5, "visible": false } },
  "styles": { "defaultFont": { "family": "playwrite-de-grund" }, "defaultFontSize": 16, "textColor": "#1a1a1a" },
  "frames": {
    "fr-01": { "id": "fr-01", "name": "Standard",
      "header": [{ "blocks": [{ "kind": "name", "label": "Name:" }, { "kind": "date", "label": "Datum:" }] }],
      "footer": [{ "blocks": [{ "kind": "selfAssessment", "style": "smileys" }] }],
      "taskBlocks": 1, "pointsColumn": { "enabled": false, "sumInFooter": false },
      "lines": [], "font": { "family": "grundschrift" }, "fontSize": 12 }
  },
  "assets": {},
  "groups": {},
  "pages": [{
    "id": "p-01", "frameId": "fr-01", "guides": [],
    "items": [
      { "id": "it-01", "type": "text", "x": 0, "y": 0, "width": 180, "height": 15,
        "rotation": 0, "locked": false,
        "content": { "type": "doc", "content": [{ "type": "paragraph",
          "content": [{ "type": "text", "text": "Zahlenmauern", "marks": [{ "type": "size", "attrs": { "pt": 24 } }] }] }] },
        "effects": [{ "type": "syllableColors", "palette": ["#1f5fbf", "#c0392b"] }] },
      { "id": "it-02", "type": "task", "kind": "numberWall", "mode": "generated",
        "x": 0, "y": 25, "width": 60, "height": 45, "rotation": 0, "locked": false,
        "config": { "range": { "min": 0, "max": 20 }, "taskType": "base", "levels": 3, "operation": "add" },
        "generator": { "version": "numberWall@1.0.0", "reseed": 0 },
        "display": { "cellWidth": 20, "cellHeight": 15 },
        "resolved": [
          { "slot": "r0c0", "value": 3, "role": "given" },
          { "slot": "r0c1", "value": 5, "role": "given" },
          { "slot": "r0c2", "value": 4, "role": "given" },
          { "slot": "r1c0", "value": 8, "role": "solution" },
          { "slot": "r1c1", "value": 9, "role": "solution" },
          { "slot": "r2c0", "value": 17, "role": "solution" }
        ] }
    ]
  }]
}
```

---

## Anhang B – Schrift-Allowlist

Nur diese Schriften werden eingebunden. Vor dem Einbinden die Lizenz an der Originalquelle prüfen und die Lizenzdatei in `assets/fonts/<id>/` ablegen.

| ID | Schrift | Zweck | Lizenz | Prüfstand |
| --- | --- | --- | --- | --- |
| `playwrite-de-va` | Playwrite DE VA (+ Guides) | Vereinfachte Ausgangsschrift | OFL 1.1 | geprüft |
| `playwrite-de-la` | Playwrite DE LA | Lateinische Ausgangsschrift | OFL 1.1 | Familie geprüft |
| `playwrite-de-sas` | Playwrite DE SAS | Schulausgangsschrift | OFL 1.1 | Familie geprüft |
| `playwrite-de-grund` | Playwrite DE Grund | Grundschrift | OFL 1.1 | Familie geprüft |
| `playwrite-at` | Playwrite AT | Österreichische Schulschrift | OFL 1.1 | prüfen |
| `grundschrift` | Grundschrift (Christian Urff) | Druckschrift | CC BY 3.0, Namensnennung | an Originalquelle prüfen |
| `gruschudru-basic` | Gruschudru Basic (Florian Emrich, Annie Olsen) | Grundschul-Druckschrift | SIL OFL 1.1 laut Urheber | OFL.txt mit Copyright beider Urheber beilegen; Schriftdatei vom Auftraggeber |
| `fibel-nord` | Fibel Nord (Peter Wiegel u. a.) | Fibel-Druckschrift | OFL | an Originalquelle prüfen |
| `andika` | Andika (SIL) | Leselernschrift | OFL 1.1 | prüfen |
| `atkinson` | Atkinson Hyperlegible | gut unterscheidbare Druckschrift | OFL 1.1 | prüfen |
| `abeezee` | ABeeZee (Anja Meiners) | kindgerechte Druckschrift | OFL 1.1 | prüfen |
| `opendyslexic` | OpenDyslexic | Option bei Leseschwierigkeiten | OFL 1.1 | geprüft |

- **Namensnennung:** Schriften mit Pflicht zur Namensnennung (CC BY) erscheinen im PDF-Impressum bzw. in den Dokument-Metadaten.
- **Spezialschriften:** Spiegel-, Radierer- und Geheimschrift werden als Text-Effekte umgesetzt, nicht als Schriften.

---

## Anhang C – Feldreferenz (Funktionsumfang je Feld)

Die Einstellungen beschreiben den angestrebten Umfang; Bezeichnungen in der Oberfläche frei wählbar. Gemeinsam für alle Aufgabenfelder:

- Zahlenraum
- Aufgabentyp (was vorgegeben, was Lücke)
- Einschränkungen per Ziffernmuster
- Null erlaubt
- Tafelbild-Varianten (anzeigen, Anzahl)
- manueller Modus mit automatischer Lösungsberechnung
- Schrift für das ganze Feld

### Arithmetik

| Feld | Einstellungen |
| --- | --- |
| Rechenpäckchen | Rechenarten einzeln/gemischt; schöne Päckchen (Analogie, Umkehr, Tausch, Nachbar); Übergänge je Stelle mit/ohne/beliebig; Einmaleins-Reihen; Division mit Rest, Rest 0 vermeiden; Verfeinerung je Operand und Ergebnis; Anzahl aus Feldgröße; Platzhalter-Darstellung (Kasten/Linie) |
| Schriftliche Verfahren | vier Rechenarten; Anzahl Summanden; Übertrag; Subtraktion als Ergänzen, Entbündeln, bayerisches Verfahren; Division mit Rest; Stellenwertköpfe; Karo-Unterlage; Rechenzeichen alle/nur letztes; Lösungsweg automatisch |
| Halbschriftlich | Addition/Subtraktion stellenweise; Übergänge einzeln; zweiten Summanden farbig; Rechenzeichen im Rechenweg vorgeben |
| Zerlegung | Rechnen über 10/100/1000 in Schritten; mehrere Übergänge |
| Vergleich | <, >, optional =; Muster je Seite; gleichmäßige Verteilung |
| Rechentabelle | Operator; Zeilen/Spalten; verdeckte Kopfwerte; Einmaleins-Reihen; Kernaufgaben als Erstfaktor; abgestufte Hintergrundfarbe |
| Textaufgabe | Themen (Sachaufgabe, Rätsel, Zeit, Geld); ein-/mehrschrittig; natürliche oder Kommazahlen; Frage/Rechnung/Antwortsatz einzeln sichtbar oder Lösung; Platz für Zeichnung; Rechenkaro |

### Strukturierte Formate

| Feld | Einstellungen |
| --- | --- |
| Zahlenmauer | Ebenen; Addition (optional Multiplikation); Aufgabentypen (Basis, gemischt, Dach …) |
| Zahlenhaus | Stockwerke; Aufgabentypen (Hälften, Dach) |
| Rechendreieck | Addition oder Multiplikation |
| Magisches Quadrat | 3 × 3 oder 5 × 5 |
| Pfeilbild | einseitig/beidseitig; Anzahl Kästchen; Operatoren eingerahmt |
| Operatorfeld | mit/ohne Zentrum |
| Rechenrad | Ringe, Segmente; Lücken ringweise oder wechselnd |
| Zahlenkette | Schrittweite; Anzahl Glieder; Addition/Multiplikation |
| Mal-Tabelle mit Summen | Faktoren am Rand, Zeilen-/Spaltensummen, Kontrollzahl; drei Schwierigkeitsstufen |

### Zahlvorstellung, Größen, Geometrie

| Feld | Einstellungen |
| --- | --- |
| Zehner-/Zwanziger-/Hunderterfeld | Addition (zwei Farben) oder Subtraktion (durchstreichen); Aufgabentypen Punkte vorgegeben, Aufgabe vorgegeben, gemischt; Farben/Graustufen/eigene; Trennlinien; Zehnerfeld 2 × 5; manuell Punkte setzen, Hunderterfeld in 5er-Schritten |
| Hundertertafel | Ausschnitt; Startwert (auch Tausendertafel); sichtbare Zahlen zufällig/Zeile/Spalte/Diagonale; Kästchen-Muster; Muster frei malen |
| Zahlenstrahl | Schrittweite; Pfeil am Ende; durchgehende Striche; hohe/halbhohe Striche; Kästchen an Strichen; Sprungbögen (neu) |
| Uhr | analog mit Zeitangabe darunter (eine/zwei Uhrzeiten); Zeiger oder Text vorgegeben; Einschränkung volle/halbe/Viertelstunde/5 min; Zeiger einfärben/ausblenden; Ziffern |
| Geobrett | Nagelraster; Aufgaben Spiegelbild ergänzen, Spiegelachse, Drehung, rechte Winkel, Parallelen, Fläche, Umfang, Koordinaten; Gummibänder in Farbe/Füllung |
| Bruchkreis (Form) | 2–50 Segmente, Anzahl gefüllt |

### Sprache

| Feld/Werkzeug | Einstellungen |
| --- | --- |
| Silbenwerkzeuge | Silbenfarben (Palette), Silbenbögen, Vokalpunkte, Trennung korrigieren |
| Zeichen markieren | Vokale, Umlaute, Konsonanten, erster/letzter Buchstabe, drei eigene Regeln |
| Lückentext | Wort, Wortanfang/-inneres/-ende, Buchstabe, Buchstabengruppe, Satzzeichen; zufällig/manuell; Lückenstil und -länge; Lösungswörter anhängen |
| Schütteln/Rückwärts/Schlange | siehe A.5 |
| Wortsuchrätsel | Raster; Richtungen; Wortliste/Themenlisten; Umlaute; Schreibweise; Suchwörter anfügen; Anfangsbuchstaben grau |
| Schüttelwort | Motiv oder Liste; Buchstabengruppen; Anfangsbuchstabe hervorheben |

### Lösungen und Interaktion

| Feld | Einstellungen |
| --- | --- |
| Textlösung | beliebiger einzeiliger Text; alternative Schreibweisen; Ablenker; Rahmen Unterstrich/Kasten/keiner; gleiche Breite pro Seite |
| Bildlösung | richtiges Bild, beliebig viele falsche |
| Selbstkontrolle | verknüpfte Felder; Motiv; Anzahl Ablenker; neu mischen |
| Vorlesen | Text, Sprache; unsichtbare Tippfläche |
| Link | URL, Sicherheitsstufe |
| QR-Code | Text/URL, Rahmen |

---

## Anhang D – Offene Punkte

- Lizenzprüfung der als „prüfen“ markierten Schriften an der Originalquelle.
- Schriftdatei und Lizenzangaben für Gruschudru Basic stellt der Auftraggeber bereit.
- Schweizer Schulschrift: freie Alternative suchen.
- Bildquelle für mitgelieferte Illustrationen (freie Sammlungen, Stilvarianten farbig/SW/Umriss).
- Betriebsmodell: Instanz pro Schule oder zentral für mehrere Schulen.
