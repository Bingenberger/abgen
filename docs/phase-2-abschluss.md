# Phase 2 – Abschlussbericht

Stand: 24.10.2026

## Erfüllte Akzeptanzkriterien

| Schritt    | Kriterium                                                                                                                                                               | Ergebnis                                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| alle       | Erstellen aus der Werkzeugleiste (Klick und Drag & Drop), Bearbeiten, Eigenschaften, Druckdarstellung                                                                   | erfüllt – acht Werkzeuge, Bilder über einen Dialog mit Lizenzangaben                  |
| 2.1        | Textfeld mit TipTap, Formatierung je Auswahl, Listen, Einzüge, Zeichen- und Zeilenabstand, Sonderzeichen, automatische Höhe, Malpunkt, Textfluss, Zeilennummern, Rahmen | erfüllt                                                                               |
| 2.2        | Sprechblase und Gedankenwolke mit verschiebbarer Spitze                                                                                                                 | erfüllt – Spitze mit eigenem Anfasser                                                 |
| 2.3        | Formen mit Linienstil und Füllung                                                                                                                                       | erfüllt – alle elf Formen aus Anhang A                                                |
| 2.4        | Bild: Upload, Asset mit Lizenz, Zuschneiden, Spiegeln, Drehen, Transparenz, Weiß transparent, Graustufen/Umriss, Rahmen                                                 | erfüllt                                                                               |
| 2.5        | Tabelle: Zeilen/Spalten, Zellen markieren, Rahmen je Linie, Zellhintergrund, Zellen verbinden, gleichmäßig verteilen, Innenabstand                                      | erfüllt                                                                               |
| 2.6        | Nummerierung: automatische Zählung über Seiten, manuell überschreibbar                                                                                                  | erfüllt                                                                               |
| 2.7        | Schreiblineaturen Klasse 1–4 mit Höhe, Verhältnis, Farben, Hauptzeile, Schreiblernhaus, Text in Lineatur                                                                | erfüllt – Text sitzt auf der gemessenen Grundlinie                                    |
| 2.8        | Karofeld: Kästchengröße, ein Zeichen je Kästchen, Komma/Klammer, Lösungsstrich, dicke Ränder, Kästchenfarbe, Darstellungen                                              | erfüllt – Kästchen lassen sich auch anklicken                                         |
| 2.9        | Seitenrahmen aus Bausteinen, Aufgabenblöcke, Punktespalte, auf alle Seiten anwenden                                                                                     | erfüllt                                                                               |
| 2.10       | Seiteneinrichtung: Format, Ränder, beidseitig, Liniendicke, Lösungsfarbe, Stellenwertfarben, Region                                                                     | erfüllt                                                                               |
| 2.11       | Hinweise für Lehrkräfte je Seite, nicht gedruckt                                                                                                                        | erfüllt                                                                               |
| Akzeptanz  | Für jeden Typ ein visueller Regressionstest der Druckansicht                                                                                                            | erfüllt – elf Screenshots (alle Feldtypen, Seitenrahmen, Arbeits- und Lösungsblatt)   |
| Akzeptanz  | Rechtschreibprüfung (Hunspell, de_DE/de_AT/de_CH, eigenes Wörterbuch) in Text, Lineatur, Tabelle und Sprechblase                                                        | erfüllt – Markierung im Editor, Vorschläge im Panel, persönliches Wörterbuch je Konto |
| Vorgabe V5 | Kontoverwaltung durch die betreuende Person                                                                                                                             | erfüllt – Konten anlegen, Einmal-Passwort, Zurücksetzen, Rollen, Sperren              |

## Prüfumfang

- 227 Unit-Tests (Vitest) in Modell, Render, Generatoren, Text, Server und Editor.
- 92 E2E-Tests (Playwright), davon elf visuelle Regressionstests der Druckansicht.
- Lint, Formatierung, Typprüfung und Build in allen sechs Paketen grün.

## Grenzen und offene Punkte

1. **Lizenz der Wörterbücher.** Die Hunspell-Wörterbücher (igerman98) stehen unter GPL-2.0
   oder GPL-3.0 und liegen unverändert neben dem Programm; sie werden zur Laufzeit geladen,
   nicht eingebunden. igerman98 wird auch unter der OASIS-Lizenz angeboten. **Bitte
   entscheiden**, ob die GPL-Variante im Schulbetrieb in Ordnung ist oder die OASIS-Variante
   beschafft werden soll.
2. **Drei Schriften fehlen weiterhin** (Anhang D): `grundschrift`, `gruschudru-basic`,
   `fibel-nord`.
3. **Textfluss** setzt gleiche Breite und Schrift in der Kette voraus; der Text wird dafür
   versetzt gezeichnet, nicht geteilt (siehe `docs/entscheidungen.md`, E29).
4. **Handgezeichneter Stil** (`setup.handDrawn`) ist als Einstellung vorhanden, wirkt aber
   noch nicht auf die Darstellung – er gehört zum Endausbau (Phase 8).
5. **Aufgabenfelder, Lösungsfelder, Diagramme, Formeln, QR, Vorlesen** zeichnen vorerst einen
   Platzhalter mit der Phase, in der sie entstehen.
6. **iPad/Safari** wird weiterhin nur in der CI geprüft (lokal fehlen die Systembibliotheken
   für WebKit); die Touch-Bedienung läuft lokal gegen das Android-Tablet-Profil.

## Fragen an den Auftraggeber

1. **Wörterbuch-Lizenz:** GPL-Variante behalten oder OASIS-Variante beschaffen (Punkt 1)?
2. **Lineatur-Schriftgröße:** Ohne eigene Angabe füllt die Schrift das Mittelband der
   Lineatur. Ist das die gewünschte Vorgabe, oder soll die Dokumentschrift gelten?
