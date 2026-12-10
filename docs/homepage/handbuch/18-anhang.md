# Anhang: Tastenkürzel, Dateiformat, Fragen

## Tastenkürzel

Auf dem Mac nimmst du statt [[Strg]] die Taste [[⌘]]. Alle Tastenkürzel siehst du in abgen auch mit
[[F1]].

### Datei und Bearbeiten

| Was                              | Tasten                                    |
| -------------------------------- | ----------------------------------------- |
| Speichern                        | [[Strg]] + [[S]]                          |
| Drucken                          | [[Strg]] + [[P]]                          |
| Rückgängig                       | [[Strg]] + [[Z]]                          |
| Wiederherstellen                 | [[Strg]] + [[Umschalt]] + [[Z]]           |
| Ausschneiden, Kopieren, Einfügen | [[Strg]] + [[X]], [[C]], [[V]]            |
| Duplizieren                      | [[Strg]] + [[D]]                          |
| Löschen                          | [[Entf]]                                  |
| Alles auswählen                  | [[Strg]] + [[A]]                          |
| Auswahl aufheben                 | [[Esc]]                                   |
| Sperren / entsperren             | [[Strg]] + [[L]]                          |
| Text schreiben                   | [[Eingabe]]                               |
| Silbentrennung korrigieren       | [[Strg]] + [[Alt]] + [[S]]                |
| Aufgabe neu würfeln              | [[Strg]] + [[Alt]] + [[W]]                |
| Blatt neu würfeln                | [[Strg]] + [[Alt]] + [[Umschalt]] + [[W]] |

### Einfügen

| Was         | Tasten                          |
| ----------- | ------------------------------- |
| Text        | [[Strg]] + [[Umschalt]] + [[T]] |
| Sprechblase | [[Strg]] + [[Umschalt]] + [[B]] |
| Lineatur    | [[Strg]] + [[Umschalt]] + [[I]] |
| Karofeld    | [[Strg]] + [[Umschalt]] + [[Q]] |
| Tabelle     | [[Strg]] + [[Umschalt]] + [[A]] |
| Form        | [[Strg]] + [[Umschalt]] + [[F]] |
| Aufgabe     | [[Strg]] + [[Umschalt]] + [[R]] |
| Nummer      | [[Strg]] + [[Umschalt]] + [[M]] |

### Anordnen und ausrichten

| Was                                | Tasten                                             |
| ---------------------------------- | -------------------------------------------------- |
| Nach vorne / nach hinten           | [[Strg]] + [[↑]] / [[↓]]                           |
| Ganz nach vorne / ganz nach hinten | [[Strg]] + [[Umschalt]] + [[↑]] / [[↓]]            |
| Gruppieren / Gruppierung aufheben  | [[Strg]] + [[G]] / [[Strg]] + [[Umschalt]] + [[G]] |
| Links / rechts ausrichten          | [[Strg]] + [[Alt]] + [[←]] / [[→]]                 |
| Oben / unten ausrichten            | [[Strg]] + [[Alt]] + [[↑]] / [[↓]]                 |
| Waagerecht / senkrecht zentrieren  | [[Strg]] + [[Alt]] + [[H]] / [[V]]                 |
| Waagerecht / senkrecht verteilen   | [[Strg]] + [[Umschalt]] + [[H]] / [[V]]            |
| Breite / Höhe / Größe angleichen   | [[Strg]] + [[Alt]] + [[1]] / [[2]] / [[3]]         |

### Ansicht

| Was                      | Tasten                          |
| ------------------------ | ------------------------------- |
| Vergrößern / verkleinern | [[+]] / [[-]]                   |
| Originalgröße (100 %)    | [[0]]                           |
| Seite einpassen          | [[9]]                           |
| Einrasten ein / aus      | [[Strg]] + [[Umschalt]] + [[E]] |
| Raster ein / aus         | [[Strg]] + [[Umschalt]] + [[K]] |
| Layoutlinien ein / aus   | [[Strg]] + [[Umschalt]] + [[L]] |
| Hilfe und Tastenkürzel   | [[F1]]                          |

### Maus, Stift und Touch

| Was                                     | So geht es                                             |
| --------------------------------------- | ------------------------------------------------------ |
| Auswahl um 1 mm / 5 mm verschieben      | Pfeiltasten / [[Umschalt]] + Pfeiltasten               |
| Zwischen überlappenden Feldern wechseln | [[Tab]]                                                |
| Zoomen                                  | [[Strg]] + Mausrad, auf dem Tablet mit zwei Fingern    |
| Bewegung auf eine Achse beschränken     | [[Umschalt]] beim Ziehen                               |
| Einrasten kurz aus                      | [[Alt]] beim Ziehen, auf dem Tablet ein zweiter Finger |
| Seitenverhältnis halten                 | [[Umschalt]] beim Skalieren                            |
| Symmetrisch um die Mitte skalieren      | [[Strg]] beim Skalieren                                |
| Auswahlrechteck auf dem Tablet          | Finger halten, dann ziehen                             |

## Das Dateiformat .ablatt

Eine `.ablatt`-Datei ist ein ZIP-Archiv. Darin liegen `manifest.json` mit Titel und Datum,
`document.json` mit dem ganzen Blatt – allen Seiten, Feldern und Einstellungen – und die Bilddateien.
Server- und HTML-Fassung schreiben und lesen dasselbe Format. Eine Datei aus der einen Fassung
öffnest du also auch in der anderen.

Die Anleitung für KI-Assistenten beschreibt `document.json` vollständig. Damit kann eine KI Blätter
bauen, siehe [Blätter mit einer KI bauen](kapitel:16-ki-anleitung).

## Häufige Fragen

### Wo sind meine Blätter gespeichert?

In der Browser- und der HTML-Fassung im Speicher deines Browsers, auf deinem Gerät. In der
Serverfassung auf dem Server deiner Schule.

### Ich sehe meine Blätter nicht mehr. Was ist passiert?

Wahrscheinlich nutzt du einen anderen Browser, ein anderes Gerät oder ein privates Fenster – oder der
Browserspeicher wurde gelöscht. Lies deine letzte Sicherung mit **Sicherung einlesen** ein.

### Wie sichere ich alles?

In der Übersicht mit **Alle Blätter sichern**. Du bekommst eine Datei mit allen Blättern, Ordnern und
Vorlagen. Siehe [Ordnen und sichern](kapitel:15-ordnen-und-sichern).

### Warum ist mein Ausdruck zu klein?

Im Druckdialog des Browsers stehen Ränder oder Skalierung falsch. Stelle die Ränder auf **Keine** und
die Skalierung auf **100 %**. Siehe [Drucken](kapitel:13-drucken).

### Warum fragt die Bildsuche nach meiner Zustimmung?

Für die Bildsuche fragt dein Browser die Bildsammlungen direkt. Dabei gehen dein Suchwort und deine
IP-Adresse an diese Dienste. Deshalb weist abgen vorher darauf hin. Gib nie Namen von Kindern als
Suchwort ein.

### Kann ich abgen ohne Internet nutzen?

Ja, mit der HTML-Datei. Nur die Bildsuche braucht eine Verbindung.

### Wie gebe ich ein Blatt an eine Kollegin weiter?

Lade es im Menü als `.ablatt` herunter und schicke ihr die Datei. Sie öffnet sie mit
**Datei einlesen**. In der Serverfassung geht es auch über einen Link oder gemeinsames Bearbeiten.

### Warum sind manche Zahlen rot?

Rot sind Lösungen. Sie erscheinen nur auf dem Lösungsblatt, nicht auf dem Arbeitsblatt. Siehe
[Lösungen](kapitel:12-loesungen).
