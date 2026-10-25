# Phase 7 – Abschlussbericht

Stand: 25.10.2026

## Erfüllte Akzeptanzkriterien

| Schritt   | Kriterium                                                                                              | Ergebnis                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| 7.1       | Player unter `/play/:code`, rendert dasselbe Modell interaktiv                                         | erfüllt – der Player zeichnet das Blatt wie im Druck und legt die Eingaben darüber (E53)     |
| 7.1       | PWA mit Offline-Speicher                                                                               | erfüllt – Manifest, Service Worker (Programm, Blätter, Schriften, Bilder) und `localStorage` |
| 7.2       | Eingabearten je Lösungsziel: Drag & Drop, Tippen, Auswahl                                              | erfüllt – aus dem Feld abgeleitet (E52); Lösungsleiste mit Ziehen und Antippen               |
| 7.2       | Prüfung pro Seite, begrenzte Versuche                                                                  | erfüllt – Häkchen und Kreuz je Feld, Versuche je Lösung einstellbar                          |
| 7.3       | Assistenz: größere Ziehobjekte, Lösungen sortiert/zusammengefasst, nur gültige Lösungen                | erfüllt                                                                                      |
| 7.3       | Vorlesen (Web Speech API), Belohnungsanimation, PIN-geschützte Einstellungen                           | erfüllt – PIN 2468 (lokal änderbar), Vorlesen abschaltbar                                    |
| 7.4       | Vorlese-Feld (TTS), eigene Sounds (Upload, Aufnahme im Browser), Link-Feld                             | erfüllt – Aufnahme über `MediaRecorder`, Ton als Asset mit Lizenzangabe                      |
| 7.5       | Kurzcode und QR-Code pro Blatt; QR-Code-Feld                                                           | erfüllt – sechs Zeichen ohne O/0 und I/1, QR im Teilen-Dialog und als Feld                   |
| 7.6       | Tafelbild: 16:9 bzw. 4:3, Interaktionen je Feld, Lösungen aufdecken, Varianten, Vollbild, Zurücksetzen | erfüllt – Bedienleiste mit allen Funktionen, Felder beweglich und antippbar                  |
| 7.7       | Pseudonyme Schüler-Codes, `submissions` mit Dokumentrevision, Übersicht für die Lehrkraft              | erfüllt – nur wenn die Lehrkraft „Ergebnisse sammeln“ einschaltet                            |
| Akzeptanz | Ein Blatt aus Phase 6 ist ohne Änderung digital lösbar                                                 | erfüllt – E2E-Test löst ein Blatt mit Rechenpäckchen und Textlösung                          |
| Akzeptanz | Tafelbild läuft auf einem 4K-Display und auf einem iPad                                                | erfüllt – E2E mit 3840 × 2160 und auf dem Tablet-Profil; iPad-Profil läuft in der CI         |

## Prüfumfang

- 432 Unit-Tests (Vitest), davon 8 neue für die Lösungsziele, 6 für den Player-Zustand,
  5 für die API der Kurzcodes und Abgaben sowie 2 für QR-, Link- und Vorlese-Felder.
- 292 E2E-Tests (Playwright) auf Desktop-Chromium und Android-Tablet; neu: neun Tests für
  Player, Assistenz, Kurzcode, Rückmeldung und Tafelbild (einschließlich 4K-Viewport).
- Lint, Formatierung, Typprüfung und Build in allen sechs Paketen grün.

## Entscheidungen dieser Phase

Neu in `docs/entscheidungen.md`:

- **E52** Lösungsziele werden aus dem Dokument abgeleitet.
- **E53** Der Player misst das gezeichnete Blatt, statt den Renderer zu verändern.
- **E54** Antworten und Einstellungen bleiben im Browser.
- **E55** Kurzcode statt langer Adresse.
- **E56** Das Tafelbild verändert das Dokument nicht.

## Grenzen und offene Punkte

1. **Linkfeld „nur erlaubte Seiten“** fragt zurzeit wie „nachfragen“ nach; eine Liste
   erlaubter Adressen gehört in die Instanz-Einstellungen und ist noch nicht gebaut.
2. **Vorlesen** nutzt die Stimmen des Geräts. Auf manchen Android-Geräten ist keine
   deutsche Stimme installiert; dann bleibt es stumm.
3. **Aufnahme im Browser** braucht HTTPS (oder `localhost`) und die Erlaubnis für das
   Mikrofon; in der Schule ist das meist in Ordnung, am Tablet manchmal nicht.
4. **Offline** gilt für Blätter, die vorher einmal geladen wurden; der erste Aufruf
   braucht Netz. Abgaben werden offline noch nicht nachgereicht.
5. **Bildlösungen** lassen sich im Player antippen, die Auswahl aus mehreren Bildern
   (Ablenkerbilder nebeneinander) folgt mit dem Endausbau.
6. Die drei fehlenden Schriften aus Anhang D sind weiterhin offen.

## Fragen an den Auftraggeber

Keine blockierenden Fragen. Drei Punkte zur Kenntnis:

1. **PIN der Assistenz** ist ab Werk `2468` und liegt im Browser des Geräts. Wenn Sie eine
   schulweite PIN möchten, legen wir sie in die Instanz-Einstellungen.
2. **Rückmeldungen** werden pseudonym gespeichert; die Kinder wählen ihr Kürzel selbst.
   Sollen stattdessen feste Kürzel vergeben werden (Liste je Klasse)?
3. **Erlaubte Seiten für Links:** Wenn Sie eine Liste nennen, bauen wir die dritte
   Sicherheitsstufe darauf auf.
