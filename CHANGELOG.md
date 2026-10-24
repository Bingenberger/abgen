# Änderungen

Alle wesentlichen Änderungen an diesem Projekt. Die Phasen beziehen sich auf
`docs/ARBEITSAUFTRAG.md`.

## [Unveröffentlicht]

### Phase 1 – Editor-Kern

**1.1 Seitenansicht**

- Alle Seiten in mm untereinander, A4/A5 hoch und quer, Ränder sichtbar, optionales Raster.
- Zoom per Strg+Mausrad um die Zeigerposition, über die Tastatur (`+`, `-`, `0`) und
  „Seite einpassen“ (`9`).

**1.2 Felder bearbeiten**

- Auswählen per Klick, Auswahlrechteck, Umschalt/Strg+Klick und Tab zwischen überlappenden
  Feldern; Verschieben, Skalieren an acht Anfassern, Drehen drehbarer Typen.
- Pointer Events für Maus, Stift und Touch; Anfasser 44 px auf Touch und zoomunabhängig.

**1.3 Ausrichten und Einrasten**

- Einrastziele: Kanten, Mittelachsen, gleiche Abstände mit mm-Anzeige, gleiche Breite/Höhe,
  Textgrundlinie, Seitenränder, Aufgabenblöcke, Layoutlinien und Raster.
- Schwelle in Bildschirmpixeln (Maus 6, Touch 12), Priorität Objekte > Ränder > Layoutlinien
  > Raster, Umschalt beschränkt auf eine Achse, Alt bzw. zweiter Finger setzt das Einrasten
  > aus, Drehen rastet in 15°-Schritten.

**1.4 Anordnen**

- Ebenen (vor, zurück, ganz vor, ganz zurück), Ebenenliste mit Drag & Drop, flache Gruppen,
  Ausrichten, Verteilen, Größe angleichen, Duplizieren, Ausschneiden/Kopieren/Einfügen auch
  seitenübergreifend, Pfeiltasten 1 mm bzw. 5 mm, Layoutlinien mit Verankerung.
- Jeder Befehl liegt im Menü, im Kontextmenü und auf einem Tastenkürzel; Übersicht im
  Hilfe-Dialog (F1).

**1.5 Undo/Redo**

- Immer-Patches, 200 Schritte, ein Ziehvorgang ist ein Schritt.

**1.6 Eigenschaften-Panel**

- Bereiche „Feld“ (Typ, Sperre, Schrift) und „Form“ (X, Y, Breite, Höhe, Drehung, 0,1 mm),
  Änderung beim Tippen und per Mausrad über dem Feld, Mehrfachauswahl mit gemeinsamen Werten.

**1.7 Speichern, Laden, Konten**

- Anmeldung mit E-Mail und Passwort (Argon2id, Sitzungscookie); das erste Konto einer Instanz
  wird in der Oberfläche angelegt, weitere nur mit `ALLOW_REGISTRATION=true`.
- Dokumentliste mit Vorschaubild, Suche nach Titel und Tags, Anlegen und Löschen.
- Autosave 1,5 s nach der letzten Änderung, jede Speicherung legt eine Revision an;
  Fassungen-Dialog mit Rücksprung. Nach dem Neuladen ist der Stand identisch.
- Speicher hinter einer Schnittstelle: PostgreSQL im Betrieb, Arbeitsspeicher für Tests.

### Phase 0 – Fundament

**0.1 Repository und Werkzeuge**

- Monorepo mit pnpm-Workspaces: `apps/web`, `apps/server`, `packages/model`,
  `packages/generators`, `packages/text`, `packages/render`.
- TypeScript (strict), ESLint, Prettier, Vitest, Playwright, GitHub-Actions-CI
  (Format, Lint, Typecheck, Tests, Build, E2E).

**0.2 Dokumentmodell**

- Anhang A als Zod-Schemas mit abgeleiteten Typen in `packages/model`: Dokument,
  Seiteneinrichtung, Seitenrahmen, alle 19 Feldtypen, Text-Effekte, Aufgaben, Lösungen,
  Assets.
- Referenzprüfung (Rahmen, Gruppen, Assets, Verankerungen, Textfluss, doppelte IDs) mit
  deutschen Fehlermeldungen samt Pfad.
- Beispieldokument aus Anhang A.9, Migrationsgerüst (`migrate`), `createDocument()`.

**0.3 Schriften-Pipeline**

- 9 der 12 Allowlist-Schriften eingebunden (WOFF2 + TTF/OTF + Lizenzdatei);
  `grundschrift`, `gruschudru-basic` und `fibel-nord` stehen als `pending` aus (Anhang D).
- `pnpm fonts:fetch` lädt aus den Originalquellen und erzeugt WOFF2;
  `pnpm fonts:check` bricht den Build bei fehlender Lizenz- oder Schriftdatei ab.
- Ansicht „Schriften“ im Editor mit Textprobe, Lizenz und offenen Punkten.

**0.4 Betrieb**

- `docker-compose.yml` mit `web`, `server`, `pdf` und `postgres`, Healthchecks,
  `.env.example` und Beispielkonfiguration für den nginx des Servers.
- Datenbankschema und Migrationen (Drizzle) für `users`, `documents`,
  `document_revisions`, `templates`, `assets`, `user_dictionaries`, `submissions`.
- API mit `/api/health` und `/api/fonts`; PDF-Dienst als Gerüst (rendert ab Phase 4).
