# abgen als einzelne HTML-Datei – Arbeitsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein zweiter Build von `apps/web` erzeugt `abgen.html`: abgen ohne Server, Daten in
IndexedDB, veröffentlicht über GitHub Pages; die Server-Fassung bleibt unverändert.

**Architecture:** Alle Serverzugriffe der Web-App laufen über ein `Backend`-Objekt. Ein
Vite-Alias `#backend` zeigt je nach Build auf `src/backend/server.ts` (heutige `fetch`-Aufrufe)
oder `src/backend/browser/index.ts` (IndexedDB, eingebettete Daten, direkte Bildsuche).
`capabilities` blendet in der HTML-Fassung aus, was es ohne Server nicht gibt.
`vite-plugin-singlefile` packt alles in eine Datei.

**Tech Stack:** React 19, Vite, TypeScript, Vitest, Playwright, pnpm-Workspace; neu:
`vite-plugin-singlefile`, `fake-indexeddb` (dev), `fflate` in `apps/web`.

**Spec:** `docs/superpowers/specs/2026-12-04-html-einzeldatei-design.md`

## Global Constraints

- Server-Fassung: Verhalten unverändert; nach jedem Task `pnpm typecheck`, `pnpm lint`,
  `pnpm test` grün; vor dem Merge die ganze e2e-Suite auf allen drei Geräten.
- In der Server-Fassung spricht der Browser nie selbst mit Bilddiensten.
- Die HTML-Fassung spricht nur mit `api.arasaac.org`, `static.arasaac.org` und
  `symbole.urff.app` (alle senden `Access-Control-Allow-Origin: *`, geprüft am 2026-12-04),
  ohne `User-Agent`-Kopf (vermeidet CORS-Vorabanfragen). Keine anderen externen Anfragen.
- `abgen.html` läuft unter `file://` (Chrome, Firefox, Safari) und unter GitHub Pages; keine
  Pfad-Adressen (`/board/…`), nur Parameter (`?druck=`, `?tafel=`); kein Service Worker, kein
  Manifest.
- Größe von `abgen.html` höchstens 20 MB (Build bricht sonst ab).
- `.ablatt`-Format unverändert (ZIP: `manifest.json`, `document.json`, `assets/<sha256>`;
  `EXCHANGE_VERSION` wie im Server).
- Sicherungsdatei: `abgen-sicherung-JJJJ-MM-TT.zip`; Erinnerung nach 14 Tagen mit Änderungen.
- „Sicherung einlesen“ fügt hinzu, überschreibt nie.
- Ausgeblendet (keine toten Knöpfe): Anmeldung, Konten, Passwort, Teilen per Link,
  Schulbibliothek, gemeinsames Bearbeiten, Handy-Upload, Schulgalerie, Fassungen.
- Sprache der Oberfläche Deutsch; kein Dark Mode; Commits enden mit
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; Branch `html-fassung`, nie pushen.

## Review Focus

1. **Bild im Blatt, aber nicht in IndexedDB** (kaputte Sicherung, Import ohne Bilddatei): Das
   Blatt öffnet, das Bildfeld zeigt den Platzhalter, nichts stürzt ab → Test in Task 4.
2. **Speichern scheitert** (Speicher voll, IndexedDB im privaten Fenster gesperrt): Die
   Speicher-Meldung des Editors erscheint mit deutscher Erklärung, der Editor-Zustand bleibt →
   Test in Task 3.
3. **Bilddienst nicht erreichbar oder blockiert:** „Die Bildsammlung ist gerade nicht
   erreichbar.“, die Suche bleibt bedienbar → Test in Task 4.
4. **Fremde oder kaputte Datei bei „Sicherung einlesen“ / „Arbeitsblatt einlesen“:** klare
   Meldung, vorhandene Blätter unberührt; teilweise kaputte Sicherung liest die guten Blätter
   ein und nennt die Zahl der übersprungenen → Test in Task 5.
5. **Zwei Tabs mit demselben Blatt:** Der zuletzt gespeicherte Stand gewinnt vollständig
   (kein Mischzustand aus zwei Ständen in der Datenbank) → Test in Task 3.

---

### Task 1: Naht `#backend` – Server-Fassung über das Backend-Objekt

**Files:**

- Create: `apps/web/src/backend/types.ts`, `apps/web/src/backend/server.ts`,
  `apps/web/src/backend/index.ts`
- Modify: `apps/web/src/api/client.ts`, `apps/web/src/api/assets.ts`,
  `apps/web/src/api/wordlists.ts`, `apps/web/src/api/texts.ts`,
  `apps/web/src/state/spellStore.ts`, `apps/web/src/text/spellcheck.ts`,
  `apps/web/src/fonts/fontFaces.ts`, `apps/web/vite.config.ts`, `apps/web/vitest.config.*`
  (falls vorhanden), `apps/web/tsconfig.json`
- Test: `apps/web/src/backend/server.test.ts`

**Interfaces:**

- Produces (`backend/types.ts`):

```ts
export interface Capabilities {
  accounts: boolean;
  share: boolean;
  schoolLibrary: boolean;
  collaboration: boolean;
  phoneUpload: boolean;
  revisions: boolean;
  schoolGallery: boolean;
  pdfService: boolean;
  localBackup: boolean;
}
export type Api = typeof serverApi; // das heutige `api`-Objekt aus client.ts, unverändert
export interface Backend {
  capabilities: Capabilities;
  api: Api;
  images: {
    assetUrl(asset: Asset | undefined): string | undefined;
    upload(file: File, fields: UploadFields): Promise<UploadedAsset>;
    search(source: ImageSource, query: string, page?: number): Promise<ImageSearchResult>;
    previewUrl(source: ImageSource, url: string): string;
    importFound(source: ImageSource, item: FoundImage): Promise<UploadedAsset>;
    firstImages(words: readonly string[]): Promise<FirstImage[]>;
  };
  wordLists: { list(): Promise<WordListInfo[]>; get(id: string): Promise<WordList> };
  texts(filter: TextFilter): Promise<{ texts: LibraryText[]; facets: TextFacets }>;
  personalDictionary: { load(): Promise<string[]>; save(words: string[]): Promise<void> };
  dictionaryFiles(locale: Locale): Promise<{ aff: string; dic: string } | null>;
  fontUrl(fontId: FontId, file: string): string;
}
```

- `backend/index.ts`: `export { backend } from '#backend';`
- Bestehende Exporte bleiben mit gleicher Signatur und delegieren: `api` (= `backend.api`),
  `assetUrl`, `uploadImage`, `searchImages`, `previewUrl`, `importImage`, `fetchWordLists`,
  `fetchWordList`, `fetchFirstImages`, `fetchTexts`, `loadPersonalDictionary`,
  `useSpellStore.addWord`, `FONT_BASE_URL`-Nutzer → `backend.fontUrl`.
- Alias: `#backend` → `src/backend/server.ts`, außer `mode === 'html'` →
  `src/backend/browser/index.ts` (Task 3 legt die Datei an; bis dahin nur der Server-Zweig).
  `tsconfig` `paths` zeigt auf `server.ts`; beide Umsetzungen enden mit `satisfies Backend`.

- [ ] **Step 1: Test schreiben** – `server.test.ts`: `backend.capabilities` hat alle neun
      Felder `true` außer `localBackup: false`; `backend.images.assetUrl({ hash: 'ab12', … })`
      ergibt `'/api/assets/ab12'`; `backend.fontUrl('andika', 'OFL.txt')` ergibt
      `'/fonts/andika/OFL.txt'`.
- [ ] **Step 2: Rot laufen lassen** – `pnpm --filter @abgen/web vitest run src/backend` →
      FAIL (Modul fehlt).
- [ ] **Step 3: Umsetzen** – Code aus den `api/*`-Dateien nach `backend/server.ts` verschieben
      (Verhalten gleich), Aufrufer über die alten Exporte weiter bedienen.
- [ ] **Step 4: Grün** – `pnpm typecheck && pnpm lint && pnpm test` grün.
- [ ] **Step 5: e2e-Stichprobe** – `e2e/drucken.spec.ts`, `e2e/bilder*.spec.ts`,
      `e2e/texte.spec.ts`, `e2e/sprache.spec.ts` auf desktop-chromium grün.
- [ ] **Step 6: Commit** – „Web: Serverzugriffe über das Backend-Objekt“.

### Task 2: Gemeinsame Bausteine aus dem Server lösen

**Files:**

- Create: `packages/images/` (package.json, tsconfig, `src/index.ts`, `src/sources.ts`,
  `src/sources.test.ts`) – Gerüst wie `packages/text`
- Modify: `apps/server/src/images/sources.ts` (nur noch Galerie-Zweig und Weiterleitung),
  `apps/server/src/routes/imageSearch.ts`, `apps/server/src/routes/documents.ts`,
  `apps/server/src/routes/exchange.ts`, `packages/model/src/index.ts`, neue Datei
  `packages/model/src/parseDocument.ts`, Build-Reihenfolge (Root-`package.json`,
  `.github/workflows/ci.yml`, Dockerfile falls er Pakete einzeln aufzählt)

**Interfaces:**

- Produces (`@abgen/images`): `searchArasaac(query, page, config)`,
  `searchBildwort(query, page, config)`, `ExternalSource = 'arasaac' | 'bildwort'`,
  `searchExternal(source, query, page, config): Promise<SearchResult>`,
  `trustedExternalUrl(source, url): boolean`, Typen `FoundImage`, `SearchResult`,
  `SourceError`, `SourceConfig` mit neuem Feld `userAgent?: string` (nur gesetzt → Kopf
  gesendet; Server setzt den heutigen Wert).
- Produces (`@abgen/model`): `parseDocument(body: unknown): { ok: true; document:
WorksheetDocument } | { ok: false; problems: { path: string; message: string }[] }` – der
  heutige Inhalt von `parseBody`; `parseBody` im Server ruft ihn auf.
- Produces (`@abgen/model`): `EXCHANGE_VERSION`, `ExchangeManifest`, `exchangeFileName(title)`
  aus `exchange.ts` verschoben.

- [ ] **Step 1:** Vorhandene Tests (`sources.test.ts`, Austausch-/Dokument-Tests des Servers)
      an die neuen Orte ziehen; neuer Test: ohne `userAgent` sendet die Suche keinen
      `User-Agent`-Kopf (eigene `fetch`-Attrappe in `SourceConfig.fetch`).
- [ ] **Step 2:** Rot laufen lassen (Paket fehlt).
- [ ] **Step 3:** Verschieben, Server auf die Pakete umstellen.
- [ ] **Step 4:** `pnpm build && pnpm test` grün; Server-Tests unverändert grün.
- [ ] **Step 5: Commit** – „Bildquellen, Dokumentprüfung und .ablatt-Kopf als gemeinsame
      Bausteine“.

### Task 3: Browser-Speicher – Blätter, Vorlagen, Wörterbuch

**Files:**

- Create: `apps/web/src/backend/browser/db.ts`, `…/browser/documents.ts`,
  `…/browser/templates.ts`, `…/browser/dictionary.ts`, `…/browser/index.ts`
- Test: `apps/web/src/backend/browser/documents.test.ts`, `templates.test.ts`,
  `dictionary.test.ts` (mit `import 'fake-indexeddb/auto'`)

**Interfaces:**

- Consumes: `Backend`, `Api`, `parseDocument`, `pagePreviewSvg` (`@abgen/render`),
  `STARTER_TEMPLATES` (`@abgen/model`), `newId`.
- Produces: `openDatabase(name = 'abgen'): Promise<IDBDatabase>` mit Stores `documents`
  (Schlüssel `id`; Wert `{ id, title, body, revision, updatedAt, preview, tags, output }`),
  `assets` (Schlüssel `hash`; `{ hash, blob, meta }`), `templates`, `settings`
  (Schlüssel-Wert: `dictionary`, `defaultTemplateId`, `favorites`, `lastBackupAt`,
  `changedSinceBackup`). Version 1.
- `browserBackend.api` erfüllt `Api` vollständig: `authState()` →
  `{ needsFirstAccount: false, registrationOpen: false }`; `me()` →
  `{ user: { id: 'lokal', email: '', displayName: 'Ich', role: 'teacher', mustChangePassword:
false, active: true } }`; Dokument-, Vorlagen- und Wörterbuch-Methoden wie die Server-Routen
  (gleiche Rückgabeformen, gleiche Fehlermeldungen, `ApiError(404, …)` für Unbekanntes,
  `ApiError(422, …, problems)` bei ungültigem Dokument); alles ohne Browser-Gegenstück
  (Konten, Teilen, Schule, Fassungen, `printPdf`) wirft
  `ApiError(501, 'In der HTML-Fassung nicht verfügbar.')`.
- `saveDocument` schreibt in **einer** Transaktion; jede Schreiboperation setzt
  `changedSinceBackup = true`; beim ersten Speichern einmal `navigator.storage?.persist?.()`.
- `capabilities`: alles `false` außer `localBackup: true`.

- [ ] **Step 1: Tests** – `documents.test.ts`: anlegen → `listDocuments()` enthält Titel und
      `preview` beginnt mit `<svg`; speichern erhöht `revision`; `listDocuments('Herbst')` filtert
      nach Titel; `copyDocument` legt „<Titel> (Kopie)“ an (wie Server); `deleteDocument` →
      `getDocument` wirft `ApiError` 404; ungültiges Dokument → 422 mit `problems`;
      **Review Focus 5:** zwei `saveDocument` mit verschiedenen Ständen nacheinander → gelesen
      wird genau der zweite; **Review Focus 2:** IndexedDB-`put` wirft `QuotaExceededError`
      (Store-Methode per `vi.spyOn` ersetzen) → `saveDocument` wirft `ApiError(507,
'Der Speicher des Browsers ist voll. Sichere deine Blätter und lösche alte.')`.
      `templates.test.ts`: eingebaute Vorlagen erscheinen mit `builtIn: true`; eigene Vorlage
      speichern, Favorit, Standardvorlage, `createFromTemplate`. `dictionary.test.ts`: speichern
      und laden von `syllables`, `spelling`, `wordsearchTopics`.
- [ ] **Step 2:** Rot laufen lassen.
- [ ] **Step 3:** Umsetzen. Alias-Zweig `mode === 'html'` in `vite.config.ts` aktivieren.
- [ ] **Step 4:** Tests grün; `pnpm typecheck` grün.
- [ ] **Step 5: Commit** – „HTML-Fassung: Blätter, Vorlagen und Wörterbuch im Browser“.

### Task 4: Browser-Bilder – Hochladen, Bildersuche, Anzeige

**Files:**

- Create: `apps/web/src/backend/browser/assets.ts`, `…/browser/imageSearch.ts`
- Test: `apps/web/src/backend/browser/assets.test.ts`, `imageSearch.test.ts`

**Interfaces:**

- Consumes: `@abgen/images` (`searchExternal`, `trustedExternalUrl`, ohne `userAgent`),
  Store `assets`.
- Produces: `storeImage(blob: Blob, meta): Promise<UploadedAsset>` (Hash per
  `crypto.subtle.digest('SHA-256')`, Breite/Höhe per `createImageBitmap`, SVG nur nach der
  Prüfung `svgIsSafe` – aus `apps/server/src/assets/images.ts` in `@abgen/images`
  verschieben, falls dort Node-frei, sonst mit `DOMParser` nachbauen; Höchstgröße
  `MAX_SOURCE_IMAGE`); `ensureAssetUrls(hashes: string[]): Promise<void>` füllt eine
  `Map<hash, objectURL>`; `images.assetUrl` liest synchron daraus (`undefined`, wenn das Bild
  fehlt). `api.getDocument`, `api.templateDocument` und `importDocument` rufen
  `ensureAssetUrls` vor dem Zurückgeben auf.
- `images.previewUrl(source, url)` → `url` selbst (nur vertrauenswürdige Adressen);
  `images.search` nur `arasaac`/`bildwort`; `images.firstImages` wie die Server-Route
  `/api/images/first` (Reihenfolge der Quellen, 4 parallel); `importFound` lädt `item.full`
  per `fetch(…, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' })` und
  speichert mit Lizenz aus dem Treffer.

- [ ] **Step 1: Tests** – gleiche Datei zweimal hochgeladen → gleicher Hash, ein Eintrag;
      `assetUrl` nach `ensureAssetUrls` beginnt mit `blob:`; **Review Focus 1:** Dokument mit
      `assets`-Eintrag ohne Blob → `getDocument` löst auf, `assetUrl` ist `undefined`;
      SVG mit `<script>` wird abgelehnt mit Meldung wie im Server; **Review Focus 3:** `fetch`
      wirft `TypeError` → `search` wirft `SourceError('Die Bildsammlung ist gerade nicht
erreichbar.')`; ARASAAC-404 → leere Trefferliste; `firstImages(['Hund','Xyz'])` liefert für
      unbekanntes Wort `{ source: null, image: null }`.
- [ ] **Step 2:** Rot. **Step 3:** Umsetzen. **Step 4:** Grün.
- [ ] **Step 5: Commit** – „HTML-Fassung: Bilder im Browser, Bildersuche direkt“.

### Task 5: `.ablatt` und Sicherung im Browser

**Files:**

- Create: `apps/web/src/backend/browser/exchange.ts`, `apps/web/src/backend/browser/backup.ts`
- Test: `exchange.test.ts`, `backup.test.ts`

**Interfaces:**

- Consumes: `fflate` (`zipSync`, `unzipSync`), `EXCHANGE_VERSION`, `ExchangeManifest`,
  `exchangeFileName`, `parseDocument`, `storeImage`.
- Produces: `api.exportDocument(id)` → `{ blob, fileName }` (Dateiname wie Server);
  `api.importDocument(file)` → `{ id, title }` mit Fehlermeldungen wie die Server-Route
  (415 „Das ist keine gültige .ablatt-Datei.“, 422 „In der Datei fehlt das Arbeitsblatt
  (document.json).“); `writeBackup(): Promise<{ blob: Blob; fileName: string }>` (ZIP:
  `blaetter/<id>.ablatt` je Blatt, `vorlagen/<id>.ablatt`, `einstellungen.json` mit
  Wörterbuch, Favoriten, Standardvorlage; setzt `lastBackupAt`, `changedSinceBackup = false`);
  `readBackup(file: File): Promise<{ documents: number; templates: number; skipped: number }>`
  (immer neue IDs, Wörterbuch wird vereinigt, nichts überschrieben); `backupDue(now: Date):
Promise<boolean>` = `changedSinceBackup && (lastBackupAt fehlt || älter als 14 Tage)`.
- Diese drei hängen an `backend.backup?: { write; read; due }` (in `Backend` optional ergänzen;
  Server: nicht gesetzt).

- [ ] **Step 1: Tests** – Export → Import ergibt gleiches Dokument (neue ID) samt Bild;
      `.ablatt` aus der Server-Fassung (Testdatei unter `apps/web/src/backend/browser/fixtures/`,
      vom Server-Exporttest erzeugt) liest sich ein; Sicherung mit 2 Blättern, 1 Vorlage →
      `readBackup` in leerer Datenbank liefert `{ documents: 2, templates: 1, skipped: 0 }`;
      zweimal einlesen → 4 Blätter (nichts überschrieben); **Review Focus 4:** Textdatei als
      Sicherung → Fehler „Das ist keine abgen-Sicherung.“, Datenbank unverändert; Sicherung mit
      einem kaputten `document.json` → `skipped: 1`, Rest eingelesen; `backupDue`: frisch
      gesichert → `false`, 15 Tage später ohne Änderung → `false`, mit Änderung → `true`.
- [ ] **Step 2:** Rot. **Step 3:** Umsetzen. **Step 4:** Grün.
- [ ] **Step 5: Commit** – „HTML-Fassung: .ablatt und Sicherung im Browser“.

### Task 6: Eingebettete Daten, Schriften, Wörterbücher und der Einzeldatei-Build

**Files:**

- Create: `apps/web/src/backend/browser/builtins.ts`, `apps/web/scripts/check-html-size.mjs`
- Modify: `apps/web/vite.config.ts`, `apps/web/package.json` (Skript `build:html`),
  Root-`package.json` (Skript `build:html`), `apps/web/index.html` falls Manifest/SW dort
  eingebunden
- Test: `apps/web/src/backend/browser/builtins.test.ts`

**Interfaces:**

- `wordLists.list/get` aus `builtInWordLists()`/`builtInWordList(id)` (`@abgen/text`), Fehler
  „Diese Wortliste gibt es nicht.“; `texts(filter)` aus `findTexts`, `libraryTexts`,
  `textFacets` mit derselben Filterauswertung wie `apps/server/src/routes/library.ts`.
- Schriften: `import.meta.glob('../../../../../assets/fonts/*/*.{woff2,txt}', { query:
'?inline' | '?raw', eager: true })` → `fontUrl(id, file)` liefert `data:`-URL (woff2) bzw.
  `data:text/plain`-URL (Lizenz). Keine ttf.
- Wörterbücher: `import.meta.glob('…/assets/dictionaries/*/index.{aff,dic}', { query: '?raw',
eager: true })` → `dictionaryFiles(locale)`.
- `pnpm build:html` → `vite build --mode html --outDir dist-html` mit
  `vite-plugin-singlefile`, ohne `staticAssets`-Kopie, ohne `sw.js`/Manifest, ohne Sourcemaps;
  danach `node apps/web/scripts/check-html-size.mjs` (bricht über 20 MB mit Meldung ab);
  Ergebnis `apps/web/dist-html/index.html`, zusätzlich kopiert als `abgen.html`.

- [ ] **Step 1: Test** – `builtins.test.ts`: `texts({})` liefert 180 Texte; `wordLists.list()`
      enthält `nrw`; `fontUrl('andika', …woff2)` beginnt mit `data:font/woff2`.
- [ ] **Step 2:** Rot. **Step 3:** Umsetzen.
- [ ] **Step 4:** `pnpm build:html` läuft durch; `ls -la apps/web/dist-html` zeigt genau
      `index.html` und `abgen.html`, Größe ≤ 20 MB; `grep -c '/api/' dist-html/index.html` → 0
      Treffer außerhalb des Server-Zweigs (Alias greift); normaler `pnpm build` unverändert.
- [ ] **Step 5: Commit** – „HTML-Fassung: eingebettete Daten und Einzeldatei-Build“.

### Task 7: Oberfläche ohne Server – Start, Ausblenden, Sicherungshinweis, Datenschutz, Hilfe

**Files:**

- Modify: `apps/web/src/App.tsx`, `apps/web/src/views/DocumentListView.tsx`,
  `apps/web/src/views/EditorView.tsx`, `apps/web/src/commands/commands.ts`,
  `apps/web/src/commands/menu.ts`, `apps/web/src/components/ImageSearchPanel.tsx`,
  `apps/web/src/components/editor/PencilCase.tsx`, `apps/web/src/components/HelpDialog.tsx`,
  `apps/web/src/state/collab.ts`
- Create: `apps/web/src/components/BackupBanner.tsx`
- Test: `apps/web/src/commands/menu.test.ts` (ergänzen), `BackupBanner.test.tsx`

**Interfaces:**

- Consumes: `backend.capabilities`, `backend.backup`.
- Ausblenden je Fähigkeit: `accounts` → Anmeldung, Konten-Reiter, Passwort/Abmelden in der
  Kopfzeile (App startet direkt in der Blattliste mit dem lokalen Nutzer aus `api.me()`);
  `share` → Teilen-Link-Bereich im `ShareDialog` (Datei-Bereich bleibt); `schoolLibrary` →
  Schulbibliothek in der Übersicht; `collaboration` → `CollabMenu`, keine WebSocket-Verbindung;
  `phoneUpload` → Handy-Knopf; `revisions` → `file.revisions`; `schoolGallery` → Quelle
  „Schulgalerie“; Befehle mit fehlender Fähigkeit erscheinen weder im ☰ Menü noch in der
  Befehlssuche.
- `BackupBanner` (nur mit `backend.backup`): immer sichtbarer Satz „Deine Blätter liegen nur in
  diesem Browser. Sichere sie regelmäßig.“ mit Knöpfen „Alle Blätter sichern“ und „Sicherung
  einlesen“; ist `due()` wahr, zusätzlich hervorgehoben „Letzte Sicherung vor über 14 Tagen.“
  Nach dem Einlesen Meldung „2 Blätter und 1 Vorlage eingelesen.“ (bzw. „… 1 übersprungen“).
- Tafelbild: `EditorView.tsx:106` und `ShareDialog.tsx:127` öffnen heute `/board/<id>`; in
  beiden Fassungen künftig `?tafel=<id>` relativ zur aktuellen Datei
  (`new URL('?tafel=' + id, location.href)`), weil Pfade unter `file://` ins Leere führen.
  Server-e2e zum Tafelbild muss danach weiter grün sein.
- Bildersuche: Vor der ersten Suche (Merker in `settings`) Hinweis mit Text aus der Spec:
  direkte Verbindung zu ARASAAC und BildWort, Links zu deren Datenschutzseiten
  (`https://arasaac.org/privacy-policy`, `https://symbole.urff.app/hilfe#datenschutz`), Knopf
  „Verstanden“.
- Hilfe (HTML-Fassung): Abschnitt „Über diese Fassung“: Daten im Browser, Sicherung, Drucken;
  Lizenzen der Schriften (Link zur Schriften-Übersicht), Wortlisten-Quellen, ARASAAC
  CC BY-NC-SA 4.0, BildWort CC BY 4.0, Link `https://github.com/Bingenberger/abgen`.

- [ ] **Step 1: Tests** – `menu.test.ts`: mit Fähigkeiten der HTML-Fassung fehlt
      `file.revisions` im sichtbaren Menü, alle übrigen Einträge bleiben; `BackupBanner.test.tsx`:
      zeigt den Satz, mit `due: true` den Hinweis, Klick „Alle Blätter sichern“ ruft `write`.
- [ ] **Step 2:** Rot. **Step 3:** Umsetzen. **Step 4:** Grün; Server-e2e
      `e2e/oberflaeche.spec.ts`, `e2e/drucken.spec.ts` auf desktop-chromium grün.
- [ ] **Step 5: Commit** – „HTML-Fassung: Oberfläche ohne Server“.

### Task 8: Drucken über den Browser

**Files:**

- Create: `apps/web/src/print/printInPage.tsx`, `apps/web/src/components/BrowserPrintHint.tsx`
- Modify: `apps/web/src/views/PrintView.tsx` (Darstellung von der Ladelogik trennen:
  `PrintSheets({ document, options })`), Druckdialog-Komponente
  (`apps/web/src/components/PrintDialog.tsx` o. ä.), globale CSS-Datei
- Test: `apps/web/src/print/printInPage.test.tsx`

**Interfaces:**

- Produces: `printInPage(document: WorksheetDocument, options: PrintOptions): Promise<void>` –
  hängt `#print-root` an `body`, rendert dort `PrintSheets`, wartet auf Schriften
  (`document.fonts.ready`) und Bilder, ruft `window.print()`, räumt bei `afterprint` auf.
  Druck-CSS: `@media print { body > :not(#print-root) { display: none } }`, `@page { size:
<Format des Blatts>; margin: 0 }`.
- Ohne `capabilities.pdfService` ruft der Druckdialog `printInPage` statt `api.printPdf`.
  Vor dem ersten Druck (Merker in `settings`) `BrowserPrintHint`: „Damit das Blatt
  maßstabsgetreu wird: Ränder ‚Keine‘, Skalierung ‚100 %‘, Hintergrundgrafiken an. Ein PDF
  bekommst du über ‚Als PDF speichern‘.“ mit „Verstanden“.
- Lösungsblatt, Varianten, Niveau, zwei auf einer Seite wie im Server-Druck (dieselben
  `PrintOptions`).

- [ ] **Step 1: Test** – `printInPage` mit Zwei-Seiten-Dokument und `mode: 'both'` rendert
      vier `.sheet` in `#print-root`, ruft `window.print` (Attrappe) einmal, entfernt
      `#print-root` nach `afterprint`.
- [ ] **Step 2:** Rot. **Step 3:** Umsetzen. **Step 4:** Grün; Server-e2e Druck unverändert.
- [ ] **Step 5: Commit** – „HTML-Fassung: Drucken über den Browser“.

### Task 9: Playwright-Projekt „html“ über `file://`

**Files:**

- Create: `playwright.html.config.ts`, `e2e-html/html.spec.ts`, `e2e-html/helpers.ts`
- Modify: Root-`package.json` (Skript `test:e2e:html`)

**Interfaces:**

- Eigene Konfiguration ohne Server: `use.baseURL` leer, Tests öffnen
  `file://<Repo>/apps/web/dist-html/index.html`; Projekte desktop-chromium und
  desktop-firefox; Bilddienste über `page.route('https://api.arasaac.org/**', …)` und
  `symbole.urff.app/**` mit festen Antworten; jede andere externe Anfrage lässt den Test
  scheitern (`page.on('request')`).

- [ ] **Step 1: Tests** – (a) Start ohne Anmeldung, Übersicht mit Sicherungshinweis;
      (b) neues Blatt, Text und Übung einfügen, `page.reload()` → beides noch da; (c) zweite
      Seite, „Als Datei herunterladen (.ablatt)“, in der Übersicht wieder einlesen → 2 Seiten;
      (d) „Alle Blätter sichern“ → Download `abgen-sicherung-*.zip`; neue Browser-Sitzung,
      „Sicherung einlesen“ → Blatt da; (e) Bildersuche: Datenschutzhinweis, Suche „Hund“
      (Attrappe), Bild übernehmen, neu laden → Bild sichtbar; (f) Drucken: Hinweis erscheint,
      `window.print` (per `page.addInitScript` ersetzt) wird aufgerufen, `#print-root` enthält
      die Seiten; (g) Tafelbild öffnet in neuem Tab und zeigt das Blatt; ☰ Menü ohne „Fassungen …“, kein Teilen-Link, keine Anmeldung, kein
      Konten-Reiter; (h) keine Anfrage an andere Adressen als `file://`, `data:`, `blob:` und
      die zwei Bilddienste.
- [ ] **Step 2:** `pnpm build:html && pnpm test:e2e:html` – erst rot, wo Funktionen fehlen;
      Lücken in den Tasks 3–8 beheben, nicht im Test.
- [ ] **Step 3:** Grün auf beiden Projekten.
- [ ] **Step 4: Commit** – „e2e: HTML-Fassung über file://“.

### Task 10: Veröffentlichung über GitHub Pages und Dokumentation

**Files:**

- Create: `.github/workflows/pages.yml`
- Modify: `README.md`, `CHANGELOG.md`, `docs/entscheidungen.md`

**Interfaces:**

- `pages.yml`: Auslöser `push` auf `main` und `workflow_dispatch`; Rechte `pages: write`,
  `id-token: write`, `contents: read`; Schritte: Checkout, pnpm/Node wie in `ci.yml`,
  `pnpm install --frozen-lockfile`, `pnpm build:html`, Playwright installieren,
  `pnpm test:e2e:html`, `actions/upload-pages-artifact` mit `apps/web/dist-html`,
  `actions/deploy-pages`. `concurrency: pages`.
- README: Abschnitt „Ohne Server nutzen“ (Adresse `https://bingenberger.github.io/abgen/`,
  Datei `abgen.html`, Daten im Browser, Sicherung) und für die Lehrkraft der einmalige Schritt
  „Settings → Pages → Source: GitHub Actions“.

- [ ] **Step 1:** Workflow schreiben; `npx actionlint .github/workflows/pages.yml` (falls
      verfügbar) ohne Fehler; YAML mit `node -e` parsebar.
- [ ] **Step 2:** README, CHANGELOG (Abschnitt „HTML-Fassung“), Entscheidungen (Weg A,
      Naht `#backend`, Druck im Browser, Sicherungsformat) ergänzen; `prettier --write`.
- [ ] **Step 3:** Volle Prüfung: `pnpm build && pnpm build:html && pnpm typecheck && pnpm lint
&& pnpm test && pnpm test:e2e:html`, dann die ganze Server-e2e-Suite auf allen drei Geräten
      (iPad-Ausreißer einzeln wiederholen).
- [ ] **Step 4: Commit** – „GitHub Pages: HTML-Fassung veröffentlichen; Doku“.
