# Technische Entscheidungen

Rein technische Detailfragen werden hier festgehalten (Arbeitsauftrag, Abschnitt 3).
Fragen zum Dokumentmodell oder zur Bedienung gehen stattdessen an den Auftraggeber.

## Phase 0

### E1 – pnpm 12 mit `allowBuilds`

`pnpm-workspace.yaml` erlaubt Build-Skripte über `allowBuilds` (pnpm 12) statt über das
ältere `onlyBuiltDependencies`. Zugelassen ist nur `esbuild`, das seine Binärdatei nachlädt.

### E2 – TypeScript 6.0 statt 7.0

`typescript-eslint` unterstützt derzeit nur TypeScript `< 6.1`. Deshalb ist TS auf `~6.0.3`
festgelegt; ein Wechsel auf TS 7 erfolgt, sobald die Lint-Kette folgt.

### E3 – Zod-Schemas sind die Quelle der Wahrheit

Die Typen aus Anhang A sind als Zod-Schemas formuliert, die TS-Typen entstehen daraus per
`z.infer` und tragen die Namen aus Anhang A (`WorksheetDocument`, `TaskItem`, …). So können
Typ und Validierung nicht auseinanderlaufen. Für die rekursiven ProseMirror-Knoten sind die
Typen von Hand geschrieben (`PMDoc`, `PMNode`) und mit `z.lazy` abgebildet.

### E4 – IDs

`Id` prüft nur „nicht leerer String“. UUIDv7 erzeugt `newId()`; kurze IDs wie `doc-01` aus
dem Beispieldokument bleiben gültig.

### E5 – Millimeter werden beim Parsen auf 0,1 mm gerundet

`mmSchema` rundet (`roundMm`), damit die Auflösung aus Anhang A.1 im Modell garantiert ist,
auch wenn der Editor Zwischenwerte liefert.

### E6 – Farben als geprüfter String

`Color` bleibt `string` (wie in Anhang A) mit Prüfung auf `#rrggbb` oder ein bekanntes Token.
Die Prüfung liefert eine deutsche Meldung statt der Zod-Standardmeldung einer Union.

### E7 – Referenzprüfung getrennt vom Strukturschema

`safeParseDocument()` prüft erst die Struktur (Zod), dann Referenzen (`checkReferences`):
Seitenrahmen, Gruppen, Assets, Verankerungen, Textfluss und doppelte Feld-IDs. Beide Wege
liefern Probleme in derselben Form (`{ path, message }`) auf Deutsch.

### E8 – Vitest je Paket, Playwright im Wurzelverzeichnis

`pnpm test` ruft `vitest run` in jedem Paket auf (`pnpm -r --if-present test`), die E2E-Tests
liegen zentral in `e2e/` mit einem Projekt je Zielgerät (Desktop, iPad, Android-Tablet).
Visuelle Regressionstests laufen in der CI nur auf Chromium, weil Screenshot-Referenzen
plattformabhängig sind.

### E9 – Lint ohne Typinformation

ESLint nutzt `typescript-eslint` in der Variante ohne Typprüfung; die Typen prüft `tsc`
(`pnpm typecheck`). Das hält den Lint-Lauf schnell und die Konfiguration einfach.

### E10 – Drizzle für Datenbank und Migrationen

Gewählt wegen `jsonb`-Unterstützung und versionierter SQL-Migrationen in `apps/server/drizzle/`.
Der Server spielt sie beim Start ein (`RUN_MIGRATIONS=1`), lokal über `pnpm db:migrate`.

### E11 – Schriften werden aus der Quelle geladen, WOFF2 lokal erzeugt

`scripts/fetch-fonts.mjs` lädt TTF/OTF samt Lizenzdatei von der Originalquelle und erzeugt
WOFF2 mit `wawoff2` (reines JavaScript, keine Systemabhängigkeit). `scripts/check-fonts.mjs`
bricht den Build ab, wenn eine Lizenzdatei oder eine Schriftdatei fehlt oder eine Schrift
außerhalb der Allowlist liegt.

### E12 – Schriften mit Status `pending`

Schriften, deren Datei oder Lizenz noch zu klären ist (Anhang D), stehen mit
`status: "pending"` und einem Grund in der Registry. Sie erscheinen nicht in der
Schriftauswahl, blockieren aber den Build nicht. Dadurch bleibt `pnpm build` grün und die
offenen Punkte bleiben sichtbar (Oberfläche: „Noch nicht eingebunden“).

### E13 – Ein Server-Image, zwei Container

API und PDF-Dienst stammen aus `apps/server` (so vorgegeben in 0.1), laufen aber als zwei
Container: `server` auf Node, `pdf` auf dem Playwright-Image mit Chromium. Der `web`-Container
liefert den gebauten Editor über nginx aus und leitet `/api` an `server` weiter; davor steht
der nginx des Servers (`nginx/abgen.conf.example`).

### E14 – Container enthalten noch die Entwicklungsabhängigkeiten

Die Images bauen den Monorepo-Stand und behalten `node_modules` vollständig. Das ist einfach
und zuverlässig; ein schlankeres Laufzeit-Image (`pnpm deploy --prod`) ist für später
vorgemerkt.

---

# Vorgaben des Auftraggebers

Antworten auf die Rückfragen aus `docs/phase-0-abschluss.md`, festgehalten am 24.10.2026.

### V1 – Eine Instanz pro Schule

Jede Schule erhält eine eigene Instanz (eigene Datenbank, eigener Asset-Speicher). Es gibt
keine Mandantentrennung im Datenmodell: alle Konten einer Instanz gehören zu einer Schule.
Folgen für Phase 1.7 und später:

- Keine `school_id`-Spalten; `templates.scope = "school"` bedeutet „für alle Konten dieser
  Instanz sichtbar“, `"private"` nur für die eigene Lehrkraft.
- Gemeinsame Vorlagen und Assets brauchen keine schulübergreifende Rechteprüfung.
- Betrieb und Sicherungen erfolgen je Instanz (`docker compose`, Volumes `postgres` und
  `assets`).

### V2 – Anmeldung mit E-Mail und Passwort

Für Phase 1.7 genügt E-Mail plus Passwort. LDAP/OIDC ist nicht vorgesehen; der Haken im
Auftrag („optional später“) bleibt offen, ohne Vorarbeit. Umsetzung in Phase 1.7:

- Passwörter mit Argon2id gehasht (`users.password_hash` liegt bereits im Schema).
- Sitzung über ein `httpOnly`-Cookie, keine Tokens im Browser-Speicher.
- Keine externe Anmeldung, kein Tracker (Rahmenbedingung 5).

### V3 – Schweizer Schulschrift zurückgestellt

Die Suche nach einer freien schweizerischen Schulschrift entfällt vorerst. `locale: "de-CH"`
bleibt im Modell; als Schrift stehen den Schweizer Nutzern bis dahin die übrigen
Allowlist-Schriften zur Verfügung.
