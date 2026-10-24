# Änderungen

Alle wesentlichen Änderungen an diesem Projekt. Die Phasen beziehen sich auf
`docs/ARBEITSAUFTRAG.md`.

## [Unveröffentlicht]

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
