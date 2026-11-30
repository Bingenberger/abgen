# Architektur

## Überblick

```
apps/web      Editor (React, Vite)        → liest/schreibt Dokumente über /api
apps/server   API, Dokumentspeicher       → PostgreSQL (jsonb), Assets im Dateisystem
              PDF-Dienst (eigener Container mit Chromium)
packages/model       Dokumentmodell, Zod-Schemas, Migrationen, Schrift-Registry
packages/generators  Aufgabengeneratoren, seedbarer PRNG
packages/text        Silben und Text-Effekte
packages/render      gemeinsamer Renderer (Geometrie, Felder, Druck-CSS) für Editor, PDF und Player
```

Ein Dokument, vier Ausgaben (Anhang A.1): Arbeitsblatt, Lösungsblatt, digitales Blatt und
Tafelbild lesen dasselbe Dokument. `packages/render` liefert dafür die gemeinsame
Geometrie, damit Editor und PDF dieselben Maße verwenden.

## PDF-Druck (Phase 4)

```
Editor  --POST /api/documents/:id/pdf-->  API  --POST /render-->  PDF-Dienst (Chromium)
                                           |                            |
                                   Render-Token (5 min)       GET /print/:id?mode=…&token=…
                                                                        |
                                                                   web (Editor)
```

Der PDF-Dienst kennt weder Konto noch Sitzung. Die API legt für jeden Auftrag einen
kurzlebigen Token in `shares` ab; damit darf die Druckansicht genau dieses eine Blatt laden.
Nach dem Druck wird der Token gelöscht. Chromium druckt mit `preferCSSPageSize`, die
Seitengröße kommt aus `pageCss()` in `packages/render` – mit Beschnittzugabe wächst die Seite
um 3 mm je Kante und bekommt Schnittmarken.

Varianten entstehen in der Druckansicht: `variantDocument()` erzeugt die Aufgaben mit dem
jeweiligen `variantIndex` neu, sodass ein Druckauftrag mehrere Blätter in einem PDF liefert.

## Einheiten

Alle Längen sind Millimeter mit 0,1 mm Auflösung, gemessen vom Inhaltsbereich innerhalb der
Ränder. Im Browser wird in der CSS-Einheit `mm` gezeichnet, damit 100 % Zoom der realen
Blattgröße entspricht. `contentBox()` spiegelt bei `duplex` die seitlichen Ränder auf
geraden Seiten.

## Zustand im Editor

`apps/web/src/state/editorStore.ts` hält das offene Dokument (Zustand + Immer), Undo/Redo
läuft über Immer-Patches, Speichern und Revisionen über `useAutosave`.

## Determinismus

Jeder Generator und jeder zufällige Text-Effekt zieht seinen Seed aus
`hash(document.seed, item.id, reseed, variantIndex)` (`seedFor()` in `packages/generators`).
Gleiches Dokument ⇒ gleiches Blatt. Variante 0 ist der gespeicherte Stand; Varianten für
Tafelbild und Serienblätter werden berechnet und nicht gespeichert.

## Datenbank

Tabellen nach Anhang A.8: `users`, `documents`, `document_revisions`, `templates`,
`template_favorites`, `user_settings`, `shares`, `play_codes`, `assets`, `user_dictionaries`,
`submissions`. `documents.shared_with_school` steuert die Schulbibliothek (Phase 8.4). Dokumente liegen als `jsonb` (`body`), Asset-Dateien im
Dateisystem unter `ASSET_DIR/<sha256>`. Migrationen: `apps/server/drizzle/`.

## Datenschutz

Keine Tracker, keine externen CDNs zur Laufzeit; Schriften und Bibliotheken sind lokal
gebündelt. Ergebnisse von Kindern (ab Phase 7) werden nur pseudonym gespeichert.

## Sprache (Phase 5)

`packages/text` liefert die Sprechsilben (`syllables()`) und die Text-Effekte
(`applyTextEffects()`). Beide arbeiten auf reinem Text und geben Abschnitte zurück; der
Renderer macht daraus Spans. Der Quelltext im Dokument bleibt unberührt – Effekte sind
Darstellung, keine Änderung.

```
Dokument-Korrekturen → persönliches Wörterbuch → Regelschicht (TeX-Muster + Sprechsilben)
```

## Digitales Arbeitsblatt (Phase 7)

```
Lehrkraft: Teilen-Dialog → Kurzcode (play_codes) → QR-Code
Kind:      /play/<Code> → GET /api/play/:code → Blatt im Browser (Cache, localStorage)
           Prüfen → optional POST /api/play/:code/submission (pseudonym)
Tafel:     /board/<id> → dasselbe Dokument, Interaktionen nur im Browser
```

Der Player zeichnet dasselbe Dokument wie der Druck und legt die Eingabefelder darüber; die
Lage misst er am gezeichneten Blatt (siehe E53). Lösungsziele kommen aus
`solutionTargets()` in `packages/model`.

## Gemeinsames Bearbeiten (Phase 8.4)

```
Editor A ──┐                    ┌── Editor B
           ├─ WebSocket /api/collab/<id> ─┤
           └── Yjs-Dokument im Server ────┘
```

Das Dokument liegt zusätzlich als Yjs-Dokument vor: `items` (Feld-ID → JSON),
`order` (Seite → Feldreihenfolge), `meta` (alles Übrige). Lokale Änderungen schreibt
`writeDocument()` hinein, fremde Änderungen setzt `readDocument()` wieder zu einem
Dokument zusammen. Der Server ist nur Vermittlung und Kurzzeitgedächtnis; gespeichert wird
über das normale Autosave.

## Schemaversionen und Migration

`packages/model/src/migrate.ts` hebt Dokumente schrittweise auf `CURRENT_SCHEMA_VERSION`
(`MIGRATIONS[n]`: Version n → n + 1). Der Server migriert beim Speichern (`parseBody`) und
beim Lesen (`storedDocument` in den Repositories, `snapshotBody` für den gemeinsamen
Stand); der Editor zusätzlich gemeinsame Stände aus Yjs.

- **1 → 2 (Lineatur ohne Text):** Eine beschriebene Lineatur wird zu Lineatur plus
  Textfeld `<id>-text`. Die Migration schätzt die erste Grundlinie und setzt
  `pendingLineatureFit`; Editor, Druckansicht und Tafelbild messen sie mit der echten
  Schrift nach (`apps/web/src/state/settle.ts`).

## Austauschformat `.ablatt`

Ein ZIP mit `manifest.json` (Format, Version, Titel), `document.json` (das Dokument nach
Anhang A) und den Bilddateien unter `assets/<sha256>`. Beim Einlesen wird jede Datei gegen
ihren SHA-256 geprüft; vorhandene Dateien werden wiederverwendet. Das eingelesene Blatt
bekommt eine neue Kennung und die eigene Urheberschaft.
