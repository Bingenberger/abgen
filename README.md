# Arbeitsblatt-Editor für Grundschulen

Selbst gehostetes, browserbasiertes Werkzeug zum Gestalten von Arbeitsblättern: Papier (PDF),
Lösungsblatt, digitales Arbeitsblatt und Tafelbild aus einem Dokument.

Der vollständige Auftrag steht in [`docs/ARBEITSAUFTRAG.md`](docs/ARBEITSAUFTRAG.md).
Stand: **alle acht Phasen abgeschlossen.** Ein Blatt lässt sich gestalten (31 Aufgabenarten
und über zwanzig weitere Feldtypen), als PDF mit Lösungsblatt und Varianten drucken, als
Vorlage und `.ablatt` weitergeben, unter `/play/<Code>` am Gerät lösen (auch offline) und
unter `/board/<id>` an der Tafel zeigen. Dazu kommen Sprechsilben und Text-Effekte,
Lösungsfelder und Selbstkontrolle, Text-, Wörter- und Bildbibliothek, eine Schulbibliothek
und gemeinsames Bearbeiten.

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

Der PDF-Druck braucht den PDF-Dienst (Chromium). In der Entwicklung läuft er mit:

```sh
pnpm --filter @abgen/server dev:pdf   # Dienst auf :3001
```

## Betrieb

Der eigenständige Betrieb benötigt keine Schulplattform. Die API liefert den gebauten Editor
mit aus; PostgreSQL und Chromium laufen in eigenen privaten Containern.

```sh
python3 prepare_secrets.py
export ABGEN_SECRETS_DIR="$PWD/.private"
cp .env.example .env
docker compose build app pdf
docker compose up -d postgres app pdf
# Anfangs: Liveness 200, Readiness 503 bis zum expliziten Migrationsschritt.
docker compose exec -T app node apps/server/dist/db/migrate.js
docker compose exec app node apps/server/dist/setup.js person@example.org "Eigener Name"
```

Die Einrichtung verlangt ein echtes Terminal und ein verdeckt eingegebenes persönliches
Passwort. Sie legt genau die erste Administration an; vorhandene Konten werden nicht
übernommen oder ersetzt. Die öffentliche Erstanmeldung bleibt auch bei eingeschalteter
Registrierung geschlossen. Danach kann die Administration Lehrkräfte anlegen.
`ALLOW_REGISTRATION=true` öffnet nach der lokalen Einrichtung ausschließlich Lehrkraftkonten.

Der Editor ist unter `http://localhost:8080` erreichbar (`WEB_PORT` und `WEB_ORIGIN` zusammen
anpassen). Compose veröffentlicht nur diesen Port auf Host-Loopback. Für externe Zugriffe
einen eigenen TLS-Proxy verwenden und `COOKIE_SECURE=true` sowie die exakte öffentliche
`WEB_ORIGIN` setzen. Native Variablennamen bleiben erhalten; Datenbankzugänge stammen aus
privaten Dateien. `RUN_MIGRATIONS` löst keine Startmigration mehr aus.

Gemeinsame Bearbeitung wird vor dem Versand an andere Teilnehmer in PostgreSQL gespeichert.
Der API-Prozess läuft einmal; mehrere API-Replikate werden nicht unterstützt.
Der separate PDF-Dienst bekommt keine Datenbank-Zugangsdaten, verarbeitet einen Auftrag
gleichzeitig und lehnt weitere mit 429 ab. Er lädt die Druckansicht über den privaten
DNS-Alias `abgen-web`, einschließlich lokal ausgelieferter Schriften.

[PLATFORM.md](PLATFORM.md) beschreibt Sicherung, Wiederherstellung, Abschalten und Grenzen.

## Verzeichnisse

| Pfad                  | Inhalt                                                     |
| --------------------- | ---------------------------------------------------------- |
| `apps/web`            | Editor-Oberfläche (React, Vite)                            |
| `apps/server`         | API, Dokumentspeicher, PDF-Dienst                          |
| `packages/model`      | Dokumentmodell, Zod-Schemas, Migrationen, Schrift-Registry |
| `packages/generators` | Aufgabengeneratoren, seedbarer PRNG                        |
| `packages/text`       | Sprechsilben mit Testkorpus, Text-Effekte                  |
| `packages/render`     | gemeinsamer Renderer für Editor, Druck und PDF             |
| `assets/fonts`        | Schriften der Allowlist mit Lizenzdateien                  |
| `docs/`               | Auftrag, Architektur, Entscheidungen, Schriften            |

## Oberfläche und Code

Oberfläche, Fehlermeldungen und Dokumentation sind auf Deutsch, Code und Bezeichner auf
Englisch (Arbeitsauftrag, Abschnitt 2).

## Lizenzen

Schriften stehen unter OFL 1.1 bzw. CC BY 3.0; die Lizenzdateien liegen neben den
Schriftdateien in `assets/fonts/<id>/`. Siehe [`docs/schriften.md`](docs/schriften.md).
