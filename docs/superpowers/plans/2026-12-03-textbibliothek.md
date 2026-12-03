# Textbibliothek Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Bibliothek wird zur Textbibliothek: rund 180 neu geschriebene Texte (Klasse 1–4,
bis zu drei Fassungen) mit Filtern nach Thema, Klasse, Länge, Textsorte und
Grammatik-Schwerpunkt; Einfügen als Lese- oder Abschreibtext; die Bilder fallen weg.

**Architecture:** Texte liegen als JSON je Thema in `packages/text/src/texts/`, werden vom
Server gelesen, gefiltert und über `/api/library/texts` ausgeliefert. Der Web-Dialog „Texte“
ersetzt `LibraryDialog`. Ein Vitest-Prüfskript sichert Wortzahlen, Schwerpunkt-Heuristiken und
Abdeckung.

**Tech Stack:** TypeScript, Vitest, Fastify + zod, React + zustand, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-03-textbibliothek-design.md`

## Global Constraints

- Texte neu geschrieben, CC0; keine Übernahme oder Nachahmung von Lesebuch-/Kinderbuchtexten.
- Themen-IDs: `familie, freundschaft, schule, tiere, natur, jahreszeiten, feste, sport, essen,
verkehr, berufe, koerper, reisen, fantasie, medien` (Namen laut Spec).
- Textsorten-IDs: `erzaehlung, sachtext, brief, tagebuch, anleitung, gedicht, raetsel`.
- Schwerpunkt-IDs: `nomen, verben, adjektive, pronomen, praesens, praeteritum, perfekt, futur,
woertliche-rede, satzarten, komposita, satzglieder`; `futur, pronomen, satzglieder` nur
  Klasse 3/4; `perfekt` ab Klasse 2; 0–2 je Text.
- Wortzahlen je Klasse (kurz/mittel/lang): 1: 15–30/31–50/51–80 · 2: 30–50/51–90/91–140 ·
  3: 50–90/91–150/151–220 · 4: 70–120/121–200/201–300. Gedicht/Rätsel: eine Fassung erlaubt.
- Abdeckung: jedes Thema × Klasse ≥ 2; jede Textsorte ≥ 10; jeder Schwerpunkt ≥ 8; ≥ 60 % der
  Nicht-Gedicht/Rätsel-Texte mit allen drei Fassungen.
- Absätze `\n\n`, Gedichtzeilen `\n`, Anführungszeichen „…“, aktuelle Rechtschreibung.
- Web spricht keine fremden Dienste an; immer deutsch; kein Dark Mode; Commits auf `texte`.
- Jeder Commit endet mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Filter „Länge = lang“ bei einem Text ohne lange Fassung → Text erscheint nicht; die Vorschau
   zeigt nur vorhandene Fassungen. Test in Task 1 und Task 3.
2. „Enthält“ sucht in allen Fassungen und im Titel, Groß/klein egal. Test in Task 1.
3. Rätsel einfügen → Lösung landet nicht auf dem Blatt. Test in Task 3.
4. Abschreibtext unten auf einer fast vollen Seite → Schreiblinien enden am Seitenrand, nichts
   ragt über die Seite. Test in Task 4.
5. Gedicht einfügen → Zeilenumbrüche bleiben als eigene Absätze erhalten. Test in Task 3.

---

### Task 1: Datenformat, Laden, Filtern, Prüfregeln

**Files:**

- Create: `packages/text/src/texts/index.ts`, `packages/text/src/texts/check.ts`,
  `packages/text/src/texts/texts.test.ts`, `packages/text/src/texts/<thema>.json` (nur Themen
  der 12 übernommenen Texte)
- Modify: `packages/text/src/library.ts` (Texte-Teil entfernen, Re-Export), `library.test.ts`,
  `scripts/copy-corpus.mjs` (auch `src/texts/*.json` → `dist/texts`), `packages/text/src/index.ts`

**Interfaces:**

- Produces:
  - `type TextLength = 'kurz' | 'mittel' | 'lang'`
  - `interface LibraryText { id; title; topic: TopicId; grade: 1|2|3|4; type: TextTypeId;
focus: FocusId[]; variants: Partial<Record<TextLength, string>>; solution?: string }`
  - `TOPICS, TEXT_TYPES, FOCI: { id; label }[]` (Reihenfolge wie Spec)
  - `LENGTH_RANGES: Record<1|2|3|4, Record<TextLength, [number, number]>>`
  - `libraryTexts(dir?): LibraryText[]` (liest alle JSON, cached)
  - `interface TextFilter { topic?; grade?; type?; focus?; length?: TextLength; contains? }`
  - `findTexts(filter, texts = libraryTexts()): LibraryText[]` sortiert nach Klasse, Titel
  - `textFacets(texts): { topics; types; foci: { id; label; count }[] }`
  - `checkText(text): string[]` (Problemliste, leer = gut), `checkCoverage(texts): string[]`
  - `countWords(text)` bleibt.

- [ ] **Step 1:** Tests: `findTexts({ length: 'lang' })` liefert nur Texte mit `variants.lang`;
      `contains: 'ameise'` findet „Die Ameise“ (Titel/alle Fassungen, Groß/klein egal);
      `focus: 'praeteritum'` filtert; `checkText` meldet: Wortzahl außerhalb `LENGTH_RANGES`,
      kurz ≥ mittel, `futur` in Klasse 2, mehr als 2 Schwerpunkte, wörtliche Rede mit < 2
      „…“-Paaren, Satzarten ohne `?` oder `!`, Klasse 1 mit mittlerer Satzlänge > 8, Gedicht mit
      < 4 Zeilen, Rätsel ohne `solution`, unbekannte IDs; Perfekt/Präteritum/Futur-Heuristik
      (Futur: „werde|wirst|wird|werden|werdet“ ≥ 3; Perfekt: „habe|hast|hat|haben|habt|bin|bist|
      ist|sind|seid“ + Wort auf `ge…t|ge…en` ≥ 3; Präteritum: kein Perfekt-Treffer-Übergewicht
      und ≥ 3 Wörter aus einer Liste häufiger Präteritumformen oder Endung `-te/-ten`). Alle
      Texte in den Dateien bestehen `checkText`; IDs eindeutig.
- [ ] **Step 2:** FAIL. **Step 3:** umsetzen; die 12 bisherigen Texte in JSON übernehmen,
      jeweils mit passenden IDs und Fassungen (fehlende Fassungen dürfen fehlen).
- [ ] **Step 4:** `pnpm --filter @abgen/text test` grün.
- [ ] **Step 5:** Commit `Textbibliothek: Datenformat, Filter und Prüfregeln`.

### Task 2: Server – Texte-Route, Bilder entfernen

**Files:** Modify `apps/server/src/routes/library.ts`, `apps/server/src/app.ts`,
`apps/server/src/phase4.test.ts`; Delete `assets/library/`.

**Interfaces:**

- `GET /api/library/texts?topic&grade&type&focus&length&contains` → `{ texts: LibraryText[],
facets }` (401 ohne Anmeldung, 400 bei ungültigen Werten). Bilder-Route, `/api/library/files`
  und `readImageLibrary` entfallen.

- [ ] **Step 1:** Tests: Filter kommen an; `length=xxl` → 400; `/api/library/images` → 404.
- [ ] **Step 2–4:** FAIL → umsetzen → `pnpm --filter @abgen/server test` grün.
- [ ] **Step 5:** Commit `Server: Textbibliothek, Bilder der Bibliothek entfernt`.

### Task 3: Web – Dialog „Texte“, Lesetext einfügen

**Files:** Create `apps/web/src/components/texts/TextLibraryDialog.tsx`,
`apps/web/src/components/texts/insertText.ts` (+ test), `apps/web/src/api/texts.ts`; Delete
`LibraryDialog.tsx`; Modify Einstiege (`palette.tsx` Label „Texte“, `commands.ts` Label
„Texte …“, `PencilCase.tsx`, `EditorView.tsx`, `palette.test`), `styles.css`,
`e2e/zusammenarbeit.spec.ts` (Bibliothek-Tests → neue Datei `e2e/texte.spec.ts`).

**Interfaces:**

- `textContent(entry, length): RichText` – Titel als fetter erster Absatz, je Absatz (`\n\n`)
  bzw. Gedichtzeile (`\n`) ein Absatz; nie `solution`.
- `insertLibraryText(entry, length, mode: 'read' | 'copy'): string[]` – `read` in Task 3,
  `copy` in Task 4.
- Dialog: `<dialog aria-label="Texte">`; Filter mit `aria-label` „Thema“, „Klasse“, „Länge“,
  „Textsorte“, „Schwerpunkt“, „Enthält“; Trefferliste (Region „Treffer“); Vorschau (Region
  „Vorschau“) mit Umschaltern „kurz/mittel/lang“ (nur vorhandene) und Knöpfen „Als Lesetext“,
  „Als Abschreibtext“.

- [ ] **Step 1:** Unit-Tests `textContent` (Titel fett, Gedicht-Zeilen, Rätsel ohne Lösung);
      e2e: Filter Klasse + Schwerpunkt verengt die Treffer, Umschalter zeigt Fassung, „Als
      Lesetext“ setzt ein Textfeld mit dem Titel.
- [ ] **Step 2–4:** FAIL → umsetzen → `quick.sh` grün, e2e `texte.spec.ts` grün; Bildschirmfoto.
- [ ] **Step 5:** Commit `Texte-Dialog: Filter, Vorschau, Lesetext`.

### Task 4: Abschreibtext

**Files:** Modify `apps/web/src/components/texts/insertText.ts` (+ test), `e2e/texte.spec.ts`.

**Interfaces:**

- `copyRows(text, grade, widthMm): number` – grobe Zeilenzahl: Zeichen je Zeile =
  `widthMm / (LINEATURE_STYLE[grade].rowHeight × 0.55)` für Klasse 1/2, für Klasse 3/4 mit
  Zeichenbreite 2,4 mm / 2,0 mm; plus eine Reservezeile.
- `copy`: Textfeld wie `read`, darunter `linedText` (`grade` = Textklasse, Breite 170), Höhe =
  Zeilen × (rowHeight + gap), höchstens bis
  Seitenunterkante minus Rand; beide ausgewählt.

- [ ] **Step 1:** Tests: `copyRows` wächst mit der Textlänge; Klasse 1 braucht mehr Zeilen als
      Klasse 4 für denselben Text; Abschreibtext auf fast voller Seite ragt nicht über den Rand.
- [ ] **Step 2–4:** FAIL → umsetzen → grün; Bildschirmfoto.
- [ ] **Step 5:** Commit `Texte: als Abschreibtext mit Schreiblinien einfügen`.

### Tasks 5–9: Texte schreiben (je drei Themen)

| Task | Themen                        |
| ---- | ----------------------------- |
| 5    | familie, freundschaft, schule |
| 6    | tiere, natur, jahreszeiten    |
| 7    | feste, sport, essen           |
| 8    | verkehr, berufe, koerper      |
| 9    | reisen, fantasie, medien      |

Je Thema 12 Texte: je Klasse 3. Über alle Themen eines Tasks: jede Textsorte mindestens
zweimal, jeder (für die Klasse zulässige) Schwerpunkt mindestens zweimal; wo sinnvoll alle
drei Fassungen. Schreibregeln der Spec gelten (Klasse 1 kurze Sätze, Fassungen erzählen
dasselbe, Sachtexte sachlich richtig, Gedichte mit Reim und Takt, Rätsel eindeutig).

- [ ] **Step 1:** Texte schreiben (JSON).
- [ ] **Step 2:** `pnpm --filter @abgen/text test` – alle neuen Texte bestehen `checkText`.
- [ ] **Step 3:** Stichprobe lesen: je Thema ein Text je Klasse auf Sprache, Schwerpunkt,
      Rechtschreibung.
- [ ] **Step 4:** Commit `Texte: <Themen>`.

### Task 10: Abdeckung, Doku, Abschluss

- [ ] **Step 1:** Test `checkCoverage(libraryTexts())` liefert `[]` (Mindestwerte der Spec);
      Anzahl der Texte im Test festhalten.
- [ ] **Step 2:** CHANGELOG, `docs/entscheidungen.md` (Themen/Sorten/Schwerpunkte, Längen,
      Bilder entfallen), Hilfe-Dialog.
- [ ] **Step 3:** Volle e2e (Desktop, Android-Tablet, iPad), API-Server neu starten.
- [ ] **Step 4:** Commit; Lehrkraft fragen, ob gemergt werden soll.
