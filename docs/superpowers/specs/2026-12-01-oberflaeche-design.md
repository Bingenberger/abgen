# Neue Oberfläche („Federmäppchen“) – Design

## Warum

Die Oberfläche wirkt bieder und langweilig: drei Leisten übereinander (App-Kopf, Titelzeile,
Menüleiste), links eine lange, gleichförmige Kachelliste mit 17 Feldern, rechts eine
Eigenschaften-Spalte, die auch ohne Auswahl technische Werte (Seed) in grauen Kästen zeigt.
abgen soll **modern, frisch und freundlich** wirken und zugleich **intuitiv und aufgeräumt**
sein. **Keine Funktion darf verschwinden**, aber alles soll viel besser sortiert sein.

Bisher arbeitet niemand produktiv mit abgen: Gewohnheiten müssen nicht geschont werden, eine
Übergangs- oder Mischform ist ausdrücklich nicht nötig.

## Ziele

- Neuer Editor-Aufbau „E · Federmäppchen unten, Karte am Feld“ (im Browser gezeigt und gewählt).
- Farbwelt „Pastell-Bunt“ (gewählt) für die ganze Anwendung: Editor, Übersicht, Schriften,
  Konten, Anmeldung, Dialoge, Bildeditor, Handy-Seite, Tafelbild-Steuerung, Teilen-Ansicht.
- Jede heutige Funktion hat einen klaren, auffindbaren Platz (Zuordnung unten).
- Bleibt mit Maus, Tastatur und Touch (iPad, Android-Tablet) bedienbar.

## Nicht-Ziele

- Keine Änderungen am Dokumentmodell, an der Druck-/PDF-Ausgabe oder am Server.
- Das Arbeitsblatt selbst sieht unverändert aus (weiß; gedruckt wird, was man sieht).
- Keine neuen Feldtypen.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- Sieht aus wie eine Canva-Kopie (violette Verläufe, linke Symbolleiste mit Ausklappfeld,
  schwebende Eigenschaftsleiste oben). Der erste Entwurf wurde genau deshalb verworfen.
- Kindisch/laut statt freundlich-ruhig.
- Eine Funktion ist nur noch per Tastenkürzel oder gar nicht mehr erreichbar.
- Die Karte am Feld verdeckt ständig das, woran man gerade arbeitet.

## Ansätze (Aufbau)

Gezeigt wurden sechs Aufbauten. Gewählt: **E**.

- A · Nah an Canva (Symbolleiste links, schwebende Leiste oben) – verworfen: zu sehr Canva.
- B · Mischform mit Eigenschaften-Spalte rechts – verworfen: Mischform unnötig, zu sehr Canva.
- C · Heutiger Aufbau neu gestaltet – verworfen: zu wenig neu.
- D · Ein Werkzeugkasten rechts mit Reitern Einfügen/Gestalten/Blatt.
- **E · Federmäppchen unten, Karte am Feld (gewählt).** Unten schwebt eine Leiste mit fünf
  farbigen Themen; ein Klick öffnet darüber eine Auswahl. Die Einstellungen erscheinen als Karte
  neben dem gewählten Feld, „Alle Einstellungen …“ öffnet den Rest. Rundum ist nur Blatt.
- F · Das Blatt als Gliederung (Liste der Aufgaben links).

Farbwelten gezeigt: Pastell-Bunt (gewählt), Hell & luftig, Sonnig.

## Gestaltung (entschieden)

- **Farbwelt Pastell-Bunt:** cremefarbener Hintergrund `#fdf8f0`, Text `#3a3340`, Linien
  `#eadfcf`, weiße Flächen mit weichen, warmen Schatten, große Rundungen (Karten ~16 px,
  Kacheln ~12 px, Knöpfe als Pillen). Hauptaktion (Drucken) in Koralle.
- **Eine Farbe je Thema**, wiederkehrend im Federmäppchen, in den Kacheln der Auswahl
  (helle Tönung) und als Punkt in der Karte am Feld:
  Schreiben Koralle `#ef6f6c`, Üben Mint `#47b39d`, Gestalten Sonnengelb `#f2a541`,
  Bilder Himmelblau `#6c8ef2`, Seiten Flieder `#b07cd8`.
- Das Federmäppchen ist hell (weiß), nicht dunkel.
- Logo-Schriftzug „ab“ Koralle + „gen“ Mint.

## Editor-Aufbau und Zuordnung aller Funktionen (entschieden)

**Kopfzeile** (eine einzige Zeile, ersetzt App-Kopf + Titelzeile + Menüleiste im Editor):
Logo (= zurück zur Übersicht) · Titel (bearbeitbar) · Speicherstand · Rückgängig · Wiederholen ·
**✓ Prüfen** (Rechtschreibung, Silbentrennung korrigieren; Zahl der Funde als Abzeichen) ·
Gesichter beim gemeinsamen Bearbeiten (heutige „Gemeinsam bearbeiten“-Leiste wandert hierher) ·
Teilen · **Drucken** (Hauptaktion) · **☰ Menü**.

**✓ Prüfen – ganzes Blatt (entschieden):** Neu ist eine Rechtschreibprüfung über **alle
Seiten und alle Felder mit Text** (Text, Sprechblase, Tabellenzellen – wie heute `itemText` in
`SpellcheckPanel`). Das Abzeichen zeigt die Zahl unbekannter Wörter im ganzen Dokument. Ein Klick
öffnet eine Liste der Funde (Wort, Seite, Feld, Vorschläge/Ersetzen wie heute,
„Ins Wörterbuch“ falls vorhanden); ein Klick auf einen Fund wechselt zur Seite und wählt das
Feld. Die Liste enthält außerdem den Zugang zu „Silbentrennung korrigieren …“. Das Wörterbuch
lädt beim Öffnen des Editors im Hintergrund; geprüft wird nach einer Tipppause (heute 700 ms),
ohne das Tippen zu bremsen. Die heutige Prüfung je Feld darf in der Karte bzw. „Alle
Einstellungen“ bleiben oder in der Blatt-Liste aufgehen – dem Umsetzenden überlassen.

**☰ Menü:** alle Befehle der bisherigen Menüs Datei, Bearbeiten, Anordnen, Ausrichten und
verteilen, Ansicht, Hilfe – gruppiert, mit Tastenkürzeln (u. a. Speichern, Fassungen, Als Vorlage
speichern, Druckansicht öffnen, Tafelbild öffnen, Seiteneinrichtung, Seitenrahmen, Zur Übersicht,
Tastenkürzel anzeigen). Rechtsklick-Menü und alle Tastenkürzel bleiben wie heute.

**Federmäppchen** (unten mittig, schwebend) mit fünf Themen. Ein Klick öffnet darüber eine
Auswahl mit Kacheln; Kachel anklicken fügt in die Blattmitte ein, Ziehen fügt an der Stelle ein
(wie heute). Oben in jeder Auswahl ein Suchfeld, das über **alle** Themen sucht (ersetzt
„Felder suchen“). Esc oder Klick daneben schließt.

| Thema               | Inhalt                                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Schreiben (Koralle) | Text, Sprechblase, Lineatur, Karofeld (mit Varianten), Formel                                                                                                                  |
| Üben (Mint)         | Aufgabe, Wortsuche, Schüttelwort, Textlösung, Selbstkontrolle, Nummer; „Fertige Bausteine“: Bibliothek                                                                         |
| Gestalten (Gelb)    | Formen (mit Varianten), Tabelle, Diagramm, Piktogramm, QR-Code                                                                                                                 |
| Bilder (Blau)       | Bildsuche (ARASAAC, BildWort, Schulgalerie), Hochladen, vom Smartphone                                                                                                         |
| Seiten (Flieder)    | Seitenübersicht (hinzufügen, löschen, wechseln), Ebenen, Seiteneinrichtung (Format, Ränder), Seitenrahmen, Hinweis zur Seite, Layoutlinien, Niveau-Vorschau, Blatt neu würfeln |

Heutige Katalog-Dialoge für Varianten (Formen, Aufgaben, Raster) dürfen bleiben oder in die
Auswahl wandern – dem Umsetzenden überlassen.

**Karte am Feld** (erscheint neben der Auswahl, weicht aus, wenn kein Platz ist):

- Kopf: farbiger Punkt des Themas + Feldtyp.
- Die wichtigsten Einstellungen des Feldtyps; bei Übungen „Neu würfeln“.
- Aktionsreihe: Duplizieren, Ebene (vor/zurück), Sperren, Löschen.
- „Alle Einstellungen …“ öffnet rechts eine Seitenleiste mit **allen** heutigen Eigenschaften in
  Gruppen (Lage und Größe, Feld, Text, Form, Darstellung, Lösungen, Effekte, Sprache …).
- Mehrere Felder gewählt: Ausrichten, Verteilen, Angleichen, Gruppieren / aufheben.
- Beim Schreiben im Textfeld: die Textleiste (Auszeichnung, Listen und Einzug, Ausrichtung,
  Farbe) statt der Karte.
- Nichts gewählt: keine Karte. Blatt-Einstellungen (Format, Seed …) gibt es unter „Seiten“.

**Seiten bleiben sichtbar** (_Entscheidung des Planers_): Die Auswahl „Seiten“ lässt sich
anheften und bleibt dann als Seitenleiste offen, während man auf dem Blatt arbeitet (wichtig für
Ebenen). Unabhängig davon zeigt die rechte untere Ecke „Seite 1 / 2“ mit Blättern.

**Ecken unten:** links Einrasten, An Lineatur einrasten, Raster, Layoutlinien als
Umschalter; rechts Zoom −/Wert/+, Seite einpassen.

## Weitere Seiten (entschieden: gleicher Stil)

Übersicht (Meine Arbeitsblätter, Neues Arbeitsblatt, Aus Vorlage, Datei einlesen,
Schulbibliothek), Schriften, Konten, Anmeldung, alle Dialoge, Bildeditor, Handy-Seite,
Tafelbild, Teilen-Ansicht bekommen Farbwelt, Rundungen und Typografie. Die Übersicht verliert
das große Banner zugunsten eines freundlichen Kopfes mit den Aktionen und Karten mit
Vorschaubild je Arbeitsblatt; Detailgestaltung dem Umsetzenden überlassen.

## Neu vorgeschlagen, vom Nutzer nicht abgelehnt

- „Zuletzt benutzte Bilder“ im Thema Bilder (aus den Bildern des Dokuments/Bildlagers).
- Vorlage in ein bestehendes Blatt einfügen (unter Üben → Fertige Bausteine).
  Beide sind nachrangig und dürfen als letzte Aufgaben kommen.
  _Entscheidung des Planers:_ Eine Vorlage wird als **neue Seiten hinter der aktuellen Seite**
  eingefügt (kein Verschmelzen auf eine Seite – keine Überlappungsregeln nötig).

## Randbedingungen

- Alle Funktionen bleiben erreichbar; Rechtsklick-Menü und Tastenkürzel unverändert.
- Touch: Ziele ≥ 44 px (`--touch-target`), Federmäppchen und Karte per Finger bedienbar;
  auf Tablets (≤ 1100 px) ersetzt der Aufbau die heutigen Reiter „Felder / Arbeitsblatt /
  Eigenschaften“; die Seitenleiste „Alle Einstellungen“ legt sich dann über das Blatt.
- Smartphones (< 800 px) sind wie heute kein Zielgerät (_Entscheidung des Planers_): der
  Editor bleibt dort bedienbar, die Karte wird zur Leiste am unteren Rand, das Federmäppchen
  zeigt nur Symbole und scrollt waagerecht; keine eigenen E2E-Projekte dafür.
- Barrierefreiheit: zugängliche Namen, Fokusführung (Esc schließt Auswahl/Karte, Fokus kehrt
  zurück), Kontrast mindestens WCAG AA für Text auf den Pastelltönen (Themenfarben nur als
  Flächen/Punkte, Schrift dunkel).
- Dunkelmodus gibt es heute (`prefers-color-scheme: dark`); er bleibt mit einer warmen dunklen
  Variante der Farbwelt.
- Keine externen Dienste/CDNs (Datenschutz): eine eventuelle Oberflächenschrift wird lokal
  mitgeliefert.
- E2E-Tests (Playwright, desktop-chromium, iPad, Android-Tablet) und Bildvergleiche
  (`e2e/__screenshots__`) werden an die neue Bedienung angepasst; die Hilfsfunktionen in
  `e2e/helpers.ts` (`insertTool`, `insertFromToolbar`, `readShape` …) kapseln das.

## Entwürfe

Die im Browser gezeigten Entwürfe liegen unter `docs/superpowers/specs/2026-12-01-oberflaeche-entwuerfe/`
(`layout-v2.html` Aufbau E, `style.html` Farbwelt, `sortierung.html` Zuordnung). Verbindlich
sind Aufbau, Farbwerte und Zuordnung; Maße, Schrift, Kachelraster und Symbole sind Skizze.

## Dem Umsetzenden überlassen

- Komponentenaufteilung, CSS-Struktur (Tokens), Symbole (Phosphor ist vorhanden), Animationen.
- Welche Einstellungen je Feldtyp „die wichtigsten“ auf der Karte sind.
- Genaue Lage der Karte und Ausweichregeln; Gestaltung der Übersichtskarten.
- Ob eine eigene Oberflächenschrift (lokal, freie Lizenz) kommt oder Systemschrift bleibt.
