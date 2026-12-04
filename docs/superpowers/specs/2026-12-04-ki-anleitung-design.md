# Anleitung für KI-Assistenten: `.ablatt` erzeugen lassen

## Warum

Die Lehrkraft gibt einer generativen KI einen Auftrag („Arbeitsheft zu …“) und lässt sie eine
fertige `.ablatt` bauen, die sie in abgen einliest und weiter bearbeitet. Bisher bekam die KI
die ganze HTML-Datei. Das klappt im Groben, aber die KI kennt die eingebauten Funktionen nicht
und baut sie nach (Beispiel: Silben von Hand eingefärbt statt `syllableColors`). Ziel ist eine
Datei, die die KI mit allen Möglichkeiten und Regeln füttert, damit sie das Potenzial von abgen
nutzt und Dateien entstehen, die abgen ohne Fehler öffnet.

## Ziele

- Eine Anleitung (`docs/ki-anleitung.md`), die eine KI zusammen mit dem Auftrag bekommt.
- abgen nimmt KI-Dateien zuverlässig an: leere Übungen werden beim Einlesen erzeugt, Fehler
  werden genau gemeldet.
- Die Anleitung veraltet nicht still, wenn sich das Modell ändert.

## Nicht-Ziele

- Keine eingebaute KI in abgen, kein Aufruf eines KI-Dienstes.
- Kein neues Dateiformat; `.ablatt` bleibt, wie es ist.
- Keine Bildbeschaffung durch die KI (sie darf Bilder mitliefern, muss aber nicht).

## Anti-Ziele

- Eine Anleitung, deren Beispiele abgen selbst ablehnen würde.
- Regeln, die die KI zu erfundenen Zahlen in Übungen verleiten (die erzeugt abgen).

## Ansätze

1. **Von Hand geschriebener Teil plus erzeugter Anhang** – gewählt. Das „Wann und Warum“
   schreibt ein Mensch, Schema und Listen kommen aus dem Code; ein Test hält beides aktuell.
2. Ganz von Hand – am lesbarsten, veraltet aber still.
3. Nur das erzeugte Schema – immer aktuell, aber ohne Regeln; die KI würde Silben weiter von
   Hand färben.

## Aufbau der Anleitung

Eine Markdown-Datei in zwei Teilen.

**Teil 1 – von Hand** (`docs/ki-anleitung/teil-1.md`, Quelle für den Bau):

- Auftrag an die KI in einem Satz; was sie abliefert (ZIP mit Endung `.ablatt`), Aufbau:
  `manifest.json` (`format: "ablatt"`, `version: 1`, `title`, `createdAt`, `generator`),
  `document.json`, Bilder unter `assets/<sha256>`.
- Koordinaten und Maße in mm ab der linken oberen Blattecke; Seitenformat, Ränder, Kopfzeile
  „Name / Datum“; `schemaVersion`, IDs (beliebige eindeutige Zeichenketten), `seed`.
- **Regeln „eingebaute Funktion statt Nachbau“**, je mit kurzem Beispiel:
  Silbenfarben, Silbenbögen, Vokalpunkte (`effects` am Text), Lückentext, Buchstabensalat,
  Hervorheben, Lineaturen (`linedText` mit Klasse 1–4), Schriften nur aus der Liste,
  Übungen als `task` mit `mode: "generated"`, Vorgaben in `config` und leerem `resolved`,
  Lösungsblatt-Felder, Lerngruppen (`levels`), Piktogramme für Arbeitsaufträge, Wortsuchsel,
  Buchstabenwolke, Tabellen, Nummerierung, eigene Silbentrennung über
  `language.syllableOverrides`.
- Wann welche Feldart passt (kurze Tabelle).
- Zwei bis drei vollständige kleine Beispieldokumente (Leseblatt mit Silben, Rechenblatt mit
  Übungen und Lösungsblatt, mehrseitiges Heft).
- Prüfliste vor dem Abliefern (gültiges JSON, alle IDs eindeutig, Felder innerhalb der Seite,
  keine erfundenen Übungszahlen).

**Teil 2 – erzeugt:**

- Listen: Schriften (ID, Name, Art), Aufgabenarten (Kennung, deutscher Name, Standard-`config`),
  Text-Effekte, Piktogramm-Symbole, Lineatur-Klassen mit Zeilenhöhe.
- Das vollständige JSON-Schema von `document.json` (aus zod, rund 63 KB).

## Bau und Aktualität

- Ein Test in `apps/web` (dort sind Modell, Generatoren und `defaultTaskConfig` erreichbar)
  baut die Anleitung aus Teil 1 und den erzeugten Listen und vergleicht sie mit
  `docs/ki-anleitung.md`. Weicht sie ab, schlägt er fehl; `pnpm ki-anleitung` schreibt sie neu.
- Derselbe Test liest jedes Beispieldokument aus Teil 1 (JSON-Blöcke mit Markierung) und prüft
  es mit `parseIncomingDocument` plus Füllen der Übungen. Beispiele, die abgen ablehnt,
  lassen den Test scheitern.

## Änderungen in abgen

- **Leere Übungen füllen beim Einlesen:** Server und HTML-Fassung rufen nach dem Prüfen
  `fillTasks` auf (gleiche Funktion wie bei Vorlagen), beim Einlesen einer `.ablatt` und beim
  Einlesen einer Sicherung.
- **Genaue Fehlermeldung:** Die Übersicht zeigt bei einer abgelehnten Datei unter
  „Arbeitsblatt ist ungültig“ die ersten zehn Probleme mit Pfad (z. B. `pages.0.items.3.kind:
Unbekannte Aufgabenart`) und „… und N weitere“. Die Liste lässt sich markieren und an die KI
  zurückgeben.
- **Herunterladen in der Hilfe:** beide Fassungen bieten unter „Wo finde ich was?“ einen
  Eintrag „Anleitung für KI-Assistenten“ mit Knopf zum Herunterladen der Markdown-Datei
  (eingebettet beim Build, in der HTML-Fassung also ohne Netz). Dazu ein Satz, wie man sie
  nutzt: „Gib sie der KI zusammen mit deinem Auftrag.“
- README: kurzer Abschnitt mit Verweis.

## Dem Bauenden überlassen

- Genauer Wortlaut von Teil 1 und Auswahl der Beispiele (Vorgaben oben).
- Darstellung der Problemliste in der Übersicht.
- Ob die erzeugten Listen als Tabellen oder Aufzählungen erscheinen.

## Meine Entscheidungen (zur Prüfung)

- Die Anleitung ist auf Deutsch; Schlüssel und Werte im JSON bleiben, wie sie sind.
- Kein zusätzliches Einlesen von reinem `document.json`: deine KI konnte schon ZIP-Dateien
  bauen. Lässt sich später leicht ergänzen.
- Der Test lebt in `apps/web`, weil die Standard-Vorgaben der Übungen dort liegen.
