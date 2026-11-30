# Bildbearbeitung und Upload vom Smartphone – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bildeditor-Dialog (Zuschneiden, Drehen, Spiegeln, Verpixeln, Balken, Effekte) mit Ergebnis als neues Bild, dazu Upload vom Smartphone per QR-Code.

**Architecture:** Reine Pixel-Bibliothek im Web (`apps/web/src/images/edit.ts`, aus dem Grundschulbuch übernommen), Dialog `ImageEditor` erzeugt PNG/JPEG und lädt es über `POST /api/assets` hoch; Aktion `applyImageEdit` tauscht Bild und Höhe in einem Schritt. Server hält Smartphone-Uploads token-gebunden im Arbeitsspeicher; der Rechner holt sie ab und gibt sie in den Reiter „Hochladen“.

**Tech Stack:** TypeScript, React, Zustand/Immer, Fastify (+ @fastify/multipart), Vitest, Playwright, qrcode-generator.

**Spec:** `docs/superpowers/specs/2026-11-30-bildbearbeitung-design.md`

## Global Constraints

- Ergebnisbild: längste Seite höchstens 2000 px; PNG, wenn das Ergebnis transparente Pixel hat, sonst JPEG (Qualität 0.9).
- Name des neuen Bildes: `<alter Name> (bearbeitet)`, Schlagwort `bearbeitet`, Lizenz unverändert vom Ausgangsbild.
- Bildfeld: optionales `edit: { sourceAssetId, steps, effects }`; keine neue Schemaversion.
- Nach dem Übernehmen: Breite, x, y bleiben; Höhe = Breite × (Ergebnishöhe / Ergebnisbreite); `crop` alle 0, `flip` beide false; ein Undo-Schritt.
- Smartphone-Token: 15 Minuten gültig, an die Person gebunden; Bilder PNG/JPEG/WebP ≤ 10 MB, höchstens 20 je Token; nur im Arbeitsspeicher.
- Handy-Seite `/handy/<Token>` ohne Anmeldung; verkleinert auf längste Seite 2000 px (JPEG) vor dem Senden.
- Rechner fragt alle 2 s nach, solange der Reiter „Hochladen“ offen ist.

## Review Focus

- Bild, dessen Ausgangsbild (`edit.sourceAssetId`) nicht mehr im Dokument ist → Editor startet beim aktuellen Bild, kein Absturz (Task 3).
- Gesperrtes Bildfeld → Doppelklick öffnet keinen Editor (Task 3).
- Token einer anderen Person abfragen → 404, keine Bilder (Task 4).
- Abgelaufenes Token auf dem Handy → verständliche Meldung statt leerer Seite (Task 5).
- SVG als Ausgangsbild (BildWort) → Editor zeichnet es über das Canvas, Ergebnis PNG mit Transparenz (Task 3).

---

### Task 1: Modell `edit` und richtiger Zuschnitt beim Zeichnen

**Files:** Modify `packages/model/src/items.ts` (imageItemSchema), `packages/render/src/fields/image.tsx`; Test `packages/model/src/items.test.ts` (oder vorhandene Schematests), `packages/render/src/fields/fields.test.tsx`.

**Interfaces:** Produces `ImageEdit = { sourceAssetId: string; steps: EditStep[]; effects: Partial<Record<EffectId, number>> }` als Zod-Schema `imageEditSchema` in `items.ts`; `EditStep` = rotate{dir:1|-1} | flip | crop{x,y,w,h} | bar{x,y,w,h} | pixel{r, pts:[number,number][]}; `EffectId` = 'bright'|'contrast'|'vivid'|'pale'|'scan'|'gray'|'sepia'|'warm'|'cold'|'invert'. Exportiert `EFFECT_IDS`.

- [ ] Test: Bildfeld mit `edit` besteht das Schema; ohne `edit` auch; `edit` mit Effekt „blau“ fällt durch.
- [ ] Test (render): Zuschnitt `left: 0.2`, Rest 0 → `<img>` hat `width: 125%` und `left: -25%` (absolut positioniert, kein `clip-path`, kein Skalieren um die Mitte); Zuschnitt oben 0.5 → `height: 200%`, `top: -100%`.
- [ ] FAIL sehen, umsetzen (img absolut: width = 100/(1−l−r) %, left = −l·width, entsprechend vertikal; Spiegeln weiter über `transform: scale`), PASS.
- [ ] Commit `Bildfeld: Bearbeitungsschritte merken, einseitiger Zuschnitt zeichnet richtig`

### Task 2: Pixel-Bibliothek

**Files:** Create `apps/web/src/images/edit.ts`, `apps/web/src/images/edit.test.ts`.

**Interfaces:** Produces `Pixels = {width, height, data: Uint8ClampedArray}`, `Rect = {x,y,w,h}`, `EFFECTS`, `EFFECT_DEFAULTS`, `EXCLUSIVE`, `toggleEffect(effects, id)`, `applyEffects(img, effects)`, `rotate`, `flip`, `crop`, `bar`, `pixelate`, `applyStep`, `render(img, steps, effects): Pixels` (Eingabe unverändert), `resultSize(w, h, steps)`, `editFromItem(item: ImageItem): {steps, effects}` (Zuschnitt/Spiegel eines älteren Feldes als erste Schritte; vorhandenes `item.edit` gewinnt). Typen `EditStep`/`EffectId` aus `@abgen/model`.

- [ ] Tests: `rotate` 2×1 → 1×2 mit richtiger Pixelfolge (beide Richtungen); `flip`; `crop` relativ; `bar` färbt #111; `pixelate` macht einen Block einheitlich; `scan` macht Mittelgrau weiß/schwarz-nah; `toggleEffect` schließt `gray` aus, wenn `scan` an; `render` lässt Eingabe unverändert; `resultSize` nach rotate+crop; `editFromItem` mit crop {left .1,…} → crop-Schritt {x:.1,…}, mit flip.horizontal → flip-Schritt.
- [ ] FAIL, umsetzen (Port aus `grundschulbuch/src/lib/image-edit.mjs`), PASS.
- [ ] Commit `Bildbearbeitung: Pixel-Bibliothek`

### Task 3: Editor-Dialog und Übernahme

**Files:** Create `apps/web/src/components/ImageEditor.tsx`; Modify `apps/web/src/state/actions.ts` (`applyImageEdit`), `apps/web/src/components/Canvas.tsx` (Doppelklick auf `image`), `apps/web/src/components/properties/fields.tsx` (Knopf „Bild bearbeiten …“, Zuschnitt-/Spiegeln-Felder entfernen), ein Store `apps/web/src/state/imageEditStore.ts` (`{ itemId: string | null; open(id); close() }`), Einbindung des Dialogs in `EditorView.tsx`, `styles.css`; Tests `apps/web/src/state/actions.test.ts`, `e2e/grundfelder.spec.ts`.

**Interfaces:** Consumes Task 1/2. Produces `applyImageEdit(itemId: string, asset: Asset, size: {width:number;height:number}, edit: ImageEdit): void`.

- [ ] Unit-Test `applyImageEdit`: Feld 40×40 bei (10,20), Ergebnis 400×200 → assetId neu, Asset im Dokument, Höhe 20, x/y/Breite gleich, crop 0, flip false, `edit` gesetzt; ein `undo` stellt alles wieder her.
- [ ] Unit-Test: gesperrtes Feld bleibt unverändert.
- [ ] FAIL, umsetzen, PASS.
- [ ] Dialog: Werkzeuge Zuschneiden (Rahmen mit Ecken ziehen, Seitenverhältnisse Frei/Quadrat/4:3/3:4/16:9, „Zuschnitt übernehmen“), Links/Rechts drehen, Spiegeln, Verpixeln (Pinsel), Balken (Rechteck ziehen), Effekte als Umschalter mit Stärke-Regler, Rückgängig, Abbrechen, „Übernehmen“. Vorschau auf längste Seite 1200 px; Ergebnis aus Original mit längster Seite 2000 px. Startpunkt: Original `edit.sourceAssetId` wenn im Dokument, sonst aktuelles Bild (dann `editFromItem`). Upload über `uploadImage`, dann `applyImageEdit`.
- [ ] Doppelklick aufs Bild (nicht gesperrt) und Knopf in den Eigenschaften öffnen den Editor.
- [ ] E2E „Bild bearbeiten: drehen und übernehmen“: Bild einfügen (PNG 40×20 px), Doppelklick, „Rechts drehen“, „Übernehmen“ → Feld hochkant (Höhe > Breite), Eigenschaft „Bild“ endet auf „(bearbeitet)“; Strg+Z stellt querformat wieder her.
- [ ] Typprüfung, Lint, Web-Tests PASS. Commit `Bildeditor: Zuschneiden, Drehen, Verpixeln, Effekte`

### Task 4: Server – Smartphone-Uploads

**Files:** Create `apps/server/src/phoneUploads/store.ts`, `apps/server/src/routes/phoneUploads.ts`, `apps/server/src/phoneUploads.test.ts`; Modify `apps/server/src/app.ts`.

**Interfaces:** Produces Routen

- `POST /api/phone-uploads` (angemeldet) → `201 {token, expiresAt}`
- `POST /api/phone-uploads/:token` (multipart `file`, ohne Anmeldung) → `201 {count}`; `404` unbekannt/abgelaufen; `413` zu groß; `415` Format; `429` mehr als 20
- `GET /api/phone-uploads/:token` (Besitzer) → `{images: [{index, mime, size}], expiresAt}`; fremd/abgelaufen `404`
- `GET /api/phone-uploads/:token/:index` (Besitzer) → Bilddaten mit `Content-Type`, `nosniff`
- `PhoneUploadStore` mit `create(userId, now)`, `add(token, image, now)`, `list(token, userId, now)`, `get(token, userId, index, now)`; abgelaufene Tokens werden bei jedem Zugriff entfernt. Token: 32 Zeichen base64url aus `randomBytes(24)`.

- [ ] Tests: anlegen + Handy-Upload + Liste + Abruf; fremde Person → 404; nach 15 min → 404 (Uhr injizierbar); SVG → 415; 21. Bild → 429; ohne Anmeldung anlegen → 401.
- [ ] FAIL, umsetzen, PASS; Server-Typprüfung.
- [ ] Commit `Server: Bilder vom Smartphone annehmen`

### Task 5: Web – QR-Code im Reiter „Hochladen“ und Handy-Seite

**Files:** Create `apps/web/src/api/phoneUploads.ts`, `apps/web/src/components/PhoneUpload.tsx`, `apps/web/src/views/PhoneUploadView.tsx`; Modify `apps/web/src/App.tsx` (`phoneUploadRequest(location)` → `{token}` für `/handy/<Token>`; Seite vor Anmeldung), `ImageUploadDialog.tsx` (PhoneUpload im Reiter „Hochladen“, eingegangene Bilder → wie `initialFiles` in die Dateiliste), `styles.css`; Tests `apps/web/src/App.test.tsx`, `e2e/grundfelder.spec.ts`.

**Interfaces:** Consumes Task 4.

- [ ] Unit-Test `phoneUploadRequest`: `/handy/abc_DEF-123…` → token; `/handy/` → null.
- [ ] E2E „Foto vom Smartphone kommt im Dialog an“: Dialog öffnen, QR-Bild und Link sichtbar; Link in zweiter Seite (ohne Cookies: neuer Kontext) öffnen, Datei wählen → „1 Bild gesendet“; im Dialog erscheint die Datei in der Liste mit Lizenz „eigenes Foto“; „Einfügen“ legt das Bild ins Blatt.
- [ ] E2E: `/handy/ungueltig` → Meldung „Dieser Link ist abgelaufen“.
- [ ] FAIL, umsetzen, PASS.
- [ ] Commit `Bilder vom Smartphone per QR-Code`

### Task 6: Doku und Gesamtprüfung

**Files:** `CHANGELOG.md`, `README.md` bzw. Hilfe (`apps/web/src/components/HelpDialog.tsx`, falls Bilder dort beschrieben), `PLATFORM.md` (Hinweis: ein Serverprozess für Smartphone-Uploads).

- [ ] `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test` grün.
- [ ] `pnpm build && npx playwright test` grün (bekannt unzuverlässig: iPad-Zoomtest).
- [ ] Commit `Bildbearbeitung: Doku und Changelog`
