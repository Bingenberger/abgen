# Wortlisten-Werkstatt (Stufe 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grundwortschatz-Listen der Länder und eigene Listen filtern, die Auswahl bebildern und daraus Übungen erzeugen.

**Architecture:** Listen und Filter leben als reine Daten/Funktionen in `@abgen/text`; der Server liefert Listen und „erstes Bild je Wort“ aus; der Browser hat einen neuen Dialog „Wortlisten“, der Felder über die vorhandenen Einfüge-Aktionen anlegt. Vier neue Aufgabenarten folgen dem bekannten Generator/Feld-Muster.

**Tech Stack:** TypeScript, Zod, Fastify, React, Vitest, Playwright (pnpm-Monorepo).

**Spec:** `docs/superpowers/specs/2026-12-03-wortlisten-werkstatt-design.md`

## Global Constraints

- Alle Texte der Oberfläche deutsch; Antworten an die Lehrkraft deutsch.
- An BildWort/ARASAAC gehen nur Suchwörter, nur über den Server. Gewählte Bilder ins Bildlager (vorhandenes `importImage`).
- Amtliche Listen mit Quellenangabe (Herausgeber, Titel, Adresse, Abrufdatum) – Lehrkraft hat zugestimmt.
- Neue TASK_KINDS hinten anhängen; Verdrahtungs-Checkliste je Art: model `task.ts` + `taskConfig.test`, `generators/tasks.ts` (Import, Export, Registrierung, AVAILABLE_KINDS) + Anzahl in `tasks.test`, `render/fields/math.tsx`, web `factories.ts` (Label, Vorgabe, Größe), `catalog.tsx`, `palette.tsx` + `palette.test`, `properties/task.tsx` (Fall, `NO_RANGE_KINDS`), e2e `auswahl` (Anzahl) und `ueben` (KINDS), Selbstkontrolle `solutions.tsx`.
- Erste Textgrundlinie in SVG-Feldern ≥ 6 mm vom oberen Rand (Überlauf-Test „Übungen bleiben im Feld“).
- Nur auf Zweig `wortlisten` committen; nie pushen; Merge nur nach Rückfrage.

## Review Focus

1. Wort mit Umlaut/ß bei „nur aus diesen Buchstaben“ ohne Angabe von ä/ß → Wort fällt heraus; `Ä` in der Angabe deckt `ä` (Groß/klein egal). Test in Task 1.
2. Wörter mit Bindestrich oder Leerzeichen in Listen („Fußball spielen“, „E-Mail“) → Filter betrachten nur Buchstaben; Bindestrich/Leerzeichen blockieren „nur aus“ nicht. Test in Task 1.
3. Bilddienst nicht erreichbar oder ein Wort ohne Treffer → „kein Bild“ je Wort, die übrigen Wörter erscheinen trotzdem. Test in Task 4.
4. Übung mit Bild, dessen Asset im Dokument fehlt (z. B. Wort ohne Bild) → Feld zeigt Platzhalter, Dokumentprüfung meldet nichts Falsches, Druck bricht nicht ab. Test in Task 9.
5. Sehr viele ausgewählte Wörter (100+) für eine Übung → Generator nimmt so viele, wie passen, und warnt; kein Absturz, kein Überlauf. Test in Task 8.

---

### Task 1: Filter `filterWords`

**Files:**

- Create: `packages/text/src/wordFilter.ts`, `packages/text/src/wordFilter.test.ts`
- Modify: `packages/text/src/index.ts` (Export), `packages/text/src/browser.ts` (Export – Filter läuft auch im Browser)

**Interfaces:**

- Produces:

  ```ts
  export interface WordEntry {
    word: string;
    syllables?: string;
    tags?: string[];
  }
  export interface WordListFilter {
    containsAll?: string; // „e, i“ / „sch ie“ – Trennung durch Komma oder Leerzeichen
    containsAny?: string;
    containsNone?: string;
    onlyLetters?: string; // „m a l i sch“ – Einheiten, längste zuerst
    startsWith?: string;
    endsWith?: string;
    syllablesMin?: number;
    syllablesMax?: number;
    lengthMin?: number;
    lengthMax?: number;
    nouns?: 'only' | 'none';
    tags?: string[]; // alle müssen vorkommen
  }
  export function parseUnits(input: string | undefined): string[]; // klein, ohne Leere
  export function filterWords(entries: readonly WordEntry[], filter: WordListFilter): WordEntry[]; // alphabetisch (localeCompare 'de')
  ```

  Silbenzahl: `entry.syllables` (Anzahl `=` + 1), sonst `syllables(word).length` aus `./syllables.js`. Länge = Anzahl Buchstaben (`\p{L}`).

- [ ] **Step 1: Failing tests** – `wordFilter.test.ts` mit Liste `['Biene','Brief','die','Mama','Lama','Schule','Mühle','Fußball','E-Mail','malen','Tisch']`:
  - `containsAll: 'i, e'` → `['Biene','Brief','die']`
  - `containsAny: 'sch ü'` → `['Mühle','Schule','Tisch']`
  - `containsNone: 'e'` → enthält nicht `Biene`
  - `onlyLetters: 'm a l'` → `['Lama','Mama']`; `'m a l e n'` → `['Lama','malen','Mama']`; `'sch u l e'` → `['Schule']`; `'m ü h l e'` → `['Mühle']`; `'m u h l e'` → `[]`
  - `onlyLetters: 'e m a i l'` → enthält `E-Mail` (Bindestrich ignoriert)
  - `nouns: 'only'` → ohne `die`, `malen`; `nouns: 'none'` → `['die','malen']`
  - `syllablesMin: 2, syllablesMax: 2` → enthält `Biene`, nicht `Brief`
  - `lengthMax: 4` → `['die','Lama','Mama']`
  - kombiniert: `containsAll: 'a', nouns: 'only', lengthMax: 4` → `['Lama','Mama']`
  - `tags: ['merk']` auf Einträgen mit Tags → nur getaggte
- [ ] **Step 2:** `cd packages/text && pnpm vitest run src/wordFilter.test.ts` → FAIL (Modul fehlt)
- [ ] **Step 3:** Implementieren. `onlyLetters`: Wort klein, nur `\p{L}`; gierig von links mit den Einheiten (längste zuerst) abdecken, Rückverfolgung nicht nötig, aber bei Misserfolg mit kürzeren Einheiten weiterprobieren (rekursiv mit Merker).
- [ ] **Step 4:** Tests grün
- [ ] **Step 5:** Commit `Wortlisten: Filter filterWords`

### Task 2: Listenformat, Ladefunktion, NRW und allgemeine Liste

**Files:**

- Create: `packages/text/src/wordlists/nrw.json`, `packages/text/src/wordlists/index.ts`, `packages/text/src/wordlists/wordlists.test.ts`, `scripts/wordlists/README.md`, `scripts/wordlists/nrw.mjs`
- Modify: `packages/text/src/index.ts`, `scripts/copy-corpus.mjs` (wordlists mit ins dist kopieren, wie `corpus/`), `packages/text/package.json` falls `files` nötig

**Interfaces:**

- Produces:
  ```ts
  export interface WordListSource {
    publisher: string;
    title: string;
    url: string;
    retrieved: string; /* YYYY-MM-DD */
  }
  export interface WordListInfo {
    id: string;
    title: string;
    state?: string;
    count: number;
    source?: WordListSource;
    tags: { id: string; label: string }[];
  }
  export interface WordList extends WordListInfo {
    words: WordEntry[];
  }
  export function builtInWordLists(): WordListInfo[]; // Reihenfolge: Länder alphabetisch, zuletzt 'abgen'
  export function builtInWordList(id: string): WordList | undefined;
  ```
  JSON-Datei = `WordList` ohne `count`. Liste `abgen` („abgen-Wortschatz (allgemein)“) wird aus `grundwortschatz()` gebaut, Silben aus dem Korpus (`=`-Schreibweise behalten).
- NRW: Quelle QUA-LiS (`https://www.qua-lis.nrw.de/schulentwicklung/unterricht/sprache/grundwortschatz-nrw`), 533 Wörter, Tags `nachdenk` („Nachdenkwort“, 422) und `merk` („Merkwort“, 111). Skript lädt die amtliche Liste (DOCX bzw. Filtertabelle), schreibt JSON; README nennt Aufruf und Prüfschritt.

- [ ] **Step 1: Failing tests** in `wordlists.test.ts`:
  - `builtInWordList('nrw')!.words.length === 533`; Tags: 422 × `nachdenk`, 111 × `merk`
  - jede eingebaute Liste: keine doppelten Wörter, `source` gesetzt (außer `abgen`), `count === words.length`
  - `builtInWordLists().at(-1)!.id === 'abgen'`
- [ ] **Step 2:** FAIL
- [ ] **Step 3:** Skript ausführen, Ausgabe gegen amtliche Zahl prüfen (533/422/111), JSON einchecken; Ladefunktion.
- [ ] **Step 4:** Tests grün; `pnpm --filter @abgen/text build` und prüfen, dass `dist/wordlists/nrw.json` existiert
- [ ] **Step 5:** Commit `Wortlisten: Grundwortschatz NRW und allgemeine Liste`

### Task 3: Weitere Länder

**Files:** `packages/text/src/wordlists/{he,bw,rp,bb,by}.json`, `scripts/wordlists/<id>.mjs`, Test erweitern.

Je Land: amtliche Datei laden (Quellen im Entwurf), Wörter extrahieren, Wortzahl gegen die in der Quelle genannte Zahl prüfen, Klassenstufe als Tag (`k12` „Klasse 1/2“, `k34` „Klasse 3/4“), wo die Quelle sie angibt. Ist die Datei nicht abrufbar oder nicht verlässlich auszulesen, fällt das Land weg und kommt in die Übergabe.

- [ ] **Step 1:** Test je aufgenommenem Land: Wortzahl = Zahl aus der Quelle (im Test als Kommentar mit Fundstelle)
- [ ] **Step 2:** FAIL
- [ ] **Step 3:** Skript + JSON je Land
- [ ] **Step 4:** grün
- [ ] **Step 5:** Commit `Wortlisten: Grundwortschatz weiterer Länder`

### Task 4: Server – Listen und erstes Bild je Wort

**Files:**

- Create: `apps/server/src/routes/wordlists.ts`, `apps/server/src/wordlists.test.ts`
- Modify: `apps/server/src/app.ts` (registrieren), `apps/server/src/routes/imageSearch.ts` (neuer Endpunkt), `apps/server/src/imageSearch.test.ts`
- Remove: `/api/library/words` aus `routes/library.ts` samt Test (abgelöst)

**Interfaces:**

- `GET /api/wordlists` → `{ lists: WordListInfo[] }` (angemeldet)
- `GET /api/wordlists/:id` → `{ list: WordList }` | 404
- Eigene Listen: **die vorhandenen `wordsearchTopics` des persönlichen Wörterbuchs** (Name → Wörter) – keine neue Tabelle; damit erscheinen in der Werkstatt gespeicherte Listen auch bei der Wortsuche.
- `POST /api/images/first` Body `{ words: string[] (1–40, je ≤ 60 Zeichen), sources: ImageSource[] (Vorgabe ['bildwort','arasaac']) }` → `{ items: { word: string; source: ImageSource | null; image: FoundImage | null }[] }`. Je Wort Quellen der Reihe nach, erster Treffer gewinnt; Fehler einer Quelle zählt als „kein Treffer“. Höchstens 4 Abfragen gleichzeitig.

- [ ] **Step 1: Failing tests:** Listenabruf (NRW 533 enthalten, unbekannte id 404, ohne Anmeldung 401); `images/first` mit nachgebildetem `fetch`: BildWort-Treffer bevorzugt; BildWort leer → ARASAAC; beide Fehler → `{ image: null }`, übrige Wörter trotzdem; 41 Wörter → 400.
- [ ] **Step 2:** FAIL
- [ ] **Step 3:** Implementieren (`searchImages(source, word, 1, sourceConfig)` wiederverwenden, `items[0]`).
- [ ] **Step 4:** `cd apps/server && pnpm vitest run` grün
- [ ] **Step 5:** Commit `Server: Wortlisten und erstes Bild je Wort`

### Task 5: Werkstatt-Dialog – Liste, Filter, Auswahl, eigene Listen

**Files:**

- Create: `apps/web/src/components/wordlists/WordListDialog.tsx`, `apps/web/src/components/wordlists/wordListState.ts`, `apps/web/src/components/wordlists/wordListState.test.ts`, `apps/web/src/api/wordlists.ts`
- Modify: `LibraryDialog.tsx` (Wörterbuch-Reiter entfernen, Hinweis/Knopf „Zu den Wortlisten“), `PencilCase.tsx` (Eintrag „Wortlisten“ unter Sprache & Rätsel), `EditorView.tsx` + Hauptmenü (Eintrag „Wortlisten …“), Styles in der vorhandenen CSS-Datei des Editors.

**Interfaces:**

- `api/wordlists.ts`: `fetchWordLists(): Promise<WordListInfo[]>`, `fetchWordList(id): Promise<WordList>`, `fetchFirstImages(words: string[]): Promise<FirstImage[]>` (stückelt in 40er-Pakete).
- `wordListState.ts` (zustand-Store, lebt solange die Sitzung): `{ listId: string; filter: WordListFilter; selected: string[]; pictures: Record<string, FoundImageChoice | null> }` mit Aktionen `setList`, `setFilter`, `toggle(word)`, `selectAll(words)`, `clear()`; Vorgabe-Liste `nrw`.
- Eigene Liste: Auswahlfeld zeigt Länder, `abgen`, dann „Eigene: <Name>“ aus `wordsearchTopics`; „+ Eigene Liste“ öffnet Textfeld (Wörter je Zeile oder durch Komma) mit Name; „Als eigene Liste speichern“ speichert die Auswahl; Löschen über Knopf neben dem Auswahlfeld.
- Filterfelder mit `aria-label` genau: „Enthält alle von“, „Enthält eines von“, „Enthält nicht“, „Nur aus diesen Buchstaben“, „Beginnt mit“, „Endet auf“, „Silben von“, „Silben bis“, „Buchstaben von“, „Buchstaben bis“, „Nomen“ (Select: alle/nur Nomen/keine Nomen), Tag-Kontrollkästchen mit Label aus der Liste. Trefferliste: Kontrollkästchen je Wort (`aria-label` = Wort), Zähler „N Treffer“, „M ausgewählt“, Knöpfe „Alle“, „Keine“. Quelle als Zeile „Quelle: <publisher> – <title>“ mit Link.
- Unter 900 px Breite Filter über der Trefferliste.

- [ ] **Step 1: Failing tests** `wordListState.test.ts`: toggle/selectAll/clear; Wechsel der Liste leert die Auswahl nicht für Wörter, die es in der neuen Liste gibt (Schnittmenge bleibt).
- [ ] **Step 2:** FAIL → **Step 3:** Store + Dialog → **Step 4:** web-Unit grün, `pnpm -r typecheck`
- [ ] **Step 5:** e2e `e2e/wortlisten.spec.ts`: Dialog öffnen, NRW gewählt, „Enthält alle von“ = `ie` → Trefferzahl > 0 und jedes sichtbare Wort enthält „ie“; „Nur aus diesen Buchstaben“ = `m a l` zusätzlich → 0 oder nur passende; Auswahl zweier Wörter, „Als eigene Liste speichern“ „Test“ → Liste „Eigene: Test“ wählbar mit 2 Wörtern.
- [ ] **Step 6:** Commit `Wortlisten-Werkstatt: Listen, Filter, Auswahl`

### Task 6: Bilder holen, tauschen, aufs Blatt

**Files:**

- Create: `apps/web/src/components/wordlists/PicturePanel.tsx`
- Modify: `WordListDialog.tsx`, `apps/web/src/state/imageImport.ts` falls nötig

**Interfaces:**

- Consumes: `fetchFirstImages`, `ImageSearchPanel({ source, onPicked })`, `importImage(source, found): Promise<UploadedAsset>`, `insertUploadedImages(assets, at?)`.
- „Bilder holen“ (Knopf, aktiv bei ≥ 1 Auswahl) füllt `pictures` für Wörter ohne Eintrag; Raster je Wort: Vorschau (`previewUrl`) oder „kein Bild“, Knopf „Anderes Bild“ (öffnet `ImageSearchPanel` mit Wort als Suchtext und Quellenwahl BildWort/ARASAAC; Wahl ersetzt `pictures[word]` durch das übernommene Asset), Knopf „Aufs Blatt“; Ziehen: `draggable` mit demselben Datentyp, den die Bildsuche schon beim Ablegen auf der Seite nutzt (falls keiner existiert: Klick genügt, Ziehen entfällt – in der Übergabe nennen).
- `FoundImageChoice = { source: ImageSource; image: FoundImage; asset?: Asset }` – `asset` wird bei erster Übernahme gemerkt, damit ein Bild nicht doppelt importiert wird.
- Knopf „Alle aufs Blatt“: legt Bildfelder 30 mm breit in einem Raster auf die aktuelle Seite.

- [ ] **Step 1:** e2e (Bilddienst per `page.route('**/api/images/first', …)` und `**/api/images/import` nachgebildet): zwei Wörter, „Bilder holen“ → zwei Vorschauen; eins „kein Bild“; „Aufs Blatt“ → ein Bildfeld mehr auf der Seite.
- [ ] **Step 2:** FAIL → **Step 3:** umsetzen → **Step 4:** grün
- [ ] **Step 5:** Commit `Wortlisten-Werkstatt: Bilder holen und einfügen`

### Task 7: Übung erstellen – vorhandene Formate

**Files:**

- Create: `apps/web/src/components/wordlists/exercises.ts`, `apps/web/src/components/wordlists/exercises.test.ts`
- Modify: `WordListDialog.tsx`, `apps/web/src/state/actions.ts` (`InsertOptions` um `taskConfig?: Record<string, unknown>` und `patch?: Partial<Item>` erweitern; `insertItem` mischt sie nach `createItemOfType` ein)

**Interfaces:**

- `export type ExerciseId = 'wordSearch' | 'scramble' | 'crossword' | 'syllablePuzzle' | 'gapWords' | 'abcOrder' | 'pictureWrite' | 'wordPictureMatch'`
- `export function exerciseOptions(): { id: ExerciseId; label: string; needsPictures: boolean }[]` – Labels: Wortsuche, Schüttelwörter, Kreuzworträtsel, Silbenrätsel, Lückenwörter, ABC-Ordnen, Schreib das Wort zum Bild, Bild-Wort-Zuordnung.
- `export function exerciseInsert(id, words: WordEntry[], context: { pictures: Record<string, string /*assetId*/>; containsAll?: string }): InsertOptions[]` (rein, testbar):
  - wordSearch → `{ patch: { words: Wörter } }` für Werkzeug `wordSearch`
  - scramble → je Wort (höchstens 8) ein `letterCloud` mit `patch: { text: Wort }`
  - crossword → task `crossword`, `taskConfig.entries = words.map(w => ({ word: w, clue: '' }))`
  - syllablePuzzle → task, `taskConfig.words` = Silben-Schreibweise (`entry.syllables ?? syllables(word).join('=')`)
  - gapWords/abcOrder/pictureWrite/wordPictureMatch → task mit `taskConfig.words` (+ `pictures` für Bildformate, + `gaps: containsAll ? 'letters' : 'vowels'`, `letters: containsAll` bei gapWords)
- Bildformate: fehlen Bilder, holt der Dialog sie vorher (`fetchFirstImages` + `importImage`), Wörter ohne Bild werden weggelassen mit Hinweis „N Wörter ohne Bild ausgelassen“.

- [ ] **Step 1: Failing tests** `exercises.test.ts`: jede Art liefert das erwartete `InsertOptions` (Werte wie oben); scramble mit 10 Wörtern → 8 Einträge; syllablePuzzle nutzt `Ta=sche` aus der Liste.
- [ ] **Step 2:** FAIL → **Step 3:** umsetzen; Menü „Übung erstellen ▾“ im Dialog → **Step 4:** grün
- [ ] **Step 5:** e2e: Auswahl `Biene, Brief, Dieb` → „Übung erstellen“ → Wortsuche → Feld mit Wortliste enthält die drei Wörter.
- [ ] **Step 6:** Commit `Wortlisten-Werkstatt: Übungen aus der Auswahl`

### Task 8: Neue Aufgabenarten Lückenwörter und ABC-Ordnen

**Files:**

- Create: `packages/generators/src/generators/wordExercises.ts` (+ `.test.ts`), `packages/render/src/fields/wordExercises.tsx` (+ `.test.tsx`)
- Modify: alle Stellen der Verdrahtungs-Checkliste; Eigenschaften: Textfeld „Wörter (eines je Zeile)“ für beide; gapWords zusätzlich Select „Lücken“ (Vokale / bestimmte Buchstaben / zufällig) und Feld „Buchstaben“.

**Interfaces:**

- `GapWordsConfig = BaseTaskConfig & { words?: string[]; gaps?: 'vowels' | 'letters' | 'random'; letters?: string }`. Zeile 14 mm, zwei Spalten wenn Breite ≥ 120 mm. Slots je Wort `w{i}.p{k}` – Teile in Reihenfolge; Lücke = role `solution` (Wert = fehlende Buchstaben), Rest `given`. „vowels“: a e i o u ä ö ü und au ei eu ie als Einheit; „letters“: Einheiten aus `parseUnits(letters)`; „random“: ein Buchstabe je Wort (nicht der erste). Wort ohne Lücke → wird weggelassen, Warnung.
- `AbcOrderConfig = BaseTaskConfig & { words?: string[] }`. Slots `w{k}` (gemischt, given) und `o{k}` (solution, k-tes Wort alphabetisch, `localeCompare('de')`). Darstellung: Wörter oben als Reihe, darunter nummerierte Schreiblinien (12 mm).
- Zu viele Wörter: so viele wie passen, `warn('words', 'Es passen nur N Wörter ins Feld.')` aus `validate`? – nein, `validate` kennt keine Kapazität: Generator nimmt die ersten N; Eigenschaftsfeld zeigt „N von M Wörtern passen“.
- Render: Lücke = Unterstrich-Linie Breite ≈ Buchstaben × 3 mm, Lösung in Lösungsfarbe darüber (nur `showsSolution`).
- Selbstkontrolle: gapWords liefert die Lückenbuchstaben; abcOrder nichts.

- [ ] **Step 1: Failing tests** Generator: `Biene` mit `letters: 'ie'` → Teile `B`, `[ie]`, `ne`; `vowels` bei `Schule` → `Sch`, `[u]`, `l`, `[e]`; 100 Wörter in 170×60 → höchstens so viele Zeilen wie passen; abcOrder Lösung `['Apfel','Biene','Zebra']`. Render: Lücken leer im Druck, gefüllt in Lösung.
- [ ] **Step 2:** FAIL → **Step 3:** umsetzen + verdrahten → **Step 4:** `bash quick.sh` grün
- [ ] **Step 5:** Commit `Lückenwörter und ABC-Ordnen`

### Task 9: Neue Aufgabenarten mit Bildern

**Files:**

- Create: `packages/generators/src/generators/pictureExercises.ts` (+ test), `packages/render/src/fields/pictureExercises.tsx` (+ test)
- Modify: Verdrahtungs-Checkliste; `packages/model/src/validate.ts` (Bildbezüge in `task.config.pictures` prüfen wie `distractorAssetIds`, aber nur Warnung, kein Fehler – siehe Review Focus 4)

**Interfaces:**

- `PictureWordsConfig = BaseTaskConfig & { words?: string[]; pictures?: Record<string, string>; lines?: boolean }` für beide Arten.
- `pictureWrite`: Zellen je Wort `w{i}.img` (given, Wert = assetId) und `w{i}.word` (solution). Kacheln 40 mm breit, Bild 26 mm hoch, darunter Schreiblinie; so viele Spalten wie passen.
- `wordPictureMatch`: `l{i}` (given, assetId) links, `r{j}` (given, Wort, gemischt), `m{i}` (solution, Wert = j). Zeilenhöhe 24 mm. Lösung: Linien von Punkt links nach Punkt rechts in Lösungsfarbe.
- Render: Bild über `context.assetUrl?.(assetId)`; fehlt die URL, gestrichelter Kasten mit „Bild fehlt“ (nur Editor), im Druck leer.
- Wörter ohne Bild nimmt der Generator nicht auf.
- Selbstkontrolle: beide nichts.

- [ ] **Step 1: Failing tests:** Generator: nur Wörter mit Bild; `m{i}` zeigt auf das richtige Wort; Render: `<image>` mit `href` aus `assetUrl`; fehlende URL → Platzhalter im Editor, nichts im Druck; Validierung: fehlendes Asset → kein Fehler, Dokument gültig.
- [ ] **Step 2:** FAIL → **Step 3:** umsetzen → **Step 4:** `quick.sh` grün; Bildschirmfoto prüfen
- [ ] **Step 5:** Commit `Schreib das Wort zum Bild und Bild-Wort-Zuordnung`

### Task 10: Abschluss

- [ ] e2e: `wortlisten.spec.ts` um „Lückenwörter aus Auswahl mit ie“ (Lücken zeigen `ie` in der Lösung) und `Bild-Wort-Zuordnung` mit nachgebildetem Bilddienst ergänzen; `auswahl` 43, `ueben` KINDS.
- [ ] Volle e2e-Suite (Desktop, Android-Tablet, iPad), API-Server danach neu starten.
- [ ] CHANGELOG, `docs/entscheidungen.md` (eigene Listen = Wortsuche-Themen; Kopie statt Verknüpfung; BildWort vor ARASAAC; Länder ohne Liste), Hilfe-Dialog-Eintrag falls vorhanden.
- [ ] Commit; Lehrkraft fragen, ob gemergt werden soll.
