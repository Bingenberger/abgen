# Ohne digitales Arbeitsblatt – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Das digitale Arbeitsblatt (Spieler, Abgaben, Vorlesen/Link-Felder, Offline) verschwindet aus abgen; Tafelbild und alles für den Druck bleiben.

**Architecture:** Schemaversion 3 mit Migration 2→3 entfernt digitale Felder und Angaben aus Dokumenten. Darstellung, Server und Web-App verlieren die zugehörigen Pfade. Ein abmeldender Service Worker räumt installierte Geräte auf.

**Tech Stack:** TypeScript, Zod, React, Fastify, Vitest, Playwright; pnpm-Workspace.

**Spec:** `docs/superpowers/specs/2026-11-30-ohne-digitales-blatt-design.md`

## Global Constraints

- `CURRENT_SCHEMA_VERSION` wird `3`; `MIGRATIONS[2]` führt 2→3; bestehende Migrationen bleiben unverändert.
- Tafelbild (`BoardView`, `/board/<id>`, `item.board`, `hidden.board`, `output: "board"`) bleibt unverändert funktionsfähig.
- Tabellen `play_codes`/`submissions` bleiben in `apps/server/src/db/schema.ts` und in der Datenbank; keine Drizzle-Migration.
- Jeder Task endet mit grüner Typprüfung, Lint und den Tests seines Pakets; am Ende die volle E2E-Suite.

## Review Focus

- Dokument mit `audio`-Feld, das Mitglied einer Gruppe ist oder Ziel von Ankern/Verknüpfungen (`linkedItemIds`) → nach der Migration keine verwaisten Verweise, `checkReferences` leer (Task 1).
- Dokument mit `setup.output: "digital"` → wird `"paper"`, Druck unverändert (Task 1).
- Gerät mit installiertem altem Service Worker → nach dem Update lädt es die neue App, nicht die zwischengespeicherte (Task 4).
- Alte Adresse `/play/<Code>` → verständliche Seite statt Absturz oder leerer Seite (Task 4).
- Teilen-Dialog ohne Spielcodes → Teilen-Link und PDF funktionieren weiter (Task 4).

---

### Task 1: Modell – Schemaversion 3

**Files:** Modify `packages/model/src/items.ts` (audio/link entfernen, `hidden.digital` entfernen), `packages/model/src/page.ts:72` (`digital` entfernen), `packages/model/src/document.ts` (`CURRENT_SCHEMA_VERSION = 3`, `output: ['paper','board']`), `packages/model/src/validate.ts` (audio-Prüfung entfernen), `packages/model/src/migrate.ts`; Create `packages/model/src/migrateDigital.ts`; Remove `packages/model/src/targets.ts` + `targets.test.ts`, wenn nur Spieler/Play-Route sie nutzen; Test `packages/model/src/migrate.test.ts`; Doku `docs/ARBEITSAUFTRAG.md` (Feldtabelle).

**Interfaces:** Produces `migrateDigital(doc: Raw): Raw` als `MIGRATIONS[2]`.

- [ ] **Step 1: Tests** in `migrate.test.ts`, Beschreibung „Migration 2→3: ohne digitales Blatt“:
  - `entfernt Vorlesen- und Link-Felder samt Verweisen` (Gruppe mit Audio-Feld → Mitglied entfernt, Gruppe mit nur noch einem Mitglied bleibt gültig bzw. leere Gruppe entfällt; `linkedItemIds` und `anchors` ohne entfernte IDs; `checkReferences` leer)
  - `macht aus output "digital" "paper"`
  - `entfernt hidden.digital und page.digital, behält hidden.paper/board`
  - `Ergebnis besteht Schema 3`; der No-op-Test bleibt für Version 3.
- [ ] **Step 2:** `pnpm --filter @abgen/model test` → neue Tests FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Modelltests PASS.
- [ ] **Step 5: Commit** `Modell: ohne digitales Blatt, Schemaversion 3`

### Task 2: Darstellung – keine digitalen Felder, kein Modus „digital“

**Files:** `packages/render/src/fields/index.tsx` (Fälle `audio`, `link`), zugehörige Feld-Komponenten in `packages/render/src/fields/media.tsx`, `packages/render/src/context.ts:17,138` (`RenderMode` ohne `'digital'`), `packages/render/src/fields/placeholder.tsx` (Bezeichnungen), `packages/render/src/preview.ts` (Farben), `packages/render/src/fields/fields.test.tsx`.

- [ ] **Step 1:** Tests, die Audio/Link zeichnen, entfernen; Test `qr zeichnet einen QR-Code zur Adresse` bleibt/ergänzen.
- [ ] **Step 2–4:** Umsetzen, `pnpm --filter @abgen/render test` PASS, Typprüfung render.
- [ ] **Step 5: Commit** `Darstellung: ohne Vorlesen- und Link-Felder`

### Task 3: Server – ohne Spieler-Routen

**Files:** Remove `apps/server/src/routes/play.ts`; Modify `apps/server/src/app.ts` (Registrierung), `apps/server/src/repositories/types.ts` (`PlayRepository`, `PlayCodeRecord`, `SubmissionRecord`, `Storage.play`), `memory.ts`, `postgres.ts`; `apps/server/src/db/schema.ts` bleibt (Kommentar: Tabellen ruhen); Tests `apps/server/src/phase4.test.ts` u. a. anpassen.

- [ ] **Step 1: Test** `GET /api/play/ABCD liefert 404` (vorher 404 für unbekannten Code? dann `POST /api/documents/:id/play-codes` → 404).
- [ ] **Step 2–4:** Umsetzen, Server-Tests PASS.
- [ ] **Step 5: Commit** `Server: ohne Spieler-Routen (Tabellen bleiben)`

### Task 4: Web – Spieler, Abgaben, Offline entfernen

**Files:** Remove `apps/web/src/views/PlayerView.tsx`, `apps/web/src/components/player/*`, `apps/web/src/state/playerStore.ts` (+Test), `apps/web/src/api/submissions.ts` (+Test); Modify `apps/web/src/App.tsx` (`playRequest` → Hinweisseite „Digitale Arbeitsblätter gibt es nicht mehr“), `apps/web/src/api/client.ts` (Play-/Submission-Aufrufe), `apps/web/src/components/ShareDialog.tsx` (nur Teilen-Link), `apps/web/src/components/Toolbar.tsx` + `apps/web/src/state/factories.ts` + `PropertiesPanel.tsx` + `apps/web/src/commands/commands.ts` (Vorlesen/Link weg; QR-Hinweis „QR-Code zu einer Adresse“), `PageSetupDialog.tsx` (Ausgabe „digital“), `apps/web/public/sw.js` (abmeldender Worker: `install` → `skipWaiting`, `activate` → alle Caches löschen, `registration.unregister()`, Clients neu laden), `apps/web/src/main.tsx` (keine Registrierung; vorhandene Registrierungen abmelden).

- [ ] **Step 1: Tests:** Unit `App: /play/<Code> zeigt den Hinweis` (Render-Test wie `App.test.tsx`); E2E in Task 5.
- [ ] **Step 2–4:** Umsetzen, `pnpm --filter @abgen/web test` und Typprüfung PASS.
- [ ] **Step 5: Commit** `Web: ohne digitales Arbeitsblatt und Offline-Betrieb`

### Task 5: E2E, Doku, Gesamtprüfung

**Files:** Remove `e2e/digital.spec.ts`, `e2e/offline.spec.ts`; Modify `e2e/editor.spec.ts`, `e2e/speichern.spec.ts`, `e2e/unterricht.spec.ts` (digitale Teile streichen), neue E2E in `e2e/editor.spec.ts`: `Teilen-Dialog zeigt nur noch den Teilen-Link` und `alte Spieladresse zeigt einen Hinweis`; Doku `README.md`, `docs/architektur.md` (Abschnitt „Digitales Arbeitsblatt“ ersetzen), `CHANGELOG.md`.

- [ ] **Step 1:** E2E-Tests schreiben/anpassen.
- [ ] **Step 2:** `pnpm build && npx playwright test` → grün (bekannt unzuverlässig: iPad-Zoomtest).
- [ ] **Step 3: Commit** `Ohne digitales Blatt: E2E, Doku, Changelog`
