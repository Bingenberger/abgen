# abgen als einzelne HTML-Datei – Konzept (Dezember 2026)

## Absicht

Kolleg:innen und Schulen sollen abgen nutzen können, **ohne einen Server aufzusetzen**. Dafür
gibt es eine zweite Ausgabe: abgen als **eine HTML-Datei**, veröffentlicht über **GitHub Pages**
(feste Adresse, z. B. `bingenberger.github.io/abgen`) und dort zusätzlich als Datei zum
Herunterladen. Konten und Server entfallen; die Blätter liegen im Browser. Internet darf
vorausgesetzt werden (Bildersuche). Offline-Betrieb ist kein Ziel.

## Ziele

- Gleicher Funktionsumfang wie die Server-Fassung, soweit er ohne Server möglich ist (Liste
  unten), aus **demselben Code**: Neue Funktionen landen automatisch in beiden Ausgaben.
- Ein Build-Befehl erzeugt eine einzelne Datei `abgen.html`, die über `file://` und über
  GitHub Pages läuft.
- Eine GitHub-Action baut bei jedem Push auf `main` und veröffentlicht auf GitHub Pages.
- Daten sind gegen Verlust abgesichert: `.ablatt` je Blatt, „Alle Blätter sichern“ /
  „Sicherung einlesen“, sichtbarer Hinweis, dass die Daten nur in diesem Browser liegen.

## Nicht-Ziele

- Offline-Betrieb, Service Worker, Installation als App.
- Abgleich zwischen Geräten oder Browsern (außer über Sicherungsdateien).
- Eigener Druckdienst; PDF nur über „Als PDF speichern“ im Druckdialog des Browsers.

## Anti-Ziele (Fehlschlag, auch wenn es technisch läuft)

- Die beiden Ausgaben laufen auseinander (kopierter Code, Funktionen nur in einer Fassung ohne
  Grund).
- Die Server-Fassung wird schlechter oder verhält sich anders (Datenschutz-Regel „Der Browser
  spricht nie selbst mit den Bilddiensten“ gilt dort weiter).
- Blätter gehen verloren, ohne dass die Lehrkraft vorher gewarnt wurde.
- Persönliche Daten verlassen den Browser, außer den Suchbegriffen an die Bilddienste, über die
  ein Hinweis informiert.
- Schriften oder Listen werden ohne Lizenzangabe ausgeliefert.

## Gewählter Weg

**Weg A – zweite Ausgabe aus demselben Projekt** (gewählt von der Lehrkraft), veröffentlicht über
GitHub Pages (Repository `Bingenberger/abgen` ist öffentlich).

Verworfen:

- _Weg B – echter Fork:_ schneller Start, aber jede Neuerung müsste doppelt gebaut werden.
- _Weg C – Ordner statt einer Datei:_ kleiner, aber umständlicher weiterzugeben; mit GitHub Pages
  entfällt ohnehin das Herunterladen für die meisten.

## Umfang (abgestimmt mit der Lehrkraft)

**Bleibt, läuft im Browser:** Editor mit allen Feldern, Übungen, Lösungsblatt, Seitenrahmen,
Lineaturen · Wortlisten-Werkstatt (Grundwortschatz, eigene Listen) · Texte · Silbentrennung mit
persönlichen Korrekturen · Rechtschreibprüfung (de-DE, de-AT, de-CH) · Vorlagen (eingebaute und
eigene, Standardvorlage, Favoriten) · Bilder: vom Computer hochladen, Bildersuche BildWort und
ARASAAC direkt aus dem Browser · Übersicht der Blätter (Suche, Kopieren, Löschen) · Tafelbild ·
`.ablatt` herunterladen und einlesen · Schriften-Übersicht (zeigt zugleich die Lizenzen) · neu: „Alle Blätter sichern“ / „Sicherung einlesen“.

**Anders:** Drucken über den Druckdialog des Browsers. Vor dem ersten Druck ein kurzer Hinweis:
„Ränder: keine“, „Skalierung: 100 %“, Hintergrundgrafiken an; PDF über „Als PDF speichern“.
Lösungsblatt und Varianten wie in der Server-Fassung wählbar.

**Entfällt (Menüeinträge und Knöpfe verschwinden, keine toten Knöpfe):** Anmeldung, Konten,
Benutzerverwaltung · Teilen per Link · Schulbibliothek · gemeinsames
Bearbeiten · Handy-Upload · Schulgalerie in der Bildersuche · gespeicherte Fassungen (Revisionen).

## Technik

**Zwischenschicht statt direkter Serveraufrufe.** Die Web-App spricht heute an vielen Stellen
`/api/…` direkt an (`api/client.ts`, `api/assets.ts`, `api/wordlists.ts`, `api/texts.ts`,
`state/spellStore.ts`, `text/spellcheck.ts`). Diese Zugriffe gehen künftig über eine
Schnittstelle (Arbeitsname `Backend`) mit zwei Umsetzungen:

- `serverBackend` – die bisherigen Aufrufe, unverändert im Verhalten.
- `browserBackend` – IndexedDB (Blätter, Bilder als Blobs, eigene Vorlagen, Wortlisten,
  Wörterbuch, Einstellungen), eingebaute Daten (Wortlisten, Texte, Vorlagen, Wörterbücher,
  Schriften) aus dem Bundle, Bildersuche direkt bei BildWort (`symbole.urff.app/api/v1`) und
  ARASAAC (`api.arasaac.org`, Bilder von `static.arasaac.org`).

Welche Umsetzung gilt, entscheidet der Build (`VITE_ABGEN_TARGET=html`), damit der jeweils
andere Code nicht in die Datei kommt. Funktionen ohne Browser-Umsetzung meldet die Schicht als
nicht vorhanden (`capabilities`); Menü, Kopfzeile und Federmäppchen blenden sie aus.

**Filtern und Vorbereiten im Browser:** `findTexts` und die Wortlisten-Filter sind schon reine
Funktionen (Daten als Parameter); die HTML-Fassung ruft sie mit den eingebundenen Daten auf.
Vorlagen kommen aus `STARTER_TEMPLATES` (heute im Server).

**Bilder:** Hochgeladene und übernommene Bilder liegen als Blob in IndexedDB, Schlüssel ist wie
heute der SHA-256-Hash; angezeigt über Object-URLs. Die Bildersuche zeigt vor der ersten Suche
einen Hinweis wie im Lernsachen-Heft: Der Browser verbindet sich direkt mit dem Dienst (mit
Links zu dessen Datenschutzangaben). Lizenz- und Quellenangaben der Bilder wie bisher.

**Datensicherheit:**

- `navigator.storage.persist()` beim ersten Speichern anfragen.
- Dauerhafter Hinweis in der Übersicht: „Deine Blätter liegen nur in diesem Browser. Sichere
  sie regelmäßig.“ mit Knopf „Alle Blätter sichern“; Erinnerung, wenn die letzte Sicherung
  länger als 14 Tage her ist und sich seitdem etwas geändert hat.
- „Alle Blätter sichern“ erzeugt eine ZIP-Datei `abgen-sicherung-JJJJ-MM-TT.zip` mit je einer
  `.ablatt`-Datei pro Blatt (Format unverändert), eigenen Vorlagen, eigenen Wortlisten,
  Wörterbuch-Korrekturen und Einstellungen (JSON). „Sicherung einlesen“ fügt hinzu und
  überschreibt nichts (gleiche Blätter erscheinen als Kopie).
- `.ablatt` herunterladen und einlesen wie in der Server-Fassung, ZIP-Erzeugung im Browser.

**Adressen:** Druck- und Tafelansicht über die vorhandenen Parameter (`?druck=`, `?tafel=`),
nie über Pfade (`/board/…`), damit sie unter `file://` funktionieren.

**Build:** Vite mit einem Plugin, das JS, CSS, Schriften (woff2) und Wörterbücher in die
HTML-Datei einbettet (z. B. `vite-plugin-singlefile`; neue Abhängigkeit). Nur woff2, keine
ttf. Ziel: höchstens 20 MB; wird es mehr, werden de-AT/de-CH erst beim Wechsel der Sprache
nachgeladen – das wäre eine spätere Entscheidung mit der Lehrkraft.

**Veröffentlichung:** Neuer Workflow `.github/workflows/pages.yml`: bei Push auf `main` bauen,
Tests der HTML-Fassung laufen lassen, `index.html` (die App) und `abgen.html` (dieselbe Datei
zum Herunterladen) auf GitHub Pages veröffentlichen. Die Lehrkraft schaltet Pages einmal in den
Repository-Einstellungen auf „GitHub Actions“.

**Lizenzen und Impressum:** Hilfe-Dialog der HTML-Fassung nennt Schriften (SIL OFL, Grundschrift
CC BY 3.0 von Christian Urff), Wortlisten-Quellen, ARASAAC (CC BY-NC-SA) und BildWort (CC BY 4.0)
sowie das Repository. Die vorhandene Schriften-Übersicht
verlinkt die Lizenzdateien; in der HTML-Fassung sind diese mit eingebettet.

**Tests:**

- Unit-Tests für `browserBackend` mit einer IndexedDB-Nachbildung (`fake-indexeddb`, neue
  Entwicklungsabhängigkeit): Blätter anlegen, speichern, laden, löschen, kopieren; Bilder;
  Sicherung schreiben und einlesen.
- Eigenes Playwright-Projekt „html“, das die gebaute Datei über `file://` öffnet: neues Blatt,
  Text und Übung einfügen, neu laden – alles noch da; `.ablatt` herunterladen und einlesen;
  Sicherung; Druckansicht öffnet; ausgeblendete Funktionen fehlen. Bildersuche gegen
  nachgebildete Dienste (Playwright `route`), nicht gegen das Internet.
- Die bestehende Suite bleibt unverändert grün (Server-Fassung).

## Festlegungen beim Ausarbeiten (nicht ausdrücklich mit der Lehrkraft besprochen)

- Die Schriften-Übersicht bleibt, weil sie die Lizenzangaben zeigt.
- Sicherungserinnerung nach 14 Tagen.
- „Sicherung einlesen“ fügt nur hinzu, überschreibt nie.
- Größenziel höchstens 20 MB.
- Gearbeitet wird auf einem eigenen Branch `html-fassung`, in kleinen Schritten; die
  Server-Fassung bleibt nach jedem Schritt grün.

## Dem Umsetzenden überlassen

- Zuschnitt der Schnittstelle `Backend` und Reihenfolge des Umbaus (ein Bereich nach dem
  anderen, Server-Fassung nach jedem Schritt grün).
- Aufbau der IndexedDB (Stores, Versionierung, Migration).
- Wortlaut der Hinweise; Gestaltung des Sicherungs-Hinweises in der Übersicht.
- Wie die Übersicht ohne Anmeldung startet (direkt die Blattliste, „Neues Arbeitsblatt“).
- Genaue Werte für das Einbetten (Base64 oder `data:`-URLs), solange die Datei unter `file://`
  funktioniert.
