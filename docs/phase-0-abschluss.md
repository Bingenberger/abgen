# Phase 0 – Abschlussbericht

Stand: 24.10.2026

## Erfüllte Akzeptanzkriterien

| Schritt | Kriterium                                                             | Ergebnis                                                                                                                            |
| ------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 0.1     | `pnpm install && pnpm test && pnpm build` läuft grün                  | erfüllt – 67 Unit-Tests, 5 E2E-Tests                                                                                                |
| 0.1     | CI läuft auf Push                                                     | `.github/workflows/ci.yml` (Format, Lint, Typecheck, Test, Build, E2E) – auf GitHub noch nicht ausgeführt, weil es kein Remote gibt |
| 0.2     | Beispieldokument validiert                                            | erfüllt (Anhang A.9 als Test)                                                                                                       |
| 0.2     | Ungültiges Dokument liefert verständliche Fehler                      | erfüllt – deutsche Meldungen mit Pfad, z. B. `pages[0].items[0].x: Länge in mm erwartet`                                            |
| 0.2     | Migration 1 → 1 ist ein No-op mit Test                                | erfüllt                                                                                                                             |
| 0.3     | Allowlist-Schriften laden im Editor                                   | 9 von 12 – drei Schriften sind offen (siehe unten)                                                                                  |
| 0.3     | Schriften erscheinen eingebettet im PDF                               | **offen bis Phase 4** – der PDF-Export entsteht dort; TTF/OTF-Dateien und Registry liegen bereit                                    |
| 0.3     | Build bricht ohne Lizenzdatei ab                                      | erfüllt und geprüft (`pnpm fonts:check` → Exit 1)                                                                                   |
| 0.4     | `docker compose up` startet eine lauffähige Instanz mit leerem Editor | erfüllt – `web`, `server`, `postgres` laufen, Migrationen eingespielt, `/api/health` meldet `ok`                                    |

## Offene Punkte

1. **Drei Schriften fehlen** (Anhang D):
   - `grundschrift` – Lizenz an der Originalquelle prüfen (CC BY 3.0, Namensnennung).
   - `gruschudru-basic` – Datei und `OFL.txt` stellt der Auftraggeber bereit.
   - `fibel-nord` – Lizenz an der Originalquelle prüfen.

   Sie sind in der Registry als `pending` geführt, erscheinen nicht in der Schriftauswahl
   und blockieren den Build nicht.

2. **PDF-Einbettung der Schriften** lässt sich erst mit dem PDF-Export (Phase 4) belegen.

3. **CI-Lauf** erfolgt mit dem ersten Push auf ein Remote.

## Fragen an den Auftraggeber – beantwortet am 24.10.2026

1. **Betriebsmodell:** eine Instanz pro Schule. Keine Mandantentrennung im Datenmodell.
2. **Anmeldung:** E-Mail und Passwort genügen; kein LDAP/OIDC.
3. **Schweizer Schulschrift:** zurückgestellt.

Ausgeführt in `docs/entscheidungen.md` (V1–V3). Damit ist Phase 1 ohne offene Rückfragen
startbar; der Punkt „Betriebsmodell“ aus Anhang D ist geklärt.
