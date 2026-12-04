# Anleitung für KI-Assistenten – Arbeitsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine Anleitung, mit der eine generative KI gültige `.ablatt`-Dateien baut, die die
eingebauten Funktionen von abgen nutzen. Dazu nimmt abgen solche Dateien zuverlässig an.

**Architecture:** `docs/ki-anleitung.md` entsteht aus einem von Hand geschriebenen Teil 1
(`docs/ki-anleitung/teil-1.md`) und einem aus dem Code erzeugten Teil 2. Ein Vitest-Test in
`apps/web` baut sie, vergleicht sie mit der eingecheckten Datei und prüft die Beispiele.
Beim Einlesen füllen Server und Browser leere Übungen mit `fillTasks`. Die Übersicht zeigt die
genauen Probleme einer abgelehnten Datei. Die Hilfe beider Fassungen bietet die Anleitung zum
Herunterladen.

**Tech Stack:** TypeScript, zod 4 (`z.toJSONSchema`), Vitest, React, Playwright, fflate.

**Spec:** `docs/superpowers/specs/2026-12-04-ki-anleitung-design.md`

## Global Constraints

- Oberfläche und Anleitung auf Deutsch; JSON-Schlüssel und -Werte unverändert.
- Kein Dunkelmodus; keine personenbezogenen Daten an fremde Dienste.
- Commit-Nachrichten enden mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Nur auf dem Zweig `ki-anleitung` committen; nicht pushen; Merge nur nach Rückfrage.
- Server-Verhalten außer den genannten Änderungen unverändert; volle Server-e2e am Ende.

## Review Focus

- KI-Dokument ohne optionale Felder (`frames`, `groups`, `assets` fehlen): Defaults greifen, Einlesen klappt.
- Übung mit unvollständiger `config` (fehlende Schlüssel): verständliche Problemmeldung statt Absturz in `fillTasks`.
- Asset-Eintrag ohne Bilddatei im ZIP: Einlesen klappt, Bild fehlt sichtbar, kein Absturz.
- Doppelte Feld-IDs über Seiten hinweg: Problemmeldung oder sichere Übernahme, kein stilles Überschreiben.
- Sehr viele Probleme (> 10): Liste gekürzt mit „… und N weitere“.

---

### Task 1: Leere Übungen beim Einlesen füllen

**Files:**

- Modify: `apps/server/src/routes/exchange.ts` (nach `parseBody`), `apps/web/src/backend/browser/exchange.ts` (`unpackDocument`)
- Test: `apps/server/src/routes/exchange.test.ts` (oder bestehende Import-Tests), `apps/web/src/backend/browser/exchange.test.ts`

**Interfaces:**

- Consumes: `fillTasks(document: WorksheetDocument): WorksheetDocument` aus `@abgen/generators`.
- Produces: Beide Einlesewege liefern Dokumente, in denen jede `task` mit `resolved.length === 0` gefüllt ist. Sicherungen (laufen über `unpackDocument`) ebenso.

- [ ] **Step 1: Tests** – je Weg: `.ablatt` mit einer `task` (`kind: 'operations'`, `mode: 'generated'`, Standard-`config`, `resolved: []`) einlesen → gespeichertes Dokument hat `resolved.length > 0`. Zweiter Fall: `config` fehlt ein Pflichtschlüssel → 422 „Arbeitsblatt ist ungültig“ mit Problemen, kein 500. Dritter Fall: Dokument ohne `frames`, `groups`, `assets` → wird eingelesen. Vierter Fall: Asset-Eintrag ohne Datei im ZIP → wird eingelesen. Fünfter Fall: zwei Felder mit derselben ID → 422 mit Problem (die Prüfung in `validate.ts` gibt es schon; der Test sichert, dass sie beim Einlesen greift).
- [ ] **Step 2:** Rot. **Step 3:** `fillTasks` nach erfolgreichem Prüfen aufrufen; wirft `fillTasks`, 422 mit `problems: [{ path: 'pages.<p>.items.<i>', message }]`.
- [ ] **Step 4:** Grün; `pnpm --filter @abgen/server test`, `pnpm --filter @abgen/web test`.
- [ ] **Step 5: Commit** – „Einlesen: leere Übungen erzeugen“.

### Task 2: Probleme einer abgelehnten Datei anzeigen

**Files:**

- Create: `apps/web/src/components/ImportProblems.tsx`, Test `ImportProblems.test.tsx`
- Modify: `apps/web/src/api/serverApi.ts` (`importDocument` gibt `problems` an `ApiError` weiter), `apps/web/src/views/DocumentListView.tsx`

**Interfaces:**

- Produces: `ImportProblems({ problems }: { problems: { path: string; message: string }[] })` – Liste der ersten 10 als `<li><code>{path}</code>: {message}</li>`, darunter „… und N weitere“ bei mehr als 10; Text markierbar.
- DocumentListView merkt sich bei `importFile` neben `error` die `problems` aus `ApiError` und zeigt `ImportProblems` unter der Fehlermeldung; neue Aktion leert beides.

- [ ] **Step 1: Tests** – `ImportProblems` mit 12 Problemen zeigt 10 Einträge und „… und 2 weitere“; `serverApi.importDocument` mit Antwort `422 { error, problems }` (gemocktes `fetch`) wirft `ApiError` mit diesen `problems`.
- [ ] **Step 2:** Rot. **Step 3:** Umsetzen. **Step 4:** Grün; Lint.
- [ ] **Step 5: Commit** – „Übersicht: Probleme beim Einlesen genau anzeigen“.

### Task 3: Erzeugter Teil und Prüftest der Anleitung

**Files:**

- Create: `apps/web/src/ki/guide.ts`, `apps/web/src/ki/guide.test.ts`, `docs/ki-anleitung/teil-1.md` (Gerüst mit einem Beispiel)
- Modify: Root-`package.json` (Skript `ki-anleitung`: `UPDATE_KI_ANLEITUNG=1 pnpm --filter @abgen/web exec vitest run src/ki/guide.test.ts`)

**Interfaces:**

- Produces: `buildGuide(part1: string): string` – Teil 1, dann `## Teil 2: Nachschlagen (erzeugt – nicht von Hand ändern)` mit Abschnitten:
  - Schriften: Tabelle `ID | Name | Art` aus `FONTS`.
  - Aufgabenarten: je Art Kennung, deutscher Name (Liste in `state/factories.ts`), Standard-`config` aus `defaultTaskConfig` als JSON.
  - Text-Effekte: die `type`-Werte aus `textEffectSchema` mit ihren Feldern (aus dem JSON-Schema).
  - Piktogramme: `PICTOGRAM_SYMBOLS`.
  - Lineatur: Klassen 1–4 mit Zeilenhöhe aus `LINEATURE_STYLE`.
  - JSON-Schema von `document.json`: `z.toJSONSchema(worksheetDocumentSchema, { io: 'input', unrepresentable: 'any' })` in einem ```json-Block.
- Produces: `exampleDocuments(markdown: string): unknown[]` – liest alle Blöcke, die mit ```json ablatt-beispiel beginnen.
- Test:
  - (a) `buildGuide(teil-1.md)` gleicht `docs/ki-anleitung.md`; mit `UPDATE_KI_ANLEITUNG=1` schreibt er die Datei statt zu vergleichen.
  - (b) Jedes Beispiel besteht `parseIncomingDocument` und `fillTasks` ohne Fehler; danach hat jede `task` `resolved.length > 0`.
  - (c) Jede Aufgabenart aus `TASK_KINDS` kommt in Teil 2 vor; jede Schrift aus `FONT_IDS` ebenso.

- [ ] **Step 1:** Test schreiben. **Step 2:** Rot (Modul fehlt). **Step 3:** `guide.ts` umsetzen, Gerüst Teil 1, `pnpm ki-anleitung`. **Step 4:** Grün.
- [ ] **Step 5: Commit** – „KI-Anleitung: erzeugter Teil und Prüftest“.

### Task 4: Teil 1 schreiben

**Files:**

- Modify: `docs/ki-anleitung/teil-1.md`, `docs/ki-anleitung.md` (erzeugt)

**Inhalt** (Spec, Abschnitt „Aufbau der Anleitung“):

- Auftrag an die KI; ZIP-Aufbau mit `manifest.json`-Beispiel; Bilder: `assets/<sha256>` und Eintrag in `document.assets` (Hash = SHA-256 der Bytes, Mime, Maße, Lizenz).
- Koordinaten in mm, Seitenformat und Ränder, Kopfzeile, `schemaVersion`, IDs, `seed`, Textinhalt als ProseMirror-JSON (`doc` → `paragraph` → `text`, Marken für fett/kursiv).
- „Eingebaute Funktion statt Nachbau“ mit kurzem Beispiel je: Silbenfarben, Silbenbögen, Vokalpunkte, Hervorheben, Lückentext, Buchstabensalat/Umkehren, Lineatur, Übungen (nur Vorgaben, `resolved: []`), Lösungsfelder, Lerngruppen, Piktogramme, Wortsuchsel, Buchstabenwolke, Tabelle, Nummerierung, `syllableOverrides`.
- Tabelle „Wann welches Feld“.
- Drei Beispiele als ```json ablatt-beispiel: Leseblatt mit Silbenfarben und Lückentext; Rechenblatt mit zwei Übungen, Lösungsblatt und Lerngruppen; zweiseitiges Heft mit Lineatur und Piktogramm.
- Prüfliste vor dem Abliefern.

- [ ] **Step 1:** Beispiele zuerst einfügen, `pnpm --filter @abgen/web exec vitest run src/ki/guide.test.ts` → rot, wo ein Beispiel ungültig ist; Beispiele korrigieren, bis (b) grün.
- [ ] **Step 2:** Übrigen Text schreiben; `pnpm ki-anleitung`; Test grün; `prettier --check docs/ki-anleitung*`.
- [ ] **Step 3: Commit** – „KI-Anleitung: Regeln und Beispiele“.

### Task 5: Anleitung in der Hilfe, Doku, Gesamtprüfung

**Files:**

- Modify: `apps/web/src/components/HelpDialog.tsx`, `README.md`, `CHANGELOG.md`
- Test: `apps/web/src/components/HelpDialog.test.tsx` (neu oder erweitert), `e2e-html/html.spec.ts`

**Interfaces:**

- HelpDialog: unter „Wo finde ich was?“ Eintrag `<dt>Anleitung für KI-Assistenten</dt>` mit Satz „Gib sie einer KI zusammen mit deinem Auftrag; sie baut dann eine .ablatt, die du über „Arbeitsblatt einlesen“ öffnest.“ und Knopf „Anleitung herunterladen“. Inhalt per dynamischem `import('../../../../docs/ki-anleitung.md?raw')` (eigener Chunk; in der HTML-Fassung eingebettet), gespeichert über `saveBlob` als `abgen-ki-anleitung.md` (`text/markdown`).
- e2e-html: Knopf lädt `abgen-ki-anleitung.md` herunter, Inhalt beginnt mit der Überschrift aus Teil 1; das erste Beispiel aus der Anleitung als `.ablatt` gezippt (`manifest.json` + `document.json`) einlesen → Editor zeigt Silbenfarben (`.ab-syllable` o. ä. vorhanden) bzw. gefüllte Übung (kein „Aufgabe noch nicht erzeugt“).

- [ ] **Step 1:** Tests. **Step 2:** Rot. **Step 3:** Umsetzen; README-Abschnitt „Mit einer KI Arbeitsblätter bauen lassen“, CHANGELOG.
- [ ] **Step 4:** Volle Prüfung: `pnpm build && pnpm build:html && pnpm typecheck && pnpm lint && pnpm test && pnpm test:e2e:html`, Format der geänderten Dateien, ganze Server-e2e auf drei Geräten.
- [ ] **Step 5: Commit** – „KI-Anleitung in der Hilfe; Doku“.
