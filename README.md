# Arbeitsblatt-Editor für Grundschulen

Selbst gehostetes, browserbasiertes Werkzeug zum Gestalten von Arbeitsblättern zum Drucken:
Papier (PDF), Lösungsblatt und Tafelbild aus einem Dokument. Interaktive Arbeitsblätter und
Hefte übernimmt das Grundschulbuch.

Der vollständige Auftrag steht in [`docs/ARBEITSAUFTRAG.md`](docs/ARBEITSAUFTRAG.md).
Stand: **alle acht Phasen abgeschlossen.** Ein Blatt lässt sich gestalten (31 Aufgabenarten
und über zwanzig weitere Feldtypen), als PDF mit Lösungsblatt und Varianten drucken, als
Vorlage und `.ablatt` weitergeben und unter `/board/<id>` an der Tafel besprechen. Das
frühere digitale Arbeitsblatt (`/play/<Code>`) ist entfallen. Dazu kommen Sprechsilben und Text-Effekte,
Lösungsfelder und Selbstkontrolle, Text-, Wörter- und Bildbibliothek, eine Schulbibliothek
und gemeinsames Bearbeiten.

<!-- schulplattform:installation -->

## Installation

### Im Rahmen der Schulplattform

Empfohlen für den Schulserver: Die [Schulplattform](https://github.com/Bingenberger/schulplattform) installiert diese App zusammen mit den
anderen Schul-Apps auf einem leeren Ubuntu-24.04-Server, mit eigener Subdomain, TLS-Zertifikat, Mailversand,
Sicherung und Dashboard. Sie verwendet das signierte Release-Image `ghcr.io/bingenberger/abgen`
und die unveränderte `docker-compose.yml` dieses Repositorys plus eine Override-Datei.

1. In der Plattformkonfiguration (`./install.sh configure` bzw. `/etc/schulplattform/platform.toml`)
   unter `[apps.abgen]` `enabled = true` und den Hostnamen setzen, z. B. `blaetter.ihre-schule.de`,
   und beim DNS-Provider einen A-Eintrag auf den Server anlegen.
2. `./install.sh apply …` installiert die App. Migration, Proxy, Zertifikat und Sicherung übernimmt die Plattform.
3. `./install.sh app-setup abgen` legt die erste Administration an (`node apps/server/dist/setup.js E-MAIL NAME`, Passwort verdeckt am Terminal).
4. Daten vom bisherigen Server übernehmen: `./install.sh import abgen …` nach dem
   [Umzugs-Runbook](https://github.com/Bingenberger/schulplattform/blob/main/docs/betrieb/umzug.md).

### Standalone mit Docker Compose

Ohne Plattform, z. B. zum Ausprobieren oder für einen eigenen Server mit eigenem Proxy.
Benötigt Docker Engine mit Compose v2 (amd64). Die App lauscht danach nur auf `http://127.0.0.1:8080`.

Siehe Abschnitt **„Betrieb“** unten (`prepare_secrets.py`, Build von `app` und `pdf`, Migration, `setup.js`).

Statt selbst zu bauen, kann das veröffentlichte Image verwendet werden (dann `docker compose build` weglassen):

```sh
docker pull ghcr.io/bingenberger/abgen:0.3.2 && docker tag ghcr.io/bingenberger/abgen:0.3.2 abgen:0.3.2-dev
docker pull ghcr.io/bingenberger/abgen-pdf:0.3.2 && docker tag ghcr.io/bingenberger/abgen-pdf:0.3.2 abgen-pdf:0.3.2-dev
```

<!-- /schulplattform:installation -->

## Ohne Server nutzen (HTML-Fassung)

abgen gibt es auch als **eine einzige HTML-Datei**, für Kolleg:innen und Schulen ohne eigenen
Server. Sie läuft ganz im Browser, ohne Anmeldung:

- **Im Netz:** <https://bingenberger.github.io/abgen/> öffnen – fertig.
- **Als Datei:** dort `abgen.html` herunterladen (rund 10 MB) und per Doppelklick öffnen, auch
  vom USB-Stick. Für die Bildersuche braucht es Internet, sonst nicht.

Was anders ist als mit Server:

- Blätter, Vorlagen und Bilder liegen **nur in diesem Browser auf diesem Gerät**. Die Übersicht
  bietet **„Alle Blätter sichern“** (eine ZIP-Datei mit je einer `.ablatt` pro Blatt) und
  **„Sicherung einlesen“** – damit kommen die Blätter auch auf ein anderes Gerät. Einlesen fügt
  hinzu und überschreibt nichts. Nach 14 Tagen mit Änderungen ohne Sicherung erinnert die
  Übersicht daran.
- **Drucken** geht über den Druckdialog des Browsers: Ränder „Keine“, Skalierung „100 %“,
  Hintergrundgrafiken an. Ein PDF entsteht über „Als PDF speichern“.
- Die **Bildersuche** (ARASAAC, BildWort) fragt die Sammlungen direkt aus dem Browser; vor der
  ersten Suche erscheint ein Datenschutzhinweis.
- Teilen per Link, gemeinsames Bearbeiten, Schulbibliothek, Schulgalerie, Handy-Upload,
  gespeicherte Fassungen und Konten gibt es nur mit Server.

**Veröffentlichen (einmalig, für die Betreuung des Repositorys):** In GitHub unter
_Settings → Pages → Source_ „GitHub Actions“ wählen. Danach baut der Workflow
`.github/workflows/pages.yml` bei jedem Push auf `main` die Datei, prüft sie mit
`pnpm test:e2e:html` und veröffentlicht sie.

Selbst bauen: `pnpm build:html` legt `apps/web/dist-html/index.html` und dieselbe Datei als
`abgen.html` ab.

## Mit einer KI Arbeitsblätter bauen lassen

[`docs/ki-anleitung.md`](docs/ki-anleitung.md) ist eine Anleitung für generative KI-Assistenten:
Gib sie der KI zusammen mit deinem Auftrag (z. B. „Leseblatt zum Igel, Klasse 2, mit Silben
und Rechenaufgaben“). Die KI baut daraus eine `.ablatt`, die du in der Übersicht über
„Arbeitsblatt einlesen“ öffnest. Die Anleitung erklärt alle Funktionen, damit die KI Silben,
Lückentexte, Lineaturen und Übungen von abgen nutzt, statt sie nachzubauen; Übungen liefert sie
nur mit Vorgaben, die Zahlen erzeugt abgen beim Einlesen. Lehnt abgen eine Datei ab, zeigt die
Übersicht die Probleme mit Feldpfad – zum Zurückgeben an die KI.

In abgen selbst: Hilfe (F1) → „Anleitung für KI-Assistenten“ → „Anleitung herunterladen“.

Der zweite Teil der Anleitung (Schriften, Aufgabenarten mit Standard-Vorgaben, JSON-Schema)
entsteht aus dem Code. Nach Änderungen am Modell: `pnpm ki-anleitung`; ein Test meldet, wenn
die Datei nicht mehr passt. Den von Hand geschriebenen Teil und die Beispiele pflegt man in
`docs/ki-anleitung/teil-1.md`.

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

Die Piktogramme stammen größtenteils aus [Tabler Icons](https://tabler.io/icons) (MIT,
© Paweł Kuna); Lizenztext in [`docs/lizenzen/tabler-icons.txt`](docs/lizenzen/tabler-icons.txt).
Übernommen werden sie mit `pnpm pictograms`.
