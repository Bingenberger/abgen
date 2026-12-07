# Ordner für Arbeitsblätter und Schulbibliothek – Entwurf

Stand: 7. Dezember 2026. Gewählt: Weg A (Ordner als eigene Einträge).

## Warum

„Meine Arbeitsblätter“ und die Schulbibliothek sind heute flache Kachellisten, nach
Änderungsdatum sortiert; Ordnung gibt es nur über Tags und die Suche. Beide Listen zeigen
außerdem höchstens 100 Blätter (`limit` in `list` und `schoolLibrary`) – ältere sind nur noch
über die Suche zu finden. Mit wachsender Zahl an Blättern findet man nichts mehr.

## Ziele

- **Eigene Ordner:** Jede Lehrkraft legt in „Meine Arbeitsblätter“ eigene Ordner an
  (auch in der HTML-Fassung).
- **Schulbibliothek mit Ordnern:** Die Ordnerstruktur pflegt die Betreuung (Rolle `admin`).
  Die Lehrkraft, die ein Blatt freigibt, sortiert es selbst in einen dieser Ordner ein.
- Kein Blatt verschwindet mehr hinter der 100er-Grenze.

## Nicht-Ziele

- Rechte je Ordner (wer welchen Schulordner sehen darf) – die Bibliothek bleibt für alle
  Angemeldeten lesbar.
- Ein Blatt in mehreren Ordnern zugleich.
- Ordner für Vorlagen, Bilder oder Wortlisten.
- Eine Schulbibliothek in der HTML-Fassung.

## Anti-Ziele

- Kein Blatt geht durch Ordnerarbeit verloren: Löschen geht nur bei leeren Ordnern.
- Die Betreuung ändert oder löscht beim Aufräumen nie das Blatt einer Kollegin.
- Der Ordner steckt nicht im Blatt (`.ablatt`/`body`): Kopien, Exporte und Freigabe-Links
  tragen keinen fremden Ordner mit.

## Ansätze (gewählt: A)

- **A – Ordner als eigene Einträge** (gewählt): Tabelle `folders` (Name, übergeordneter
  Ordner, Besitzerin oder Schule); jedes Blatt merkt sich seinen eigenen Ordner und – wenn
  freigegeben – seinen Schulordner. Leere Ordner möglich, Umbenennen betrifft nur den Ordner,
  der Server prüft Tiefe und Löschregeln. Am meisten Arbeit (Migration, beide Repositories,
  IndexedDB, Sicherung).
- **B – Ordnerpfad als Text am Blatt:** weniger Arbeit, aber keine leeren Ordner (die
  Betreuung könnte die Bibliothek nicht vorbereiten), Umbenennen ändert jedes Blatt,
  Tippfehler erzeugen Doppelgänger. Verworfen.
- **C – Tags als Ordner:** wie B, zusätzlich vermischt mit echten Tags in Editor und Suche.
  Verworfen.

## Entscheidungen

### Ordner allgemein

- Ordner haben einen Namen (1–60 Zeichen, ohne `/`, getrimmt) und optional einen
  übergeordneten Ordner. **Höchstens drei Ebenen** (z. B. „Deutsch › Klasse 2 › Lesen“).
- Geschwister-Ordner haben eindeutige Namen (ohne Groß-/Kleinschreibung).
- **Löschen nur, wenn leer** (keine Unterordner, keine Blätter). Sonst Meldung
  „Der Ordner ist nicht leer.“
- Umbenennen und Verschieben (anderer übergeordneter Ordner) sind erlaubt, solange die
  Tiefe ≤ 3 bleibt und kein Ordner in sich selbst oder einen eigenen Unterordner wandert.
- Sortierung in der Ansicht: erst Ordner alphabetisch (deutsch, `localeCompare('de')`), dann
  Blätter nach Änderungsdatum (neueste zuerst).

### Eigene Ordner („Meine Arbeitsblätter“)

- Jede Lehrkraft legt eigene Ordner an, benennt sie um, verschiebt und löscht sie.
- Ein Blatt liegt in genau einem eigenen Ordner oder ganz oben („ohne Ordner“).
  Bestehende Blätter liegen nach der Umstellung oben.
- **Ansicht:** Pfadleiste („Meine Arbeitsblätter › Deutsch › Lesen“, jedes Glied klickbar),
  darunter die Unterordner des aktuellen Ordners (mit Anzahl Blätter), dann dessen Blätter.
  Knopf „+ Ordner“ legt im aktuellen Ordner an.
- **Verschieben:** Knopf „Verschieben …“ auf jeder Kachel öffnet eine Ordnerauswahl (Baum).
  Zusätzlich Ziehen einer Kachel auf eine Ordnerkachel oder ein Glied der Pfadleiste.
- **Neue Blätter** landen im aktuell offenen Ordner: „Neues Arbeitsblatt“, „Aus Vorlage …“,
  „Datei einlesen“ und Kopien aus der Schulbibliothek.
- **Suche** durchsucht alle eigenen Blätter (ordnerübergreifend); jeder Treffer zeigt seinen
  Ordnerpfad.
- Die 100er-Grenze entfällt für die Ordneransicht (alle Blätter des Ordners); für die Suche
  bleibt eine Grenze sinnvoll.

### Schulbibliothek

- Schulordner gehören der Schule, nicht einer Person. **Nur die Betreuung** legt sie an,
  benennt sie um, verschiebt und löscht sie (gleiche Regeln wie oben).
- **Freigeben:** „Für die Schule“ öffnet eine Auswahl der Schulordner; erst mit gewähltem
  Ordner ist das Blatt freigegeben. Gibt es noch keinen Schulordner, darf ohne Ordner
  freigegeben werden (Blatt landet in „Noch nicht einsortiert“).
- „Freigabe zurück“ nimmt das Blatt aus der Bibliothek; der Schulordner wird vergessen.
- **Umsortieren:** die Besitzerin jederzeit; die Betreuung ebenfalls („In anderen Ordner …“).
- **Die Betreuung darf ein fremdes Blatt aus der Bibliothek nehmen** (setzt nur die Freigabe
  zurück; das Blatt der Kollegin bleibt unverändert in deren Liste).
- **„Noch nicht einsortiert“:** virtueller Ordner ganz oben für freigegebene Blätter ohne
  Schulordner – also alle heute schon freigegebenen Blätter. Für alle sichtbar, damit sie
  nicht verschwinden; nur sichtbar, wenn er Blätter enthält.
- Ansicht wie bei den eigenen Blättern (Pfadleiste, Ordner, Blätter mit „von <Name>“);
  Klick auf ein Blatt kopiert es wie heute in den aktuell offenen eigenen Ordner.
- Löscht die Betreuung einen Schulordner, muss er leer sein. Wird ein Konto gelöscht,
  verschwinden dessen Blätter wie heute (Kaskade); Schulordner bleiben.
- Suche durchsucht die ganze Bibliothek; Treffer zeigen ihren Schulordner.

### Datenmodell (Server)

- Neue Tabelle `folders`: `id` (uuid), `ownerId` (uuid, `null` = Schulordner,
  `on delete cascade`), `parentId` (uuid, `null` = oberste Ebene, siehe unten),
  `name`, `createdAt`. Index auf (`ownerId`, `parentId`). `parentId` mit `on delete no action`
  (nicht `restrict`, sonst bricht die Kaskade beim Löschen eines Kontos mit verschachtelten
  Ordnern ab); „nur leere Ordner löschen“ prüft der Server.
- `documents` bekommt `folderId` (eigener Ordner, `on delete set null` als Sicherheitsnetz)
  und `schoolFolderId` (Schulordner, `on delete set null`).
- Der Server prüft: `folderId` gehört der Besitzerin des Blattes; `schoolFolderId` ist ein
  Schulordner; `schoolFolderId` nur bei `sharedWithSchool = true`.
- Migration `0007_ordner.sql`; beide Repositories (`memory.ts`, `postgres.ts`) und
  `FolderRepository` in `types.ts`.
- Gemeinsames Bearbeiten (Collab) ändert nichts: Blätter erscheinen nur in der Liste ihrer
  Besitzerin, der Ordner gehört zu dieser Liste.

### Schnittstelle (Server)

Vorschlag, Namen dem Bestehenden angleichen:

- `GET /api/folders` – eigene Ordner (flach, mit `parentId` und Anzahl Blätter).
- `POST /api/folders`, `PATCH /api/folders/:id`, `DELETE /api/folders/:id` – eigene Ordner.
- `GET /api/school/folders` – Schulordner (alle Angemeldeten).
- `POST/PATCH/DELETE /api/school/folders[/:id]` – nur Betreuung (403 sonst).
- `GET /api/documents?folder=<id|root>` – Blätter eines eigenen Ordners; mit `q` wie heute
  ordnerübergreifend.
- `GET /api/documents/school?folder=<id|unsorted>` – Blätter eines Schulordners.
- `PUT /api/documents/:id/folder` `{ folderId: string|null }` – eigenes Blatt verschieben.
- `PUT /api/documents/:id/school` `{ shared: boolean, folderId?: string|null }` – freigeben
  mit Schulordner; Besitzerin oder (nur zum Umsortieren/Zurücknehmen) Betreuung.
- `POST /api/documents/:id/copy` und Anlegen/Einlesen nehmen optional `folderId` an.

### HTML-Fassung

- Neuer IndexedDB-Speicher `folders` (`VERSION` 1 → 2 in `db.ts`); `folderId` am
  Dokumenteintrag. Gleiche Regeln (Tiefe, Löschen nur leer).
- `localApi.ts` bietet dieselben Aufrufe für eigene Ordner; Schulordner bleiben `unavailable`.
- **Sicherung:** `abgen-sicherung.json`/`einstellungen.json` bekommt die Ordnerliste und je
  Blatt die Ordner-Id. Einlesen fügt wie bisher hinzu und überschreibt nie: Ordner mit
  gleichem Pfad werden zusammengeführt, sonst neu angelegt. Ältere Sicherungen ohne Ordner
  landen oben.

### Festgelegt beim Gegenlesen (eigene Entscheidungen)

- Verschieben und Freigeben ändern weder `updatedAt` noch die Revision des Blattes – sonst
  würde die Betreuung beim Umsortieren fremde Blätter „ändern“.
- Die Anzahl an einer Ordnerkachel zählt nur die Blätter direkt darin.
- Blätter, die per `?oeffnen=` geöffnet werden, landen oben (ohne Ordner).
- Nach dem Schließen des Editors kehrt die Übersicht in den zuletzt offenen Ordner zurück.
- Die Schulbibliothek bleibt ein aufklappbarer Bereich über „Meine Arbeitsblätter“ (wie
  heute), mit eigener Pfadleiste; Kopien landen im darunter offenen eigenen Ordner.

## Dem Bauenden überlassen

- Aussehen der Ordnerkacheln, der Pfadleiste und der Ordnerauswahl (im Stil der bestehenden
  Übersicht).
- Ob die Ordnerauswahl ein eigener Dialog oder ein Ausklappmenü ist.
- Genaue Namen der Endpunkte und Typen (Vorschlag oben).
- Umsetzung des Ziehens (HTML5 Drag & Drop oder Pointer-Ereignisse), solange der Knopf
  „Verschieben …“ immer funktioniert.

## Tests

- Server: Ordner anlegen/umbenennen/verschieben/löschen inkl. Tiefe, Zyklen, Namensdoppel,
  nicht-leer; Rechte (fremde eigene Ordner, Schulordner nur Betreuung, Betreuung nimmt fremdes
  Blatt heraus); Freigeben mit Schulordner; „Noch nicht einsortiert“; Migration bestehender
  Freigaben. Beide Repositories.
- HTML-Fassung: IndexedDB-Upgrade von Version 1 (bestehende Blätter bleiben, liegen oben);
  Sicherung schreiben/einlesen mit Ordnern und ohne (alte Sicherung).
- E2E (Server und HTML): Ordner anlegen, Blatt verschieben, Blatt im Ordner neu anlegen,
  Freigeben in Schulordner, Betreuung legt Schulordner an.
