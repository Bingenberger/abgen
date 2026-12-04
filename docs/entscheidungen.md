# Technische Entscheidungen

Rein technische Detailfragen werden hier festgehalten (Arbeitsauftrag, Abschnitt 3).
Fragen zum Dokumentmodell oder zur Bedienung gehen stattdessen an den Auftraggeber.

## Phase 0

### E1 – pnpm 12 mit `allowBuilds`

`pnpm-workspace.yaml` erlaubt Build-Skripte über `allowBuilds` (pnpm 12) statt über das
ältere `onlyBuiltDependencies`. Zugelassen ist nur `esbuild`, das seine Binärdatei nachlädt.

### E2 – TypeScript 6.0 statt 7.0

`typescript-eslint` unterstützt derzeit nur TypeScript `< 6.1`. Deshalb ist TS auf `~6.0.3`
festgelegt; ein Wechsel auf TS 7 erfolgt, sobald die Lint-Kette folgt.

### E3 – Zod-Schemas sind die Quelle der Wahrheit

Die Typen aus Anhang A sind als Zod-Schemas formuliert, die TS-Typen entstehen daraus per
`z.infer` und tragen die Namen aus Anhang A (`WorksheetDocument`, `TaskItem`, …). So können
Typ und Validierung nicht auseinanderlaufen. Für die rekursiven ProseMirror-Knoten sind die
Typen von Hand geschrieben (`PMDoc`, `PMNode`) und mit `z.lazy` abgebildet.

### E4 – IDs

`Id` prüft nur „nicht leerer String“. UUIDv7 erzeugt `newId()`; kurze IDs wie `doc-01` aus
dem Beispieldokument bleiben gültig.

### E5 – Millimeter werden beim Parsen auf 0,1 mm gerundet

`mmSchema` rundet (`roundMm`), damit die Auflösung aus Anhang A.1 im Modell garantiert ist,
auch wenn der Editor Zwischenwerte liefert.

### E6 – Farben als geprüfter String

`Color` bleibt `string` (wie in Anhang A) mit Prüfung auf `#rrggbb` oder ein bekanntes Token.
Die Prüfung liefert eine deutsche Meldung statt der Zod-Standardmeldung einer Union.

### E7 – Referenzprüfung getrennt vom Strukturschema

`safeParseDocument()` prüft erst die Struktur (Zod), dann Referenzen (`checkReferences`):
Seitenrahmen, Gruppen, Assets, Verankerungen, Textfluss und doppelte Feld-IDs. Beide Wege
liefern Probleme in derselben Form (`{ path, message }`) auf Deutsch.

### E8 – Vitest je Paket, Playwright im Wurzelverzeichnis

`pnpm test` ruft `vitest run` in jedem Paket auf (`pnpm -r --if-present test`), die E2E-Tests
liegen zentral in `e2e/` mit einem Projekt je Zielgerät (Desktop, iPad, Android-Tablet).
Visuelle Regressionstests laufen in der CI nur auf Chromium, weil Screenshot-Referenzen
plattformabhängig sind.

### E9 – Lint ohne Typinformation

ESLint nutzt `typescript-eslint` in der Variante ohne Typprüfung; die Typen prüft `tsc`
(`pnpm typecheck`). Das hält den Lint-Lauf schnell und die Konfiguration einfach.

### E10 – Drizzle für Datenbank und Migrationen

Gewählt wegen `jsonb`-Unterstützung und versionierter SQL-Migrationen in `apps/server/drizzle/`.
Der Server spielt sie beim Start ein (`RUN_MIGRATIONS=1`), lokal über `pnpm db:migrate`.

### E11 – Schriften werden aus der Quelle geladen, WOFF2 lokal erzeugt

`scripts/fetch-fonts.mjs` lädt TTF/OTF samt Lizenzdatei von der Originalquelle und erzeugt
WOFF2 mit `wawoff2` (reines JavaScript, keine Systemabhängigkeit). `scripts/check-fonts.mjs`
bricht den Build ab, wenn eine Lizenzdatei oder eine Schriftdatei fehlt oder eine Schrift
außerhalb der Allowlist liegt.

### E12 – Schriften mit Status `pending`

Schriften, deren Datei oder Lizenz noch zu klären ist (Anhang D), stehen mit
`status: "pending"` und einem Grund in der Registry. Sie erscheinen nicht in der
Schriftauswahl, blockieren aber den Build nicht. Dadurch bleibt `pnpm build` grün und die
offenen Punkte bleiben sichtbar (Oberfläche: „Noch nicht eingebunden“).

### E13 – Ein Server-Image, zwei Container

API und PDF-Dienst stammen aus `apps/server` (so vorgegeben in 0.1), laufen aber als zwei
Container: `server` auf Node, `pdf` auf dem Playwright-Image mit Chromium. Der `web`-Container
liefert den gebauten Editor über nginx aus und leitet `/api` an `server` weiter; davor steht
der nginx des Servers (`nginx/abgen.conf.example`).

### E14 – Container enthalten noch die Entwicklungsabhängigkeiten

Die Images bauen den Monorepo-Stand und behalten `node_modules` vollständig. Das ist einfach
und zuverlässig; ein schlankeres Laufzeit-Image (`pnpm deploy --prod`) ist für später
vorgemerkt.

---

# Vorgaben des Auftraggebers

Antworten auf die Rückfragen aus `docs/phase-0-abschluss.md`, festgehalten am 24.10.2026.

### V1 – Eine Instanz pro Schule

Jede Schule erhält eine eigene Instanz (eigene Datenbank, eigener Asset-Speicher). Es gibt
keine Mandantentrennung im Datenmodell: alle Konten einer Instanz gehören zu einer Schule.
Folgen für Phase 1.7 und später:

- Keine `school_id`-Spalten; `templates.scope = "school"` bedeutet „für alle Konten dieser
  Instanz sichtbar“, `"private"` nur für die eigene Lehrkraft.
- Gemeinsame Vorlagen und Assets brauchen keine schulübergreifende Rechteprüfung.
- Betrieb und Sicherungen erfolgen je Instanz (`docker compose`, Volumes `postgres` und
  `assets`).

### V2 – Anmeldung mit E-Mail und Passwort

Für Phase 1.7 genügt E-Mail plus Passwort. LDAP/OIDC ist nicht vorgesehen; der Haken im
Auftrag („optional später“) bleibt offen, ohne Vorarbeit. Umsetzung in Phase 1.7:

- Passwörter mit Argon2id gehasht (`users.password_hash` liegt bereits im Schema).
- Sitzung über ein `httpOnly`-Cookie, keine Tokens im Browser-Speicher.
- Keine externe Anmeldung, kein Tracker (Rahmenbedingung 5).

### V3 – Schweizer Schulschrift zurückgestellt

Die Suche nach einer freien schweizerischen Schulschrift entfällt vorerst. `locale: "de-CH"`
bleibt im Modell; als Schrift stehen den Schweizer Nutzern bis dahin die übrigen
Allowlist-Schriften zur Verfügung.

## Phase 1

### E15 – Argon2id über `@node-rs/argon2`

Passwörter werden mit Argon2id gehasht (19 MiB, zwei Durchgänge, Parallelität 1 – OWASP-Empfehlung).
`@node-rs/argon2` bringt vorgebaute Binärdateien mit, braucht also keinen Compiler im Container.

### E16 – Sitzung als Cookie, Token nur gehasht gespeichert

Im `httpOnly`-Cookie `abgen_session` liegt ein Zufallstoken, in der Tabelle `sessions` nur sein
SHA-256. Damit ist aus der Datenbank kein gültiges Cookie ableitbar. Laufzeit 30 Tage,
`sameSite=lax`, `secure` über `COOKIE_SECURE` (im Betrieb hinter nginx: `true`).

### E17 – Speicher hinter einer Schnittstelle

`DocumentRepository` und `UserRepository` haben zwei Umsetzungen: PostgreSQL (Betrieb) und
Arbeitsspeicher (`STORAGE=memory`). Damit laufen die Server- und E2E-Tests ohne Datenbank;
die CI braucht keinen Postgres-Dienst. Integrationstests gegen echtes PostgreSQL sind für
eine spätere Phase vorgemerkt.

### E18 – Vorschaubild als SVG vom Server

Die Dokumentliste zeigt ein schematisches Vorschaubild, das `pagePreviewSvg()` aus
`packages/render` aus dem Dokumentmodell erzeugt. Das vermeidet eine Rasterung im Browser und
kommt ohne den PDF-Dienst aus; ein echtes Vorschau-PDF kann ab Phase 4 folgen.

### E19 – Zoom-Kürzel auf den Zifferntasten

Browser fangen `Strg`+`+`/`-`/`0`/`9` für ihren eigenen Zoom ab. Die Oberfläche zeigt deshalb
`+`, `-`, `0` und `9` ohne Strg als Kürzel; die Strg-Varianten bleiben als Alias erhalten.

### E20 – Tastatur-Zuhörer nur einmal registrieren

`useKeyboardShortcuts` hält seine Optionen in einer Ref und registriert `keydown` genau einmal.
Beim Neuanmelden nach jedem Rendern gingen Tastendrücke verloren, die während eines
Ziehvorgangs eintrafen.

### E21 – Platzhalter-Feld als Voraussetzung

Zum Erproben von Auswahl, Verschieben, Einrasten und Anordnen braucht der Editor Felder, die
eigentlichen Feldwerkzeuge entstehen aber erst in Phase 2. „Feld einfügen“ legt deshalb
vorläufig eine rechteckige Form an (`shape`/`rect`).

### E22 – Mehrfachauswahl skaliert in ihrer Hülle

Beim Ziehen an einem Anfasser mit mehreren ausgewählten Feldern behalten alle Felder ihre
relative Lage und Größe innerhalb der Hülle. Gedreht wird nur bei Einzelauswahl.

### E23 – `jsonb` behält die Schlüsselreihenfolge nicht

PostgreSQL speichert Dokumente als `jsonb` und sortiert dabei die Schlüssel um. „Nach dem
Neuladen identisch“ ist deshalb inhaltlich gemeint (tiefe Gleichheit), nicht zeichengleich.
Gegen die laufende Instanz geprüft: Beispieldokument aus Anhang A.9 nach Speichern und Laden
tief gleich.

### E24 – Prüfbare Zustände im Markup

Der Editor-Container trägt `data-history`, `data-redo` und `data-selection`, die Kopfzeile
`data-testid="save-state"`, die Ecken unten `data-testid="zoom"`, `data-testid="snap-state"`
und `data-testid="page-indicator"`. Damit prüfen
die E2E-Tests Zustände, die sonst nur im Store liegen, ohne den Store global zu öffnen.

### E25 – Pinch-Zoom gegen Auswahlrechteck

Der erste Finger auf dem leeren Blatt beginnt ein Auswahlrechteck. Kommt ein zweiter Finger
hinzu, verwirft `usePinchZoom` das Rechteck und übernimmt als Zoom-Geste. Liegt dagegen ein
Feld unter dem ersten Finger (Verschieben, Skalieren, Drehen), bleibt der zweite Finger das
„Einrasten aus“ aus Phase 1.3.

### V4 – Formen bleiben ein dauerhaftes Werkzeug

Das schlichte Rechteck aus Phase 1 verschwindet nicht, sondern wächst in Phase 2.3 zum
Formwerkzeug (Linie, Pfeil, Bogen, Rechteck und abgerundetes Rechteck, Raute, Ellipse/Kreis,
Vieleck, Stern, Bruchkreis mit Linienstil und Füllung). „Feld einfügen“ heißt dort „Form“ und
bekommt eine Formauswahl; der Platzhalter-Charakter aus E21 entfällt damit.

### V5 – Kontoverwaltung durch die betreuende Person

Die Person, die die Instanz betreut, legt Konten an und setzt Passwörter zurück. Daraus folgt
für die Umsetzung (noch offen, Vorschlag für Phase 2):

- Rolle am Konto (`users.role`: `admin` | `teacher`); das erste Konto einer Instanz ist
  `admin`, weitere Konten legt eine Administratorin an.
- Oberfläche „Konten“ (nur für `admin`): Liste, Konto anlegen, Namen und E-Mail ändern,
  Passwort zurücksetzen, Konto deaktivieren.
- Beim Zurücksetzen vergibt die Administratorin ein Einmal-Passwort; das Konto muss es bei der
  nächsten Anmeldung ändern (`users.must_change_password`). Zurücksetzen beendet alle
  Sitzungen des Kontos.
- `ALLOW_REGISTRATION` bleibt als Schalter für Instanzen, die Selbstregistrierung wollen,
  steht aber künftig auf `false`.

### E26 – `packages/render` enthält die React-Komponenten der Felder

Der gemeinsame Renderer aus Anhang A.1 ist als React-Komponenten umgesetzt (`FieldContent`,
`PageView`, `PageFrameView`) und wird von Editor, Druckansicht und später vom PDF-Dienst und
dem Player genutzt. So steht im Druck dasselbe wie im Editor. React ist dort eine
Peer-Abhängigkeit; reine Rechenfunktionen (Geometrie, Snap, Vorschau) bleiben ohne React.

### E27 – Seitenrahmen liegt im Inhaltsbereich

Kopf- und Fußzeile, Trennlinien der Aufgabenblöcke und die Punktespalte werden im
Inhaltsbereich gezeichnet, nicht in den Rändern. Dadurch teilen Felder und Rahmen dieselben
Koordinaten, und das Einrasten an Aufgabenblöcken (Phase 1.3) passt zum Gezeichneten.

### E28 – Messen statt Schätzen bei Grundlinien

Zeilennummern und die Grundlinie der Lineatur werden im Browser gemessen (Bereichsrechtecke
bzw. ein unsichtbares Zeichen auf der Grundlinie). Schätzungen aus Schriftgrößen gehen bei
Schriften mit ungewöhnlichen Maßen daneben; gemessen stimmt es für jede Allowlist-Schrift.
Editor und Druck messen gleich, weil beide im Browser zeichnen.

### E29 – Textfluss über den Versatz des Folgefelds

Ein Folgefeld (`flowTo`) zeigt denselben Text, nach oben versetzt um die Innenhöhe der
vorherigen Felder der Kette. Das kommt ohne Teilen des Textes aus und ist deterministisch;
Voraussetzung ist gleiche Breite und Schrift in der Kette. Ein echter Umbruch über Felder
hinweg bleibt für später vorgemerkt.

### E30 – Wörterbücher für die Rechtschreibprüfung (GPL)

Die Hunspell-Wörterbücher stammen aus igerman98 (npm: `dictionary-de`, `-at`, `-ch`) und
stehen unter GPL-2.0 oder GPL-3.0. Sie liegen unverändert in `assets/dictionaries/<locale>/`
samt Lizenzdatei und werden zur Laufzeit nachgeladen, nicht in das Programm gebündelt – es
handelt sich also um beigefügte Daten, nicht um abgeleiteten Code. **Rückfrage an den
Auftraggeber:** igerman98 wird auch unter der OASIS-Lizenz angeboten; falls die GPL im
Schulbetrieb stört, lässt sich diese Variante an der Originalquelle beziehen.
`nspell` (Prüfung) steht unter MIT.

### E31 – Markierte Zellen sind Oberflächenzustand

Welche Tabellenzellen markiert sind, steht im Auswahl-Store, nicht im Dokument. Gespeichert
werden nur die Wirkungen (Rahmen, Hintergrund, Verbund).

### V6 – Wörterbücher bleiben vorerst in der GPL-Variante

Die Hunspell-Wörterbücher (igerman98, GPL-2.0 oder GPL-3.0) bleiben wie eingebunden: als
unveränderte Daten neben dem Programm, zur Laufzeit geladen, mit Lizenzdatei im Verzeichnis
(siehe E30). Die OASIS-Variante wird vorerst nicht beschafft; falls die GPL später stört,
genügt ein Austausch der Dateien in `assets/dictionaries/` – der Code bleibt gleich.

### V7 – Lineaturschrift füllt das Mittelband

Ohne eigene Schriftgröße wird die Schrift einer Lineatur so skaliert, dass die
Kleinbuchstaben das Mittelband ausfüllen (wie im Schulheft). Eine am Feld gesetzte
Schriftgröße hat weiterhin Vorrang.

## Phase 3

### E32 – Seed je Aufgabe aus vier Teilen

Der Zufall einer Aufgabe hängt an `hash(document.seed, item.id, generator.reseed, variantIndex)`
(Arbeitsauftrag 3.1). Als Generator dient sfc32, der Seed wird mit xmur3 gestreut. Folgen:

- Dasselbe Dokument ergibt immer dieselben Zahlen – auch nach dem Neuladen und im PDF-Dienst.
- „Neu würfeln“ erhöht nur `generator.reseed` des einen Feldes; alle anderen Felder bleiben,
  wie sie waren. „Blatt neu würfeln“ macht das für jedes Aufgabenfeld.
- Varianten (`variantIndex`) brauchen keine zweite Speicherung: dasselbe Feld liefert mit
  Variante 1 ein anderes, aber ebenso reproduzierbares Päckchen.

### E33 – Ein Register statt Vererbung

Jede Aufgabenart meldet sich mit `generate(config, rng, capacity)` und `validate(config)` an
einem Register an (`registerBuiltInGenerators()`). Der Editor kennt nur `generateTask()`.
Neue Aufgabenarten der Phasen 5 und 6 kommen dadurch ohne Änderung an Editor, Renderer oder
Modell dazu.

### E34 – Abbruch statt Endlosschleife

`attempt()` zieht höchstens 10 000-mal; danach wirft es `ImpossibleConfiguration`.
`generateTask()` fängt das und gibt eine Warnung zurück, die im Eigenschaften-Panel steht
(„Mit diesen Vorgaben lässt sich keine Aufgabe bilden.“). Das Feld bleibt leer, der Editor
hängt nicht.

### E35 – Von Hand getippte Zellen haben Vorrang

Im Modus „von Hand“ merkt sich der Editor, welche Zellen die Lehrkraft selbst beschrieben hat.
Vor jedem Nachrechnen werden alle übrigen Lösungszellen geleert und anschließend neu bestimmt.
Sonst blieben alte Zwischenergebnisse stehen, wenn eine Vorgabe geändert wird.

### E36 – Kästchen je Aufgabenart

In Zahlenmauer und Zahlenhaus bekommt jede Zelle einen Rahmen, auch die vorgegebenen Zahlen –
so sieht die Mauer wie eine Mauer aus. Im Rechenpäckchen wird nur die gesuchte Zahl eingerahmt.
Einzelne Zellen können über `cell.style.border` davon abweichen (Anhang A.6).

## Phase 4

### E37 – Der PDF-Dienst bekommt einen Token, keine Sitzung

Chromium läuft in einem eigenen Container ohne Konto. Für jeden Druckauftrag legt die API
einen Token in `shares` ab (Art `render`, fünf Minuten gültig) und hängt ihn an die Adresse
der Druckansicht. Nach dem Druck wird er gelöscht. Vorteile:

- Der PDF-Container braucht keine Zugangsdaten und keinen Datenbankzugriff auf Dokumente.
- Derselbe Weg trägt den Freigabe-Link aus 4.4: `GET /api/documents/:id?token=…`.
- Ein verlorener Token taugt nur für genau ein Blatt und nur für kurze Zeit.

### E38 – Varianten entstehen in der Druckansicht, nicht im PDF-Dienst

Ein Druckauftrag mit mehreren Varianten wird als **eine** HTML-Seite gerendert: Die
Druckansicht hängt die Blätter aller Varianten hintereinander, Chromium druckt sie in einem
Durchgang. So braucht es keine Bibliothek zum Zusammenfügen von PDF-Dateien und keine
mehrfachen Browserläufe. Die Zahlen je Variante liefert `variantDocument()`.

### E39 – „Neu würfeln“ beim Drucken ändert das Dokument nicht

Wird im Druckdialog „neu würfeln“ gewählt, bekommt der Auftrag einen Auftrags-Seed, der in
den Dokument-Seed gestreut wird. Das gedruckte Blatt weicht damit vom gespeicherten ab – das
Dokument selbst bleibt unverändert, der nächste Ausdruck ohne Haken sieht wieder aus wie im
Editor.

### E40 – Startvorlagen liegen im Code, nicht in der Datenbank

Die sechs mitgelieferten Vorlagen (`packages/model/src/starters.ts`) werden bei jeder
Anfrage gebaut. Sie brauchen damit keine Migration, wachsen mit Aktualisierungen mit und
können in keiner Instanz versehentlich gelöscht werden. Eigene Vorlagen liegen weiterhin in
`templates`; Favoriten und Standardvorlage verweisen über eine Textkennung auf beides.

### E41 – `.ablatt` ist ein ZIP mit Prüfsumme

Das Austauschformat enthält `manifest.json`, `document.json` und die Bilder unter ihrem
SHA-256. Beim Einlesen wird jede Datei gegen ihren Hash geprüft, bevor sie gespeichert wird;
schon vorhandene Dateien werden wiederverwendet (gleicher Hash = gleiche Datei). Gepackt
wird mit `fflate` (MIT) – klein und ohne native Abhängigkeiten.

## Phase 5

### E42 – Silben in drei Schichten, Muster aus `hyphen`

Die Sprechsilben entstehen in der Reihenfolge aus Anhang A.5: Korrektur im Dokument →
persönliches Wörterbuch → Regelschicht. Die Regelschicht setzt auf den TeX-Trennmustern
`de-1996` auf – denselben Mustern, die Hyphenopoly verwendet, hier über das Paket `hyphen`
(ISC). Gründe:

- Die Muster sind im Paket enthalten und werden synchron ausgewertet: kein Nachladen zur
  Laufzeit, kein WebAssembly, keine externe Adresse (Rahmenbedingung 5).
- Die Muster trennen nach Schreibsilben („Amei-se“); die Regelschicht ergänzt die
  Sprechsilben („A-mei-se“, „O-ma“, „Ei-er“), hält Anlautgruppen zusammen („A-pril“),
  lässt „ck“ bei der folgenden Silbe („Zu-cker“) und trennt „gn“ im Wortinneren
  („Mag-net“).
- Eine kurze Ausnahmeliste im Code fängt das unbetonte „-ie“ ab („Fa-mi-li-e“ gegenüber
  „Bat-te-rie“).

### E43 – Effekte liefern Abschnitte, keinen neuen Text

`applyTextEffects()` gibt Abschnitte (`Segment[]`) zurück: Text plus Darstellung (Farbe,
Silbenbogen, Vokalpunkt, Lücke, Umriss, Deckkraft, Spiegelung). Der Renderer macht daraus
Spans. Dadurch bleibt der Quelltext im Dokument unverändert, Effekte lassen sich stapeln
und einzeln abschalten, und dieselbe Berechnung gilt für Editor, Druck und später den
Player.

Die Reihenfolge ist fest: erst der Wortlaut (Schütteln, Rückwärts, Schlange, Sätze,
Groß-/Kleinschreibung), dann die Lücken, dann Farben und Markierungen, zuletzt die
Darstellung. So ist das Ergebnis einer Kombination vorhersehbar.

### E44 – Silbenbögen als Gruppe

Ein Silbenbogen gehört zur ganzen Silbe, Vokalpunkte und Zeichenfarben zu einzelnen
Buchstaben. Deshalb trägt jeder Abschnitt eine Silbennummer (`arcGroup`); der Renderer
fasst Abschnitte mit derselben Nummer in einem Span zusammen. Nur so lassen sich Bögen und
Punkte gleichzeitig zeichnen.

### E45 – „Nur Striche“ über `-webkit-text-stroke`

Der Umriss-Effekt (ersetzt die früheren Spezialschriften) nutzt `-webkit-text-stroke` mit
einer Strichstärke in `em` und durchsichtiger Füllung. Das zeichnet Chromium im Browser und
im PDF; im Vergleichsbild von Playwright erscheint der Umriss nicht, deshalb prüfen ihn die
Unit-Tests des Renderers statt des visuellen Regressionstests.

### E46 – Wortsuchrätsel und Schüttelwort kommen aus `packages/generators`

Beide Rätsel sind keine Aufgabenfelder nach Anhang A.6, brauchen aber denselben Zufall.
Sie liegen deshalb als eigenständige Funktionen (`buildWordSearch`, `buildLetterCloud`)
neben den Aufgabengeneratoren und ziehen ihren Seed aus
`hash(document.seed, item.id, reseed, variantIndex)`. Wörter, für die im Raster kein Platz
ist, meldet der Generator zurück; der Editor zeigt sie an, statt sie stillschweigend
wegzulassen.

## Phase 6

### E47 – Ein Modul je Feldgruppe

Die vierzehn neuen Aufgabenarten liegen in drei Dateien statt in vierzehn:
`structures.ts` (Rechendreieck, Pfeilbild, Zahlenkette, Rechentabelle),
`representations.ts` (Punktefelder, Hundertertafel, Zahlenstrahl, Uhr) und
`methods.ts` (schriftlich, halbschriftlich, Zerlegung, Vergleich). Die Felder einer Gruppe
teilen sich Hilfsfunktionen; der Vertrag aus Anhang A.6 bleibt je Generator derselbe.

### E48 – Eigene Darstellung statt Zellenraster

Zahlenmauer und Rechenpäckchen reichen ein Zeilenraster; Uhr, Zahlenstrahl und
Rechendreieck brauchen Linien und Winkel. Diese Felder zeichnet `math.tsx` als SVG oder
eigenes Markup, liest aber dieselben Zellen (`slot`, `value`, `role`). Der Renderer
entscheidet über `MATH_FIELDS`, ob ein Feld eine eigene Darstellung hat.

### E49 – Punktefelder speichern jeden Punkt

Ein Zehner-, Zwanziger- oder Hunderterfeld legt für jeden Punkt eine Zelle an (`p0`, `p1`
…) mit dem Wert `a`, `b`, `x` oder `null`. So lassen sich Punkte später auch von Hand
setzen (Anhang C) und die Darstellung bleibt eine reine Anzeige der Zellen.

### E50 – Selbstkontrolle liest die Lösungen live

Das Feld „Selbstkontrolle“ speichert nur die verknüpften Feld-IDs, die Anzahl der Ablenker
und seinen Seed. Die Lösungen holt es beim Zeichnen aus den verknüpften Feldern. Dadurch
stimmt es nach „Alles neu würfeln“ und bei jeder Variante automatisch – ohne zweite
Datenhaltung. Die Ablenker entstehen aus den Lösungen (Nachbarzahl oder vertauschte
Buchstaben), sehen also plausibel aus und ändern sich mit.

### E51 – Stellenwertfarben als Seitenoption

`setup.placeValueAll` schaltet die Stellenwertfarben für alle Zahlen ein (Phase 6.4). Die
Farben kommen aus `setup.placeValueColors`; gefärbt wird beim Zeichnen Ziffer für Ziffer,
das Dokument bleibt unverändert. Felder mit eigener Darstellung nutzen dieselbe Funktion.

## Phase 7

### E52 – Lösungsziele werden abgeleitet, nicht gespeichert

`solutionTargets(document)` liest die gesuchten Zellen und die Lösungsfelder aus dem
Dokument (Anhang A.7). Dadurch ist ein Blatt aus Phase 6 ohne Änderung digital lösbar: Es
braucht keine zweite Beschreibung der Lösungen und keine Migration. Die Eingabeart ergibt
sich aus dem Feld – Bilder werden ausgewählt, Lösungen mit Ablenkern gezogen, alles andere
getippt.

### E53 – Der Player misst das gezeichnete Blatt

Statt die Eingabefelder im Renderer einzubauen, zeichnet der Player das Blatt wie auf
Papier und legt die Eingaben darüber. Die Lage holt er aus dem DOM: Aufgabenzellen tragen
`data-slot`, Felder ihre `data-item-id`. Vorteile: Der gemeinsame Renderer bleibt frei von
Interaktion, und jede neue Aufgabenart ist sofort digital lösbar.

### E54 – Der Stand bleibt im Browser

Antworten, Versuche und Assistenz-Einstellungen liegen in `localStorage`, das geladene
Blatt im Cache des Service Workers. Damit lässt sich ein Blatt ohne Netz weiterlösen. An
den Server geht nur eine Abgabe – und auch die nur, wenn die Lehrkraft Ergebnisse sammelt,
und nur mit dem selbst gewählten Kürzel (Rahmenbedingung 5).

### E55 – Kurzcode statt langer Adresse

Ein Blatt bekommt auf Wunsch einen sechsstelligen Code aus einem Alphabet ohne O/0 und I/1.
Er steht in der Tabelle `play_codes` und zeigt auf das Dokument; `GET /api/play/:code`
liefert das Blatt ohne Konto. Der QR-Code daneben enthält dieselbe Adresse.

### E56 – Tafelbild verändert das Dokument nicht

Verschieben, Aufdecken und Varianten im Tafelbild sind Sitzungszustand im Browser. Das
Dokument bleibt, wie es ist; „Zurücksetzen“ stellt den Anfangszustand wieder her. Die
Varianten kommen aus `variantDocument()` – dieselbe Funktion wie beim Seriendruck.

## Phase 8

### E57 – Neue Formate erweitern Anhang A, statt ihn zu umgehen

Kreuzworträtsel, Silbenrätsel, Zuordnen, Ankreuzen, Richtig/Falsch, Anlauttabelle,
Stellenwerttafel, Rechengeld und Mehrsystemblöcke sind neue Werte in `TASK_KINDS`, keine
eigene Struktur. Damit gelten für sie Zellen, Rollen und Seeds wie für jede andere
Aufgabenart – Lösungsblatt, Selbstkontrolle und das digitale Blatt funktionieren ohne
Zusatzarbeit. Das Piktogramm ist ein neuer Feldtyp, weil es keine Aufgabe ist. Beide
Erweiterungen sind abwärtskompatibel: ältere Blätter kennen sie einfach nicht.

### E58 – Differenzierung ist eine Sicht, keine Kopie

`item.differentiation` bleibt am Feld. Der Editor zeigt die Sterne und blendet auf Wunsch
andere Stufen aus, die Druckansicht nimmt `?niveau=…`. So entsteht aus einem Blatt jede
Niveau-Variante, ohne das Blatt zu vervielfältigen – und eine Änderung am gemeinsamen Teil
wirkt überall.

### E59 – Eigene Bildbibliothek unter CC0

Statt Bilder aus fremden Sammlungen zu holen (Lizenz- und Datenschutzfragen, Rahmen-
bedingung 4 und 5), liegen zehn eigene Motive in `assets/library/` – je in einer farbigen
und einer Umrissfassung, unter CC0 mit Lizenzdatei. Die Dateien werden unter
`/api/library/files/…` ausgeliefert, damit Entwicklungs- und Betriebs-Proxy sie ohne
Zusatzregel finden.

### E60 – Der Grundwortschatz dient doppelt

Der Testkorpus aus Phase 5.1 ist zugleich das Wörterbuch der Bibliothek (Phase 8.3). Die
Filter nach Anfangsbuchstaben, enthaltenen Buchstaben und Silbenzahl laufen über dieselbe
Liste; eine zweite Wortsammlung wäre nur eine weitere Stelle zum Pflegen.

### E61 – Gemeinsames Bearbeiten über ein Yjs-Dokument je Feld

Für Phase 8.4 liegt das Dokument zusätzlich als Yjs-Dokument vor: jedes Feld einzeln in
`items`, die Reihenfolge je Seite in `order`, alles Übrige in `meta`. Zwei Lehrkräfte, die
verschiedene Felder bearbeiten, stören sich damit nicht. Der Server hält je Blatt ein
Yjs-Dokument im Speicher und verteilt die Änderungen; gespeichert wird weiterhin über das
normale Autosave. Mitarbeiten darf, wer das Blatt ohnehin öffnen dürfte – die Besitzerin
oder, bei Freigabe, die Schule.

### E-Oberfläche – Federmäppchen statt Menüleiste (Dezember 2026)

Der Editor folgt dem Entwurf `docs/superpowers/specs/2026-12-01-oberflaeche-design.md`:
Federmäppchen unten (Themen aus `palette/palette.tsx`), Karte am Feld (`placeCard`),
Seitenleiste „Alle Einstellungen“ (liegt über der Zeichenfläche, damit das Blatt beim Wählen
nicht springt), ☰ Menü mit allen Befehlsgruppen außer „Einfügen“ (`commands/menu.ts`,
ein Test sichert, dass jeder Einfügen-Befehl im Federmäppchen oder Seiten-Panel steht).
Ob „Alle Einstellungen“ offen bleibt und ob „Seiten“ angeheftet ist, merkt sich der Browser
(`abgen.ui`). Ein Dunkelmodus existiert nicht (die Oberfläche war schon vorher nur hell).

### E-Lerngruppen – Schema 4 (Dezember 2026)

`differentiation` (ein Niveau je Feld) wird `levels: ('basic'|'standard'|'advanced')[]`;
fehlt/leer heißt „auf allen Blättern“. Migration 3→4 in `migrateLevels.ts`. Gedruckt wird
je Lerngruppe (`printSheets` mit `levels`, URL `niveau=alle`, `sterne=0`), das Kennzeichen
steht als `.ab-level-badge` im Seitenrand. Das ☰-Menü (`commands/menu.ts`) nennt für jeden
Befehl außerhalb des Menüs seinen sichtbaren Platz (`VISIBLE_ELSEWHERE`); ein Test sichert
die Abdeckung.

### E-Üben – Stil der Übungen und Themen (Dezember 2026)

Entwurf: `docs/superpowers/specs/2026-12-02-ueben-design.md`. `setup.taskStyle`
(`classic` | `friendly` | `colorful`) ist optional, fehlt er, gilt `classic` (`taskStyleOf`) –
ältere Blätter drucken unverändert. Neue Blätter und Startvorlagen bekommen `friendly`.
Umgesetzt als CSS am Blatt (`data-task-style` an `.ab-sheet` und am Editor-Blatt): Klassisch
hat keine eigenen Regeln, Freundlich/Bunt ändern nur Linien, Rundungen, Flächen und
Schriftstärke, nie Maße. Die Themen unter „Üben“ stehen in `UEBEN_TOPICS`
(`palette/palette.tsx`); die Vorschauen erzeugt `ExercisePreview` einmal je Art und Sitzung.
Übungen werden mit `defaultTaskSize` platziert, nicht mit der Sammelgröße für Aufgaben.

### E-Bausteine – Textaufgabe, Bild als Lösung, Pfeilbild beidseitig (Dezember 2026)

Entwurf: `docs/superpowers/specs/2026-12-01-bausteine-design.md`. Die Textaufgabe ist ein
`task` mit `kind: 'wordProblem'`; mitgelieferte und eigene Vorlagen haben dieselbe Form
(`wordProblemTemplateSchema`, eigene Fassung in `config.custom`). Rechnungen liest ein eigener
Parser (`packages/generators/src/wordProblems/expression.ts`, kein `eval`); Formate: Euro in
Cent, Uhrzeit und Dauer in Minuten. Der Zahlenraum gilt in gedruckter Einheit (Euro in ganzen
Euro, Dauer in Minuten); Uhrzeiten nur gegen ihr eigenes Min/Max. Gewürfelt wird mit
Verwerfen: jedes Ergebnis nicht negativ, im Zahlenraum, höchstens so viele Kommastellen wie
eingestellt; auch Platzhalterwerte müssen dazu passen (Cent-Vorlagen also nur mit
Kommastellen). Was auf dem Arbeitsblatt steht, liegt in `item.display` (kein Neuwürfeln beim
Umschalten). Bei „Rechnung ohne Ergebnis“ bleiben alle Ergebnisse leer, auch Bezüge `{=1}` in
späteren Schritten. Eine kaputte Rechnung meldet keine Folgefehler dahinter. Die
Selbstkontrolle nimmt nur die Zelle `result`.
`solutionImage.correctAssetId` darf leer sein (frisch eingefügt); `reseed` ist optional und
mischt die Bilder. Pfeilbild beidseitig: Rückwärts-Operator aus dem Vorwärts-Operator
(`inverseOperator`), gleiche Rolle, Feldgröße bleibt.

### E-Handgezeichnet – handgezeichneter Stil (Dezember 2026)

Entwurf: `docs/superpowers/specs/2026-12-01-handgezeichnet-design.md`. Gewählt: krumme Linien
über die fertigen Felder legen (statt jede Feldart umzubauen oder einen SVG-Filter, den
Chromium im PDF als Pixelbild druckt). `RoughOverlay` (`packages/render/src/handDrawn`) steht
als letztes Kind im Feldkasten (`FieldContent`) und im Seitenrahmen; nach dem Layout sammelt
er die CSS-Rahmen (Lage über die `offset*`-Kette, damit Zoom und Drehung nicht stören) und die
SVG-Striche, blendet die Originale per `data-ab-rough` aus und zeichnet mit rough.js. Gerechnet
wird in mm; Kanten auf derselben Linie (zusammengelegte Tabellenrahmen, gerundete Pixel-Lagen)
werden eins. Ab 60 Umrissen im Feld (dichte Raster) feiner und einstrichig. Kreise zeichnet
ein eigener Stützpunkt-Generator, weil die Schlussschlaufe von rough.js mit dem Radius wächst.
Ausnahmen: `data-ab-straight` (Lineatur, `.ab-write-line`, QR, Formel) und `data-ab-exact`
bzw. `.ab-solution-stroke` (Abgelesenes). Startwert aus Feld-ID und Linienindex – stabil.
Neu gezeichnet wird bei Änderung im Feld, Größenänderung und nachgeladenen Schriften, nicht
während der Textbearbeitung (`.is-editing`). Die Druckansicht setzt `data-print-ready` erst
nach `document.fonts.ready` und `roughSettled()`. Rahmen aus Pseudo-Elementen bleiben glatt.

### E-Piktogramme – Piktogramme aus Tabler Icons (Dezember 2026)

Entwurf: `docs/superpowers/specs/2026-12-02-piktogramme-design.md`. Quelle ist Tabler Icons
3.55.0 (MIT): Linien im Raster 24 × 24 wie die bisherigen Symbole, viele Schulsymbole, kein
Hinweis auf dem Blatt nötig. Verworfen: ARASAAC (farbig, Hinweis auf jedem Blatt), METACOM
(kostenpflichtig), Lucide (zu wenige Schulsymbole). `scripts/pictograms.mjs` kopiert die
gewählten Pfade nach `packages/render/src/fields/pictograms.generated.ts` (eingecheckt,
Prettier-formatiert, ein zweiter Lauf ändert nichts); `@tabler/icons` ist nur
Entwicklungsabhängigkeit, zur Laufzeit wird nichts geladen. Sitzkreis, Aufkleben, Einkreisen und
Buntstifte sind eigene Zeichnungen (`pictograms.own.ts`). Alle zwölf alten Schlüssel bleiben und
zeigen die Tabler-Fassung. Die Kachel (`background`) ist ein `<rect rx>` im selben SVG, das
Symbol rückt auf 70 % ein: So bleibt sie in jedem Feldformat quadratisch und druckt ohne
„Hintergrundgrafiken“ mit (ein CSS-`aspect-ratio` im Flex-Layout hielt das Quadrat nicht).
Piktogramme tragen `data-ab-exact` und bleiben im handgezeichneten Stil glatt.

### E-Lineatur – Klassenformen, Abstand und Hintergrund (Dezember 2026)

Entwurf: `docs/superpowers/specs/2026-12-02-lineatur-design.md`. Die Geometrie im Modell
(`lineatureGeometry`) kennt jetzt die Form je Stufe (`LINEATURE_STYLE`: vier Linien,
Mittelband-Kasten, nur Grundlinie), den Abstand (`rowGap`, Regel `rowGapOf`), den
Zeilenvorschub (`pitch`) und den Einzug bei Hintergrund (`LINEATURE_INSET`, 3 mm). Klasse 3
folgt dem PDF der Lehrkraft (Kasten 5 mm, Linien 0,2 mm, Grundlinie 0,4 mm, Vorschub 17 mm).
Fehlt `rowGap`, bleiben Klasse 1/2 ohne Abstand; Klasse 3/4 bekommen die Vorgabe, weil sich
ihre Form ohnehin ändert. Text auf der Lineatur rastet mit Zeilenhöhe = Vorschub ein. Die
Migration von Schemaversion 1 rechnet mit `legacyLineatureGeometry`, damit dort
umgewandelter Text gleich bleibt.

### E-Karofeld-Tippen – Zeichen direkt ins Kästchen (Dezember 2026)

Entwurf: `docs/superpowers/specs/2026-12-02-karofeld-tippen-design.md`. Ein Umschalter
„Schreiben / Ausmalen“ in der Feld-Karte (Sitzungszustand `gridModeStore`, nicht im Dokument)
entscheidet, was ein Klick ins Kästchen tut; verworfen wurde „Doppelklick malt aus“, weil
das auf dem Tablet fummelig ist. Beim Schreiben hält ein unsichtbares Eingabefeld den Fokus:
So erscheint die Bildschirmtastatur, und die Kürzel des Editors (Entf, Pfeile) greifen
nicht. Strg+Z/Y ruft dort selbst Rückgängig/Wiederholen auf. `gridSetCellLabel` setzt ein
Zeichen und lässt Ausmalen und Farbe stehen; `moveGridCursor` zählt Spalten (schmale
Komma-Spalten wie jede andere) und bleibt am Rasterende stehen.

### E-Größe – Ecken proportional, Inhalt wächst mit (Dezember 2026)

Entwurf: `docs/superpowers/specs/2026-12-02-groesse-design.md`. An den Ecken hält jedes Feld
sein Seitenverhältnis (`keepAspectWhileResizing`), Umschalt löst es. Übungen (`SCALES_CONTENT`:
task, wordSearch, letterCloud, solutionText, solutionImage, selfCheck) tragen `contentScale`;
`ScaledContent` legt den Inhalt in Rahmen ÷ Größe und vergrößert ihn per CSS-Transform – eine
Lösung für alle über 40 Übungsarten statt Umrechnung jeder Innenmaße. Der handgezeichnete Stil
liegt im selben Kasten. Tabelle und Karofeld wachsen mit echten Werten (`scaleContentPatch`),
damit ihre mm-Angaben stimmen. Textfelder passen ihre Höhe dem Inhalt an; dort wächst an der
Ecke nur die Breite proportional, die Höhe folgt dem Text.

### E-Rechenstrich – Rechenstrich mit Rechenwegen (Dezember 2026)

Entwurf: `docs/superpowers/specs/2026-12-02-rechenstrich-design.md`.

- Eigene Aufgabenart `calcLine` statt Erweiterung des Zahlenstrahls: der Zahlenstrahl
  denkt in gleichabständigen Strichen, der Rechenstrich setzt Bögen nach dem Rechenweg.
- Bögen „ungefähr nach Größe“: Breite wächst mit der Wurzel des Sprungs, Mindestabstand
  der Stationen 9 mm; nicht maßstäblich, damit nicht abgezählt wird.
- Selbstkontrolle nur mit Ergebnissen – Zwischenschritte gäben einen Weg als den richtigen vor.
- Bis 1000: Hilfsaufgabe rundet auf den nächsten Zehner (238 → +240, −2); Zehnerstopp teilt
  den Einersprung am Zehner, einen Zehnersprung am Hunderter nur vom glatten Zehner aus
  (sonst holprig: 212 − 70 → −12, −58); Ergänzen: bis zum Zehner, bis zum
  Hunderter, Hunderter, Zehner, Rest.
- Ausgleichsbogen der Hilfsaufgabe unter dem Strich.
- Ergänzen nur bei Unterschied ≤ ¼ des Zahlenraums; Plusaufgaben in einem Feld mit
  „Ergänzen“ werden schrittweise (Einerform: Zehnerstopp) gelöst.
- `strategy` wird immer gespeichert: ohne sie passt die Konfiguration im Schema zuerst auf
  die Rechenpäckchen und verlöre `arcs` und `second`.

### E-Lernbausteine – Rechenrahmen, Entdeckerpäckchen, Kästchenmuster, Schwungübungen, Lesemalblatt (Dezember 2026)

Entwurf: `docs/superpowers/specs/2026-12-03-lernbausteine-design.md`. Rückfragen hat die
Lehrkraft abgewählt („der Reihe nach abarbeiten“); die Festlegungen sind Vorschläge.

- Rechenrahmen: Zahlen stangenweise (37 = drei volle Stangen und 7); kleine Lücke nach der
  fünften Kugel. „Einzeichnen“ zeigt Umrisse links bündig – auf Papier lässt sich nichts schieben,
  die Kinder malen an.
- Entdeckerpäckchen: Regel aus Schritten −1/0/+1 (bis 100 auch ±10) für beide Zahlen; der
  Musterbruch ändert nur die zweite Zahl einer der Aufgaben 3–5. Die Regel steht im
  Lösungsblatt als Satz.
- Kästchenmuster statt Linien: Ein Geobrett mit Linien gibt es schon; Kästchen ausmalen geht
  auch für Klasse 1. Figur zusammenhängend, ein Kästchen Abstand zum Rand.
- Schwungübungen als Eigenschaft der Lineatur, nicht als eigene Aufgabe: Höhe, Klassenstufe und
  Schreiblernhaus gelten mit. Zwei Wiederholungen sind Vorlage.
- Lesemalblatt mit den vorhandenen Lautbildern (kein externer Bilderdienst). Bis sechs Sätze
  verschiedene Farben. Zählen in Mengen („Male zwei …“) bleibt für später.
- Neue Aufgabenarten ohne Zahlen blenden Zahlenraum und „Null erlaubt“ aus.
- Nachbesserung (3. Dezember 2026): Der Rechenstrich beachtet „Zahlenraum von“ (erste Zahl und
  Ergebnis), zieht in schmalen Feldern nur Wege mit so vielen Stationen, wie mit 9 mm Abstand
  passen (unter 76 mm Breite: Meldung), und markiert jede Zahl mit ihrem Slot.
- Zehnerstopp verlangt je Zeile mindestens einen geteilten Sprung; sonst wäre er von
  „schrittweise“ nicht zu unterscheiden.

### E-Sprache-Anfangsunterricht – Silbenteppich und Satzpuzzle (Dezember 2026)

- Silbenteppich ohne Lösung (Leseblatt). Konsonanten frei eingebbar, auch mehrbuchstabig
  („Sch“); Vorgabe „M L“. Gemischt: keine gleiche Silbe direkt nebeneinander.
- Satzpuzzle: Satzzeichen als eigenes Kärtchen; die Großschreibung des Satzanfangs bleibt als
  Hilfe sichtbar. Kärtchen werden bei langen Sätzen kleiner gesetzt (bis 2 mm Schrift), nicht
  umbrochen.
- Beide ohne Zahlenraum; die Selbstkontrolle nimmt aus dem Satzpuzzle nichts.

### E-Wortlisten – Wortlisten-Werkstatt (Dezember 2026)

- Grundwortschatz nur aus frei abrufbaren, amtlichen Listen, mit Herausgeber, Titel, Adresse
  und Abrufdatum; Umwandlung reproduzierbar über `scripts/wordlists/`. Nicht enthalten (keine
  frei abrufbare oder aktuelle Liste gefunden): Brandenburg, Sachsen-Anhalt, Hamburg, Sachsen,
  Thüringen, Niedersachsen, Saarland, Bremen, Mecklenburg-Vorpommern.
- Eigene Listen sind die Themenlisten der Wortsuche (`wordsearchTopics`): eine Ablage, in
  beiden Stellen nutzbar.
- Übungen bekommen eine Kopie der Wörter, keine Verknüpfung zur Liste; danach in den
  Eigenschaften änderbar.
- Bilder: BildWort vor ARASAAC (Grundschul-Symbole zuerst); Treffer werden erst beim Einfügen
  ins Bildlager übernommen. Der Browser spricht nie selbst mit den Bilddiensten.
- Kein Ziehen aus der Werkstatt aufs Blatt (sie ist ein Dialog); „Aufs Blatt“ / „Alle aufs
  Blatt“ fügen direkt ein.
- Lückenwörter aus der Werkstatt nehmen „Enthält alle von“ als Lückenbuchstaben, sonst Vokale;
  Zwielaute und „ie“ sind eine Lücke. Lücken als Unterstriche im Textfluss.
- Bildübungen: Wörter ohne Bild fallen weg; ein fehlendes Bild macht das Dokument nicht
  ungültig (Platzhalter nur im Editor). Kästchen je Buchstabe nur ab 4,5 mm, sonst Linie.
  Selbstkontrolle nimmt aus beiden nichts.

### E-Textbibliothek – Texte statt Bibliothek (Dezember 2026)

- Die Bilder der Bibliothek entfallen; die Bildsuche (BildWort, ARASAAC, Schulgalerie) deckt
  das ab. `/api/library/images` und `/api/library/files/*` sind entfernt; eingefügte Bilder
  liegen als Assets im Dokument und bleiben.
- 180 eigens geschriebene Texte (15 Themen × 4 Klassen × 3), eine JSON-Datei je Thema in
  `packages/text/src/texts/`. Themen, Textsorten und Schwerpunkte stehen einmal in
  `texts/index.ts`; Schwerpunkte höchstens zwei je Text, Futur/Pronomen/Satzglieder ab Klasse
  3, Perfekt ab Klasse 2.
- Längen in Wörtern (kurz/mittel/lang): Kl. 1 15–30/31–50/51–80, Kl. 2 30–50/51–90/91–140,
  Kl. 3 50–90/91–150/151–220, Kl. 4 70–120/121–200/201–300. Fassungen bauen aufeinander auf
  (die längere ergänzt). Gedichte und Rätsel haben eine Fassung.
- Ein Prüftest (`checkText`, `checkCoverage`) sichert Schema, Längen, Satzlänge in Klasse 1,
  Anführungszeichen „…“ und grobe Heuristiken je Schwerpunkt (z. B. werden-Formen bei Futur).
  Die Zeitformen-Heuristik ist eine Wortliste; sie fängt Verwechslungen, ersetzt aber kein
  Korrekturlesen.
- Gefiltert wird auf dem Server (`GET /api/library/texts`), der Dialog fragt bei jeder
  Filteränderung neu.
- Abschreibtext: Das Textfeld wird zuerst eingefügt, die Schreiblinien folgen, sobald die Höhe
  des Textes gemessen ist; beide beginnen unter der Kopfzeile „Name / Datum“. Zeilen nach
  Zeichen je Zeile der Lineatur geschätzt, plus eine Reserve; reicht die Seite nicht, endet das
  Linienfeld am unteren Rand.

### E-Lineatur-Silben-Export (Dezember 2026)

- Mitfahrer einer Lineatur: wie bisher Text, der darüber liegt und ganz hineinpasst, und neu
  jeder nicht gesperrte Text mit Schriftgröße und Zeilenabstand dieser Lineatur, der sie
  überlappt. Gleiche Schrift ist das Kennzeichen für „eingerastet“; ein eigenes Feld im
  Dokument ist dafür nicht nötig.
- Silbenfarben: 2–4 Farben, Grundpalette Rot, Blau, Grün, Violett; beim Umschalten bleiben
  gewählte Farben, fehlende kommen aus der Grundpalette.
- `.ablatt` bleibt das Speicherformat (ZIP mit `document.json`, `manifest.json`, Bildern) und
  enthält das ganze Dokument. Export speichert vorher; im ☰ Menü als eigener Befehl.

### HTML-Fassung (Dezember 2026)

- **Weg A:** ein zweiter Build aus demselben Code statt einer abgespeckten Kopie. Die
  Oberfläche spricht nur noch über ein `backend`-Objekt mit dem Speicher; der Import-Alias
  `#backend` zeigt im normalen Build auf `src/backend/server.ts` (fetch an `/api`) und mit
  `vite --mode html` auf `src/backend/browser/` (IndexedDB). `capabilities` sagen der
  Oberfläche, was es gibt; Befehle können eine Fähigkeit verlangen (`Command.requires`).
- Gemeinsame Logik ist aus dem Server in Pakete gewandert, damit beide Fassungen dieselbe
  nutzen: `@abgen/images` (Bildsuche, Lizenzen, Bildprüfung), `exchange.ts` in `@abgen/model`
  (`.ablatt`), `documentFromTemplate` in `@abgen/generators`, Wortlisten- und Text-Aufbereitung
  in `@abgen/text`.
- Daten im Browser: IndexedDB mit `documents`, `assets` (Bilder als Bytes, nach SHA-256),
  `templates`, `settings`. Volle Platte → 507 „Speicher voll“. `navigator.storage.persist()`
  wird beim ersten Speichern erbeten.
- Sicherungsformat: ZIP mit `abgen-sicherung.json` (Kennung, Version), `blaetter/<id>.ablatt`,
  `vorlagen/<id>.ablatt` und `einstellungen.json` (Wörterbuch, Favoriten, Standardvorlage).
  Jede Datei darin ist eine normale `.ablatt` und lässt sich auch einzeln einlesen. Einlesen
  fügt hinzu; Vorhandenes gewinnt.
- Druck im Browser statt PDF-Dienst: `printInPage` rendert dieselbe `PrintSheets`-Ansicht wie
  der Server in `#print-root`, blendet für `@media print` alles andere aus und setzt `@page`
  aufs Blattformat. Maßstab und Ränder hängen an den Druckeinstellungen; deshalb der Hinweis
  vor dem ersten Druck.
- Bildersuche direkt aus dem Browser (alle vier Adressen senden CORS-Kopfzeilen); Vorschau nur
  von vertrauenswürdigen Adressen. Hinweise (Bildersuche, Druck) merkt sich `localStorage`.
- Adressen ohne Pfade (`?tafel=`, `?druck=`), damit sie unter `file://` und im Unterordner von
  GitHub Pages stimmen.
- Prüfung: `pnpm test:e2e:html` öffnet die gebaute Datei über `file://` (Chromium, WebKit);
  jede Anfrage außer an die Datei und die Bildsammlungen lässt den Test scheitern.
