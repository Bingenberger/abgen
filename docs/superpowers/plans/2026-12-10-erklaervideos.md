# Erklärvideos – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wiederholbare Herstellung von 17 Erklärvideos zu abgen (16 mit der HTML-Fassung, 1 zur Serverfassung) mit gleichbleibender Stimme. Nur Skripte, Sprechertexte und Schnittpläne kommen ins Repository.

**Architecture:** Wie bei der Fahrradausbildung (`~/Fahrradausbildung/docs/videos/`, dort lesen und übernehmen): Python + Playwright nehmen die App mit Szenenmarken auf (`aufnahme/`). VoiceStudio vertont die Sprechertexte (`sprecher/`). Remotion setzt Titel, Zoom, Untertitel und eingeblendete Blätter (`remotion/`). Abweichend davon gilt dreierlei: Aufgenommen wird `apps/web/dist-html/abgen.html` per `file://`. Die Stimme ist eine geklonte Stimme mit fester Referenz. Zusätzlich entstehen VTT-Untertitel und Lizenzhinweise im Abspann.

**Tech Stack:** Python 3.12 (uv, eigenes `docs/videos/pyproject.toml`: playwright, numpy, pytest), Chromium (Playwright), ffmpeg/ffprobe, pdftoppm, VoiceStudio-CLI 0.5.10 (`~/.local/bin/voicestudio`), Node 22+, Remotion 4.0.549 mit npm in `docs/videos/remotion/` (nicht Teil des pnpm-Workspace).

**Spec:** `docs/superpowers/specs/2026-12-10-erklaervideos-design.md`

## Global Constraints

- Nie ins Repository: `ausgabe/`, `fertig/`, `*.mp4`, `*.webm`, `*.mov`, `*.wav`, `*.mp3`, `*.vtt`, `remotion/public/`, `remotion/node_modules/`, `remotion/out/`, `sprecher/referenz/`, `.venv/`.
- Keine Änderung an `apps/` oder `packages/` für die Videos. Zeiger und Hilfen kommen nur per Init-Skript in den Aufnahme-Browser.
- Keine echten Personen- oder Schuldaten. Nur das Thema der Beispielblätter („Igel“, Klasse 2) und Demo-Konten `…@grundschule-am-park.example` (nur Video 17).
- Ansprache „du“, wie in App und Hilfe.
- Stimme: VoiceStudio-Stimme **„Erklaerstimme abgen“** (Klon aus gewählter Probe), Engine `omnivoice`, Sprache `de`, −16 LUFS, 48 kHz mono.
- Farben in Remotion: Akzent `#1f5fbf`, Hintergrund `#f4f5f7`. Logo „ab“ in Koralle, „gen“ in Mint (Werte aus `apps/web/src/styles.css`, `.logo`). Das Outro endet mit „Alles zum Nachlesen: Hilfe (F1) in abgen“.
- Video 1920×1080, 30 fps, h264, CRF 18. Desktop-Viewport 1440×810.
- Lizenzhinweis „Bilder: ARASAAC (CC BY-NC-SA), BildWort“ im Abspann der Videos 06, 08, 09 sowie jedes weiteren Videos, in dem solche Bilder zu sehen sind.
- Für jedes Video entsteht `fertig/<name>.vtt` neben `fertig/<name>.mp4`.
- Repository-Werkzeuge ignorieren `docs/videos/`: Eintrag in `eslint.config.js` (ignores) und `.prettierignore`.

## Review Focus

1. **Stimmwechsel trotz Klon:** Ein Abschnitt klingt nach einer anderen Sprecherin. Erwartet: `sprechen.py` erkennt das an der Tonhöhe und erzeugt den Abschnitt neu, nach 3 Versuchen bricht es mit Hinweis ab. Test in Task 2.
2. **Veraltete HTML-Datei:** Die Aufnahme zeigt einen alten Stand. Erwartet: `demo.py` baut neu, sobald `apps/web/src` oder `packages/*/src` jünger ist als `abgen.html`. Test in Task 3.
3. **Bildsuche ohne Netz oder ohne Treffer:** Erwartet ist ein klarer Abbruch mit einer Meldung, die Dienst und Suchwort nennt, statt eines Videos mit leerem Raster. Test in Task 3 (`warten_auf_bilder`).
4. **Neuer Tab (Tafelbild) oder Download (.ablatt):** Die Aufnahme verliert das Bild oder hängt. Erwartet: Die Aufnahme folgt dem neuen Tab, Downloads landen unter `ausgabe/<name>/`. Test in Task 3.
5. **Sonderzeichen in Untertiteln/VTT** (z. B. „{a}“, „★“, Anführungszeichen, „–“) sowie Szenen, die kürzer sind als ihr Text. Erwartet: Die VTT ist gültig, die Zeiten steigen an, und das letzte Bild bleibt stehen, bis der Satz zu Ende ist. Test in Task 4.

---

### Task 1: Gerüst, Ignore-Regeln, Remotion übernehmen

**Files:**

- Create: `docs/videos/.gitignore`, `docs/videos/README.md` (Gerüst: Tabelle der 17 Videos, Ablauf, Lizenzen wie im Fahrradtool plus ARASAAC), `docs/videos/pyproject.toml`, `docs/videos/fertigstellen.sh`
- Create (aus dem Fahrradtool kopiert, `name` → `abgen-erklaervideos`): `docs/videos/remotion/{package.json,package-lock.json,remotion.config.ts,rendern.mjs,tsconfig.json,src/index.ts}`
- Modify: `eslint.config.js` (ignores `'docs/videos/**'`), `.prettierignore` (`docs/videos/`)
- Test: `docs/videos/tests/test_ignore.py`

**Interfaces:**

- Produces: `uv run --project docs/videos …` als Python-Umgebung; `fertigstellen.sh <name>…` ruft `sprecher/sprechen.py`, `remotion/vorbereiten.mjs`, `npx remotion render … ../fertig/<name>.mp4` (wie im Fahrradtool, Stimmenprüfung über `voicestudio status`).

- [ ] **Step 1: Write the failing test** – `test_videos_und_ton_sind_ignoriert`: Für jeden Pfad aus `["docs/videos/fertig/01-erstes-blatt.mp4", "docs/videos/fertig/01-erstes-blatt.vtt", "docs/videos/ausgabe/x/aufnahme.mp4", "docs/videos/remotion/public/x/ton/intro.wav", "docs/videos/sprecher/referenz/probe-1.wav", "docs/videos/.venv/x"]` liefert `git check-ignore -q <pfad>` den Rückgabewert 0. `test_skripte_nicht_ignoriert`: `docs/videos/aufnahme/werkzeug.py` und `docs/videos/remotion/src/plaene/01-erstes-blatt.json` liefern 1.
- [ ] **Step 2: Run** `uv run --project docs/videos pytest docs/videos/tests/test_ignore.py -v`. Erwartet: FAIL.
- [ ] **Step 3: Implement.** Ignore-Datei mit den Mustern aus Global Constraints; pyproject mit `playwright`, `numpy`, `pytest`; Remotion-Dateien kopieren; `cd docs/videos/remotion && npm install`; `uv run --project docs/videos playwright install chromium`.
- [ ] **Step 4: Run** den Test aus Step 2 sowie `pnpm lint` und `pnpm format:check`. Erwartet: PASS, Lint und Prettier ohne Funde.
- [ ] **Step 5: Commit** `git add docs/videos eslint.config.js .prettierignore && git commit -m "Erklärvideos: Gerüst, Ignore-Regeln, Remotion"`. Vorher mit `git status` prüfen, dass weder `node_modules` noch Medien dabei sind.

### Task 2: Feste Stimme und Vertonung

**Files:**

- Create: `docs/videos/sprecher/stimme.py` (Proben erzeugen, Klon anlegen), `docs/videos/sprecher/sprechen.py` (aus dem Fahrradtool übernommen und erweitert), `docs/videos/sprecher/tonhoehe.py`
- Test: `docs/videos/tests/test_tonhoehe.py`, `docs/videos/tests/test_sprechen.py`

**Interfaces:**

- Produces: `tonhoehe.grundton(datei: Path) -> float` (Median-F0 in Hz der stimmhaften 40-ms-Fenster, Autokorrelation 70–400 Hz, numpy). `sprechen.py <name> [--nur a,b] [--stimme "Erklaerstimme abgen"]` schreibt `remotion/public/<name>/ton/<abschnitt>.wav`. `stimme.py proben` schreibt `sprecher/referenz/probe-{1..5}.wav` mit der Stimme „Erklaerstimme DE“ und den Seeds 1–5 sowie dem Text `REFERENZTEXT`. `stimme.py klonen <n>` legt mit `voicestudio voices clone --name "Erklaerstimme abgen" --language de --audio referenz/probe-<n>.wav --ref-text REFERENZTEXT` die Stimme an und schreibt `referenz/grundton.json` `{"hz": …}`.
- `REFERENZTEXT = "Mit abgen gestaltest du Arbeitsblätter für deine Klasse. Du schreibst Texte, fügst Übungen und Bilder ein und druckst das Blatt mit Lösungen aus."`
- Aussprache (nur für die Sprachausgabe, die Untertitel bleiben unverändert): `"abgen" → "ab-gen"`, `".ablatt" → "A-Blatt"`, `"PDF" → "P D F"`, `"ARASAAC" → "Arasak"`, `"z. B." → "zum Beispiel"`, `"F1" → "F eins"`, `"★★★" → "drei Sterne"`, `"★★" → "zwei Sterne"`, `"★" → "ein Stern"`. Die längeren Muster werden zuerst ersetzt.

- [ ] **Step 1: Write the failing tests.** `test_grundton_sinus`: Ein mit ffmpeg erzeugter Sinus mit 180 Hz (2 s) ergibt `abs(grundton(f) - 180) < 5`. `test_grundton_stille_wirft`: Bei Stille gibt es einen `ValueError`. `test_abweichung_loest_neuversuch_aus`: `sprechen.vertonen` mit gemocktem `_vertonen`, das nacheinander Sinusse mit 260 Hz und 182 Hz schreibt, bei Referenz 180 Hz, endet nach 2 Versuchen. Bei dreimal 260 Hz folgt `SystemExit` mit „Tonhöhe“ in der Meldung. `test_sprechtext`: Aus `"Speichere die .ablatt als PDF, z. B. für ★★"` wird `"Speichere die A-Blatt als P D F, zum Beispiel für zwei Sterne"`.
- [ ] **Step 2: Run** `uv run --project docs/videos pytest docs/videos/tests -k "grundton or sprech or abweichung" -v`. Erwartet: FAIL.
- [ ] **Step 3: Implement.** Eine Abweichung gilt ab `|f0 - ref| / ref > 0.12`. Sie läuft in derselben Versuchsschleife wie die Störton-Prüfung (`VERSUCHE = 3`). Jeder Versuch nutzt einen anderen `--seed` (Versuch k → Seed k).
- [ ] **Step 4: Run** die Tests. Erwartet: PASS.
- [ ] **Step 5: Proben für die Nutzerin/den Nutzer.** Bei geöffnetem VoiceStudio `uv run --project docs/videos python docs/videos/sprecher/stimme.py proben` ausführen. Danach die 5 Pfade nennen und fragen, welche Probe genommen werden soll. **Warten**, dann `stimme.py klonen <n>`. Prüfen: `voicestudio --json voices list` enthält „Erklaerstimme abgen“ mit `kind` = `clone`.
- [ ] **Step 6: Commit** `git add docs/videos/sprecher/*.py docs/videos/tests && git commit -m "Erklärvideos: feste Stimme und Tonhöhenprüfung"`.

### Task 3: Aufnahme der HTML-Fassung

**Files:**

- Create: `docs/videos/aufnahme/werkzeug.py` (aus dem Fahrradtool übernommen: Zeiger, Screencast, `szene`, `zoom`, `zoom_auf`, `pdf_einblenden` → hier `blatt_einblenden`, Bedienung, `_video_bauen`), `docs/videos/aufnahme/demo.py`, `docs/videos/aufnahme/daten/igel-klasse2.ablatt` (in abgen gebaut und heruntergeladen)
- Test: `docs/videos/tests/test_aufnahme.py` (benötigt Chromium; ruft ein Mini-Skript auf)

**Interfaces:**

- Produces in `demo.py`:
  - `html_datei() -> Path` baut mit `pnpm build:html`, wenn eine Datei unter `apps/web/src`, `packages/*/src` oder `assets/` jünger ist als `apps/web/dist-html/abgen.html`.
  - `URL = "file://…/abgen.html"`.
  - `blatt_einlesen(seite: Page, datei: Path) -> None` geht über „Arbeitsblatt einlesen“ in der Übersicht.
  - `STAENDE = {"leer", "igel"}`: `"igel"` heißt, `daten/igel-klasse2.ablatt` ist eingelesen.
- Produces in `werkzeug.py`:
  - `Aufnahme(name: str, stand: str = "leer", geraet: str = "desktop")` öffnet `URL` in einem frischen Kontext, bestätigt den Hinweis zur Sicherung, stellt den Stand her und landet in der Übersicht.
  - Alle Methoden wie im Fahrradtool. `anmelden()` und `karte_*` entfallen.
  - Neu:
    - `blatt_einblenden(pdf: bytes | Path, datei: str, seite: int = 1)`: wie `pdf_einblenden`, aber für ein fertiges PDF. Die Wartezeit wird herausgeschnitten.
    - `druckansicht_pdf() -> bytes`: öffnet die Druckansicht des aktuellen Blatts in einem Hilfskontext und erzeugt sie mit `page.pdf(prefer_css_page_size=True, print_background=True)`.
    - `neuer_tab(ausloeser: Callable[[], None]) -> Page`: wartet auf `context.expect_page`, bindet den Screencast an die neue Seite und setzt `self.seite`.
    - `herunterladen(ausloeser) -> Path`: legt die Datei unter `ausgabe/<name>/` ab.
    - `datei_waehlen(ausloeser, pfad: Path)`: über `expect_file_chooser`.
    - `warten_auf_bilder(selektor, suchwort, dienst, timeout=20)`: gibt bei 0 Treffern `RuntimeError(f"{dienst}: keine Bilder zu „{suchwort}“ – Internet?")` aus.
  - Ausgabe: `ausgabe/<name>/{aufnahme.mp4, szenen.json, geraet.json}`. Das Format von `szenen.json` ist dasselbe wie im Fahrradtool: `id`, `start`, `ende`, optional `zoom`, `bild`, `schnitt`.

- [ ] **Step 1: Write the failing tests.**
  - `test_mini_aufnahme`: Ein Skript mit `Aufnahme("test-mini")`, darin die Szenen `a` (Klick auf „Neues Arbeitsblatt“) und `b` (`zoom_auf` Kopfzeile). Danach existiert `aufnahme.mp4`, `ffprobe` meldet 1920×1080 bei 30 fps, `szenen.json` hat die IDs `["a", "b"]` mit steigenden Zeiten, und `b` enthält `zoom`.
  - `test_neuer_tab_tafelbild`: Szene mit Wechsel per `neuer_tab` auf das Tafelbild. Die Dauer des Videos ist größer als die Zeit bis zum Wechsel + 1 s, und das letzte Bild ist nicht einfarbig (Standardabweichung der Pixel > 5).
  - `test_herunterladen_ablatt`: Die Datei liegt unter `ausgabe/test-mini/` und endet auf `.ablatt`.
  - `test_html_veraltet` (ohne Browser): Wird eine Datei unter `apps/web/src` per `touch` später gesetzt als `abgen.html`, gibt `veraltet()` `True` zurück.
  - `test_keine_bilder_meldung`: Mit einer Route, die die Bilddienste leer beantwortet, wirft `warten_auf_bilder` einen `RuntimeError` mit Suchwort und Dienst.
- [ ] **Step 2: Run** `uv run --project docs/videos pytest docs/videos/tests/test_aufnahme.py -v`. Erwartet: FAIL.
- [ ] **Step 3: Implement.** Das Beispielblatt `igel-klasse2.ablatt` baust du in abgen von Hand (Überschrift, Lesetext mit Silben, Lineatur, Rechenübung, Bild) und lädst es herunter. Danach die Datei mit `unzip -l` prüfen.
- [ ] **Step 4: Run** die Tests. Erwartet: PASS. Danach `ausgabe/test-*` löschen.
- [ ] **Step 5: Commit** `git add docs/videos/aufnahme docs/videos/tests && git commit -m "Erklärvideos: Aufnahme der HTML-Fassung"`.

### Task 4: Schnitt in Remotion mit VTT und Lizenzhinweis

**Files:**

- Create: `docs/videos/remotion/src/Erklaervideo.tsx` (aus dem Fahrradtool, Änderungen siehe unten), `docs/videos/remotion/src/Root.tsx`, `docs/videos/remotion/vorbereiten.mjs`, `docs/videos/remotion/untertitel.mjs`
- Test: `docs/videos/remotion/untertitel.test.mjs` (`node --test`)

**Interfaces:**

- Consumes: `ausgabe/<name>/szenen.json` und `geraet.json` aus Task 3, `public/<name>/ton/*.wav` aus Task 2, `sprecher/<name>.json` mit `{nummer, titel, intro, szenen{id: text}, outro, weiter, hinweis?}`.
- Produces:
  - `untertitel.mjs` exportiert `saetze(text: string, sekunden: number, vorlaufS: number, fps: number) -> {text, von, bis}[]` (aus `vorbereiten.mjs` herausgelöst) und `vtt(plan) -> string`, das Zeiten über das ganze Video als `HH:MM:SS.mmm` ausgibt.
  - `vorbereiten.mjs <name>` schreibt `src/plaene/<name>.json`, das um `hinweis` ergänzt ist, sowie `../fertig/<name>.vtt`.
  - `Plan` erhält das Feld `hinweis?: string`, das im Outro klein unter der Zeile „Alles zum Nachlesen“ steht.
- Änderungen an `Erklaervideo.tsx`: Farben aus Global Constraints; statt `Fahrrad` ein Schriftzug `<Logo/>` („ab“/„gen“ als Text in Koralle und Mint); die Kopfzeile lautet „abgen · Erklärvideo {nummer}“; `handbuch` wird ersetzt durch den festen Text „Alles zum Nachlesen: Hilfe (F1) in abgen“.

- [ ] **Step 1: Write the failing tests.**
  - `vtt beginnt mit WEBVTT und hat steigende Zeiten`: Bei einem Plan aus Intro, 2 Szenen und Outro beginnt das Ergebnis mit `"WEBVTT\n\n"`. Jeder Cue hat die Form `\d\d:\d\d:\d\d\.\d{3} --> …`, und der Start jedes Cues ist mindestens so groß wie das Ende des vorigen.
  - `sonderzeichen bleiben erhalten`: Der Text `"Schreibe {a} + {b} = {=} – fertig ★"` erscheint unverändert im VTT.
  - `szene kürzer als text`: Ist `dauer` des Szenenblocks größer als die Bildlänge, endet der letzte Cue vor `dauer`.
  - `saetze teilt an Satzenden`: `saetze("Eins. Zwei!", 2, 0.4, 30)` ergibt 2 Einträge, der erste mit `von` = 12.
- [ ] **Step 2: Run** `cd docs/videos/remotion && node --test`. Erwartet: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node --test` und `npx tsc --noEmit`. Erwartet: PASS ohne Fehler.
- [ ] **Step 5: Commit** `git add docs/videos/remotion && git commit -m "Erklärvideos: Schnitt mit VTT und Lizenzhinweis"`.

### Task 5: Video 01 „Dein erstes Arbeitsblatt“ – vollständig, dann Rückmeldung

**Files:**

- Create: `docs/videos/aufnahme/video01_erstes_blatt.py`, `docs/videos/sprecher/01-erstes-blatt.json`
- Modify: `docs/videos/remotion/src/Root.tsx` (Plan eintragen), `docs/videos/README.md` (Zeile 01)

**Interfaces:**

- Consumes: alles aus Task 1–4.
- Szenen (IDs): `uebersicht` (Übersicht, „Neues Arbeitsblatt“), `text` (Text einfügen und tippen: „Der Igel“), `lineatur` (Schreiben → Lineatur, Klasse 2), `rechnen` (Üben → Rechnen, Plusaufgaben bis 20), `drucken` (Drucken, dann `blatt_einblenden(druckansicht_pdf())`; danach Hinweis auf Ränder „Keine“, 100 % und Hintergrundgrafiken), `gespeichert` (zurück zur Übersicht: Das Blatt ist da, es wird von selbst gespeichert).
- Ziel: ca. 3 Minuten.

- [ ] **Step 1:** Skript und Sprechertext schreiben.
- [ ] **Step 2:** Aufnahme `uv run --project docs/videos python docs/videos/aufnahme/video01_erstes_blatt.py`, dann ohne Ton `cd docs/videos/remotion && node vorbereiten.mjs 01-erstes-blatt`. Erwartet: `ausgabe/01-erstes-blatt/aufnahme.mp4`; Ausgabe „ohne Ton (geschätzt)“ mit einer Dauer zwischen 150 und 210 s.
- [ ] **Step 3:** Fertigstellen mit `docs/videos/fertigstellen.sh 01-erstes-blatt`. Erwartet: `fertig/01-erstes-blatt.mp4` und `.vtt`; `sprechen.py` meldet keinen Abbruch.
- [ ] **Step 4: Prüfen.** Aus dem MP4 an 6 Stellen Standbilder ziehen (`ffmpeg -ss …`) und ansehen. Prüfpunkte: Zoom trifft das Element, Untertitel lesbar, Blatt eingeblendet. Prüfen, dass `git status` keine Mediendateien zeigt.
- [ ] **Step 5: Commit** der Skripte, Sprechertexte, des Plans und der README.
- [ ] **Step 6: Rückmeldung.** Der Nutzerin/dem Nutzer den Pfad zu `fertig/01-erstes-blatt.mp4` nennen und um Rückmeldung zu Stimme, Tempo, Zoom und Aussehen bitten. **Warten.** Änderungen in Task 1–4 einarbeiten, bevor Task 6 beginnt.

### Task 6–9: Funktionsvideos 02–16

Für jedes Video gilt dasselbe Vorgehen wie in Task 5, Step 1–5:

- Aufnahmeskript `video<NN>_<thema>.py` schreiben
- Sprechertext `<name>.json` schreiben
- Aufnahme, dann `fertigstellen.sh`
- Standbilder prüfen
- Eintrag in `Root.tsx` und README
- Commit

Inhalte, Szenen und Ausgangsstände stehen in der Videotabelle der Spec. Grundlage für Ablauf und Selektoren sind die Hilfe (`apps/web/src/components/HelpDialog.tsx`), `e2e-html/html.spec.ts` und die passenden Specs in `e2e/`. Bei Videos mit ARASAAC- oder BildWort-Bildern bekommt `hinweis` den Lizenztext.

- **Task 6:** 02 Texte gestalten, 03 Lineaturen, 04 Rechenübungen, 05 Textaufgaben
- **Task 7:** 06 Wortlisten (`hinweis`), 07 Textsammlung, 08 Bilder (`hinweis`; Datenschutzhinweis zeigen; Hochladen per `datei_waehlen` mit einem selbst gezeichneten PNG), 09 Gestalten (`hinweis`, wenn Piktogramme oder Bilder zu sehen sind)
- **Task 8:** 10 Seiten und Blatt, 11 Lerngruppen, 12 Lösungen und Selbstkontrolle, 13 Drucken (Lösungsblatt und Varianten als eingeblendete Blätter)
- **Task 9:** 14 Tafelbild (`neuer_tab`), 15 Ordnen und Sichern (`herunterladen` und `datei_waehlen`; ein zweiter frischer Kontext liest die Sicherung ein), 16 KI-Anleitung (Anleitung herunterladen, die KI wird nur gesprochen, `daten/ki-beispiel.ablatt` einlesen, außerdem `daten/ki-fehlerhaft.ablatt` mit sichtbarer Problemliste)

Jeder Task endet damit, dass alle seine Videos unter `fertig/` liegen, mit `.vtt` und ohne Abbruch von `sprechen.py`, und mit einem Commit der Skripte.

### Task 10: Video 17 „Nur mit Server“

**Files:**

- Create: `docs/videos/aufnahme/server.py`, `docs/videos/aufnahme/video17_nur_mit_server.py`, `docs/videos/sprecher/17-nur-mit-server.json`
- Modify: `docs/videos/aufnahme/werkzeug.py` (Parameter `fassung: str = "html" | "server"`)
- Test: `docs/videos/tests/test_server.py`

**Interfaces:**

- Produces: `server.starten() -> ServerUmgebung`, ein Kontextmanager, der Folgendes startet:
  - `node apps/server/dist/testing/server.js` mit den env-Werten aus `playwright.config.ts`, aber `PORT=3100` und `WEB_ORIGIN=http://127.0.0.1:4273`
  - den PDF-Dienst auf `3101`
  - `pnpm --filter @abgen/web preview --port 4273 --strictPort`

  Vorher baut er mit `pnpm build`, wenn die Quellen jünger sind als die Builds. Die Ports sind so gewählt, dass sie nicht mit den E2E-Tests (3000/3001/4173) oder mit `pnpm dev` kollidieren. `server.konto(name: str) -> (email, passwort)` registriert über `/api/auth/register` mit dem Header `X-Abgen-Request: 1`; die Adresse ist `<name>@grundschule-am-park.example`, das Passwort `Demo-Passwort-2026`.

- Szenen: `anmelden`, `teilen` (Link), `gemeinsam` (zweiter Kontext tippt, im aufgenommenen ist es sichtbar), `schulbibliothek`, `smartphone` (QR-Dialog), `fassungen`, `pdf` (echtes PDF eingeblendet).

- [ ] **Step 1: Write the failing test.** `test_server_startet_und_konto`: Im Kontextmanager antwortet `GET :3100/api/health` mit 200, und `konto("lehrkraft-a")` liefert ein Tupel. Nach dem Verlassen ist Port 3100 frei.
- [ ] **Step 2: Run.** Erwartet: FAIL.
- [ ] **Step 3: Implement** und Video 17 wie in Task 5, Step 1–5.
- [ ] **Step 4: Run** den Test. Erwartet: PASS. Das Video liegt unter `fertig/`.
- [ ] **Step 5: Commit.**

### Task 11: Abschluss

- [ ] README vervollständigen: Tabelle der 17 Videos mit Skript, Ausgangsstand und Fassung; Ablauf einschließlich `stimme.py`; Hinweis, dass Videos und Ton nicht ins Repository gehören.
- [ ] Prüfen: `git ls-files docs/videos | grep -E '\.(mp4|wav|vtt|webm|mp3)$'` gibt nichts aus. `uv run --project docs/videos pytest docs/videos/tests`, `node --test` in `remotion/`, `pnpm lint` und `pnpm format:check` laufen grün.
- [ ] Commit `"Erklärvideos: README und Abschluss"`.
