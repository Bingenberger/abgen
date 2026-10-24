# Arbeitsblatt-Editor für Grundschulen

Selbst gehostetes, browserbasiertes Werkzeug zum Gestalten von Arbeitsblättern: Papier (PDF),
Lösungsblatt, digitales Arbeitsblatt und Tafelbild aus einem Dokument.

Der vollständige Auftrag steht in [`docs/ARBEITSAUFTRAG.md`](docs/ARBEITSAUFTRAG.md).
Stand: **Phase 3 (Aufgaben-Framework und erste Aufgabenfelder) abgeschlossen** – alle
Grundfelder aus Phase 2 (Text, Sprechblasen, Formen, Bilder, Tabellen, Nummerierung,
Schreiblineaturen, Karofelder, Seitenrahmen, Seiteneinrichtung, Lehrerhinweise,
Rechtschreibprüfung, Druckansicht, Kontoverwaltung) sowie gewürfelte Aufgaben:
Rechenpäckchen, Zahlenmauer und Zahlenhaus mit Lösungsblatt. Der PDF-Export folgt in Phase 4.

## Voraussetzungen

- Node.js ≥ 22 (entwickelt mit 26)
- pnpm 12
- Docker mit Compose (für den Betrieb)

## Entwickeln

```sh
pnpm install
pnpm fonts:fetch        # Schriften der Allowlist laden (einmalig)
pnpm dev                # Editor auf :5173, API auf :3000
```

Weitere Befehle:

```sh
pnpm build              # Lizenzprüfung der Schriften, dann alle Pakete bauen
pnpm test               # Unit-Tests (Vitest) in allen Paketen
pnpm test:e2e           # E2E-Tests (Playwright)
pnpm lint               # ESLint
pnpm typecheck          # TypeScript
pnpm format             # Prettier
pnpm fonts:check        # Allowlist und Lizenzdateien prüfen
pnpm dict:fetch         # Wörterbücher für die Rechtschreibprüfung bereitstellen
pnpm db:generate        # SQL-Migration aus dem Drizzle-Schema erzeugen
pnpm db:migrate         # Migrationen einspielen
```

Ohne Datenbank ausprobieren (nichts wird gespeichert):

```sh
STORAGE=memory ALLOW_REGISTRATION=true pnpm dev
```

## Betrieb

```sh
cp .env.example .env    # Passwörter und Adressen anpassen
docker compose up --build
```

Danach ist der Editor unter `http://localhost:8080` erreichbar (Port über `WEB_PORT`).
Die Container: `web` (nginx mit dem gebauten Editor), `server` (API, spielt Migrationen ein),
`pdf` (Chromium für den PDF-Export ab Phase 4) und `postgres`.
Für den Betrieb hinter dem nginx des Servers liegt eine Beispielkonfiguration in
[`nginx/abgen.conf.example`](nginx/abgen.conf.example).

## Verzeichnisse

| Pfad                  | Inhalt                                                     |
| --------------------- | ---------------------------------------------------------- |
| `apps/web`            | Editor-Oberfläche (React, Vite)                            |
| `apps/server`         | API, Dokumentspeicher, PDF-Dienst                          |
| `packages/model`      | Dokumentmodell, Zod-Schemas, Migrationen, Schrift-Registry |
| `packages/generators` | Aufgabengeneratoren, seedbarer PRNG                        |
| `packages/text`       | Silben und Text-Effekte                                    |
| `packages/render`     | gemeinsamer Renderer für Editor, Druck und PDF             |
| `assets/fonts`        | Schriften der Allowlist mit Lizenzdateien                  |
| `docs/`               | Auftrag, Architektur, Entscheidungen, Schriften            |

## Oberfläche und Code

Oberfläche, Fehlermeldungen und Dokumentation sind auf Deutsch, Code und Bezeichner auf
Englisch (Arbeitsauftrag, Abschnitt 2).

## Lizenzen

Schriften stehen unter OFL 1.1 bzw. CC BY 3.0; die Lizenzdateien liegen neben den
Schriftdateien in `assets/fonts/<id>/`. Siehe [`docs/schriften.md`](docs/schriften.md).
