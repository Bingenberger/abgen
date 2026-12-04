# Wortlisten-Werkstatt – Entwurf

Stand: 3. Dezember 2026. Gewählt: Weg A (eigener Bereich, ersetzt das Wörterbuch der
Bibliothek). Vorbild ist der WorkSheetCrafter.

## Warum

Viele Bundesländer schreiben einen Grundwortschatz vor. Lehrkräfte wollen daraus – und aus
eigenen Listen – gezielt Wörter auswählen (etwa „alle Wörter mit ie“ oder „nur aus den
Buchstaben, die wir schon kennen“), passende Bilder dazu bekommen, ohne jedes einzeln zu
suchen, und mit der Auswahl sofort Übungen erzeugen. Das jetzige Wörterbuch der Bibliothek
ist „nur Mittelgut“: ein selbst geschriebener Testkorpus, ein einziger „Enthält“-Filter,
keine Bilder, keine Übungen.

## Ziele

- Amtliche Grundwortschatz-Listen der Länder, soweit öffentlich verfügbar; **NRW ist Pflicht**.
- Eigene Wortlisten anlegen, einfügen (eine Zeile je Wort oder durch Komma), umbenennen,
  löschen; sie gehören der Lehrkraft und liegen auf dem Server.
- Kombinierbare Filter; alle Bedingungen gelten zugleich.
- Bilder für die ganze Auswahl auf einmal, je Wort austauschbar, aufs Blatt ziehbar.
- Übungen aus der Auswahl in einem Schritt.

## Nicht-Ziele

- Wortarten außer „Nomen“ (erkannt an der Großschreibung); keine Verb/Adjektiv-Datenbank.
- Ton, Online-Übungen, Lernstandsverwaltung.
- Länder ohne öffentlich zugängliche Liste werden nicht nachgebaut.

## Anti-Ziele

- Keine personenbezogenen Daten an fremde Dienste; an BildWort/ARASAAC gehen nur die
  Suchwörter, und das über den Server (wie heute).
- Keine fremd verlinkten Bilder: gewählte Bilder kommen ins eigene Bildlager.
- Kein Blatt, das ohne Netz nicht mehr druckt.

## Ansätze (gewählt: A)

- **A – Werkstatt als eigener Bereich** (gewählt): Liste wählen → filtern → anhaken →
  „Bilder holen“ / „Übung erstellen“. Übungen bekommen eine Kopie der Wörter.
- **B – Wortauswahl im Blatt gespeichert, Übungen verknüpft:** Änderungen an der Auswahl
  ändern alle Übungen. Mächtiger, aber aufwendig; später auf A aufsetzbar.
- **C – Bibliothek nachbessern:** bessere Filter und Bilder, aber keine Übungen.

## Wortlisten

- Eingebaute Listen liegen als Dateien im Paket `@abgen/text` (`wordlists/<id>.json`) mit
  Titel, Land, Quelle (Herausgeber, Titel, Adresse, Abrufdatum) und je Wort optional:
  Silben (`Ta=sche`), Klassenstufe (`1/2`, `3/4`), Kennzeichen der Quelle (NRW:
  Nachdenkwort / Merkwort).
- Umfang Stufe 1, soweit die amtliche Datei öffentlich abrufbar ist: NRW (533, Pflicht),
  Hessen, Baden-Württemberg, Rheinland-Pfalz, Berlin/Brandenburg, Bayern. Länder ohne
  gefundene amtliche Liste erscheinen nicht.
- Jede Liste wird einmalig aus der amtlichen Datei übernommen (Hilfsskript unter
  `scripts/wordlists/`), von Hand gegen die Quelle geprüft (Wortzahl stimmt) und mit
  Quellenangabe eingecheckt. In der Werkstatt steht die Quelle unter der Liste.
- Der bisherige Korpus bleibt als „abgen-Wortschatz (allgemein)“ wählbar.
- Eigene Listen: neue Ablage je Lehrkraft (wie das persönliche Wörterbuch), mit Name und
  Wörtern. Eine gefilterte Auswahl lässt sich „als eigene Liste speichern“.

## Filter

Reine Funktion `filterWords(words, filter)` in `@abgen/text`, Groß/klein egal:

| Filter                    | Bedeutung                                                                                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| enthält alle von          | jede Angabe kommt vor („e, i“ oder „sch, ie“)                                                                                                             |
| enthält eines von         | mindestens eine Angabe kommt vor                                                                                                                          |
| enthält nicht             | keine Angabe kommt vor                                                                                                                                    |
| nur aus diesen Buchstaben | jedes Zeichen des Wortes ist durch die Angaben abgedeckt; Angaben mit mehreren Buchstaben („sch“, „ei“) zählen als Einheit; Umlaute/ß nur, wenn angegeben |
| beginnt mit / endet auf   | Buchstabenfolge                                                                                                                                           |
| Silben                    | von–bis (Silben aus der Liste, sonst aus dem Silbenmodul)                                                                                                 |
| Länge                     | Buchstaben von–bis                                                                                                                                        |
| Nomen                     | nur Nomen / keine Nomen (Großschreibung)                                                                                                                  |
| Kennzeichen               | z. B. nur Merkwörter (NRW), Klassenstufe 1/2                                                                                                              |

Eingaben in einem Feld durch Komma oder Leerzeichen getrennt. Treffer alphabetisch, Anzahl
sichtbar.

## Die Werkstatt (Oberfläche)

Eigener Dialog „Wortlisten“, erreichbar aus dem Federmäppchen (Thema Schreiben/Üben) und
dem Menü; die Bibliothek behält nur die Lesetexte.

```
┌ Wortlisten ───────────────────────────────────────────────────────────┐
│ Liste: [Grundwortschatz NRW ▾]  [+ Eigene Liste]   Quelle: QUA-LiS NRW │
├────────────────────┬──────────────────────────────────────────────────┤
│ Filter             │ 37 Treffer    [Alle] [Keine]   ☑ 12 ausgewählt     │
│ enthält alle von   │ ☑ Biene  ☑ Brief  ☐ die  ☑ Dieb  ☑ fliegen  …      │
│ [ie            ]   │                                                    │
│ nur aus Buchst.    │                                                    │
│ [              ]   │                                                    │
│ Silben [1]–[2]     │                                                    │
│ ☐ nur Nomen        │                                                    │
├────────────────────┴──────────────────────────────────────────────────┤
│ [Bilder holen]  [Übung erstellen ▾]  [Als eigene Liste speichern]     │
└───────────────────────────────────────────────────────────────────────┘
```

Auf Tablets untereinander statt nebeneinander. Die Auswahl bleibt erhalten, solange das
Blatt offen ist.

## Bilder

- „Bilder holen“ fragt über einen neuen Server-Endpunkt je ausgewähltem Wort den ersten
  Treffer ab (Reihenfolge: BildWort, dann ARASAAC; einstellbar) und zeigt ein Raster
  Wort + Bild. Wörter ohne Treffer zeigen „kein Bild“.
- Je Wort „anderes Bild“: öffnet die vorhandene Suche mit dem Wort, Wahl ersetzt den Treffer.
- Ein Bild aufs Blatt ziehen (oder antippen → einfügen) übernimmt es wie heute ins
  Bildlager und legt ein Bildfeld an; Lizenz und Bildnachweis wie bisher.
- Höchstens 40 Wörter je Abruf; mehr nacheinander. Treffer werden für die Sitzung gemerkt.

## Übungen

„Übung erstellen“ legt auf der aktuellen Seite ein neues Feld mit einer **Kopie** der
ausgewählten Wörter an (und, wo nötig, ihren Bildern im Bildlager). Danach ist die Übung
unabhängig; ihre Wörter lassen sich in den Eigenschaften ändern (eine Zeile je Wort).

Vorhandene Formate, die befüllt werden: Wortsuche, Schüttelwort, Kreuzworträtsel (Hinweis
leer = Schreiblinie, mit Bild: Bild als Hinweis), Silbenrätsel (Silben aus Liste/Silbenmodul).

Neue Aufgabenarten, **Stufe 1**:

1. **Bild-Wort-Zuordnung** (`wordPictureMatch`): links Bilder, rechts die Wörter gemischt,
   je ein Punkt zum Verbinden; Lösung: Verbindungslinien.
2. **Schreib das Wort zum Bild** (`pictureWrite`): Bild mit Schreiblinie (auf Wunsch
   Lineatur der Klassenstufe); Lösung: das Wort auf der Linie.
3. **Lückenwörter** (`gapWords`): Lücken für die Vokale, für eine gewählte Buchstabengruppe
   (Vorgabe: die Angabe aus „enthält alle von“, z. B. „ie“) oder zufällig; Lösung: die
   Buchstaben in der Lösungsfarbe.
4. **ABC-Ordnen** (`abcOrder`): Wörter gemischt, nummerierte Schreiblinien; Lösung: die
   Reihenfolge.

**Stufe 2:** Silbenbögen (`syllableArcs`), Wort-Bild-Karten zum Ausschneiden/Memory
(`wordCards`), Wörter sortieren in Spalten (`wordSort`: nach Silbenzahl, Anfangsbuchstabe,
Nomen/keine Nomen oder selbst benannte Spalten).

Bildformate brauchen Bilder: in der Konfiguration `pictures: { [Wort]: assetId }`. Fehlt ein
Bild, zeigt der Editor einen Platzhalter „Bild fehlt“, der Druck lässt das Wort weg (mit
Hinweis in der Prüfung). Die Dokumentprüfung kennt diese Bildbezüge; der Bildnachweis im
PDF nennt auch Bilder in Aufgaben.

## Prüfung und Tests

- `filterWords`: Tabelle aus Fällen je Filter, „nur aus diesen Buchstaben“ mit „sch“, „ei“,
  Umlauten, Großschreibung.
- Listen: Wortzahl je Liste entspricht der Quelle; keine doppelten Wörter; Quelle gesetzt.
- Generatoren der neuen Arten: Lösung passt, alle Wörter kommen vor, Platz wird beachtet.
- Browser: Liste NRW wählen → „ie“ filtern → anhaken → Übung „Lückenwörter“ erzeugt Feld mit
  den Wörtern; „Bilder holen“ mit nachgebildetem Bilddienst.

## Festlegungen des Entwurfs (meine Entscheidung, zur Prüfung)

1. Zwei Stufen; Stufe 1 = Werkstatt, Bilder, Formate 1–4.
2. BildWort vor ARASAAC (BildWort ist CC BY, ARASAAC nicht-kommerziell mit Namensnennung).
3. Nomen nur über Großschreibung.
4. Übungen bekommen eine Kopie der Wörter (keine Verknüpfung, siehe Weg B).
5. Bibliothek behält Lesetexte; ihr Wörterbuch-Reiter verweist auf die Werkstatt.

## Entschieden von der Lehrkraft

- Amtliche Listen ohne ausdrückliche Lizenz werden mit Quellenangabe aufgenommen
  (3. Dezember 2026).

## Dem Umsetzenden überlassen

Genaue Maße der neuen Felder, Tastaturbedienung der Trefferliste, Zwischenspeicher der
Bildtreffer, Wortlaut der Hinweise.
