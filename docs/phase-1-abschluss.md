# Phase 1 – Abschlussbericht

Stand: 24.10.2026

## Erfüllte Akzeptanzkriterien

| Schritt | Kriterium                                                                   | Ergebnis                                                                                                                                        |
| ------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1     | 210 × 297 mm bei 100 % in realer Größe                                      | erfüllt – E2E prüft 793,7 × 1122,5 px bei 96 dpi                                                                                                |
| 1.1     | Zoom per Strg+Mausrad, Pinch und Tastatur, „Seite einpassen“                | erfüllt – Mausrad um die Zeigerposition, Zwei-Finger-Geste (E2E über CDP), `+`, `-`, `0`, `9`                                                   |
| 1.1     | Zoom bleibt flüssig bei 50 Feldern                                          | erfüllt – Leistungstest: 8 Zoomschritte mit 50 Feldern, Median < 100 ms                                                                         |
| 1.2     | Auswählen, Verschieben, Skalieren, Drehen                                   | erfüllt – Klick, Auswahlrechteck, Umschalt/Strg+Klick, Tab bei Überlappung                                                                      |
| 1.2     | Funktioniert mit Maus **und** auf iPad (Safari) und Android-Tablet (Chrome) | **teilweise belegt** – Maus und Android-Tablet (Touch) laufen hier grün; iPad/WebKit läuft nur in der CI, echte Geräte sind noch nicht getestet |
| 1.3     | Unit-Tests für Kanten, Mitten, Abstände, Grundlinie                         | erfüllt – 31 Tests für die Snap-Berechnung                                                                                                      |
| 1.3     | E2E-Test: Feld auf gleiche Höhe ziehen, Koordinaten prüfen                  | erfüllt – rastet von 41 mm auf 40 mm ein, mit abgeschaltetem Einrasten bleibt 41 mm                                                             |
| 1.4     | Alle Befehle per Menü, Kontextmenü und Tastenkürzel                         | erfüllt – Unit-Test erzwingt für jeden Bearbeitungsbefehl Kürzel und Kontextmenü-Eintrag                                                        |
| 1.4     | Tastenkürzel-Übersicht im Hilfe-Dialog                                      | erfüllt – F1, zusätzlich Maus-, Stift- und Touch-Gesten                                                                                         |
| 1.5     | Jede Änderung aus 1.2–1.4 ist rückgängig machbar                            | erfüllt – Immer-Patches, 200 Schritte, ein Ziehvorgang = ein Schritt                                                                            |
| 1.6     | Werte ändern sich live beim Tippen und per Mausrad                          | erfüllt – beides als E2E geprüft                                                                                                                |
| 1.7     | Nach Neuladen ist der Stand identisch                                       | erfüllt – E2E nach `reload`; gegen echtes PostgreSQL zusätzlich auf tiefe Gleichheit geprüft                                                    |
| 1.7     | Revisionen sind auswählbar                                                  | erfüllt – Fassungen-Dialog mit Rücksprung, serverseitig je Speicherung eine Revision                                                            |

## Prüfumfang

- 184 Unit-Tests (Vitest) in Modell, Render, Generatoren, Text, Server und Editor.
- 40 E2E-Tests (Playwright) je Zielprofil; grün auf `desktop-chromium` (Maus) und
  `android-tablet` (Touch).
- Gegen die laufende Instanz (`docker compose up`) geprüft: Konto anlegen, Dokument
  speichern und laden (tief gleich), Fassungen, Rücksprung, Suche nach Titel und Tag.

## Grenzen und offene Punkte

1. **iPad/Safari nur in der CI.** WebKit lässt sich auf dem Entwicklungsrechner (CachyOS)
   nicht starten, weil Systembibliotheken fehlen (`libicu74`, `libxml2`, `libflite1`, nur
   als Debian-Pakete angeboten). Die CI installiert WebKit mit `--with-deps` und fährt die
   Profile `ipad` und `android-tablet`. Ein Test auf echten Geräten steht noch aus.
2. **Felder sind noch Platzhalter.** „Feld einfügen“ legt eine rechteckige Form an; Text,
   Lineaturen, Tabellen, Bilder und Aufgaben entstehen in Phase 2. Auswahl, Verschieben,
   Skalieren, Drehen, Einrasten und Anordnen arbeiten aber schon mit allen Feldtypen des
   Modells.
3. **Yjs/Mehrbenutzerbetrieb** ist wie vorgesehen nicht Teil dieser Phase.
4. **PostgreSQL-Umsetzung ohne automatische Tests.** Die Server-Tests laufen gegen den
   Speicher im Arbeitsspeicher; die PostgreSQL-Variante ist von Hand gegen die laufende
   Instanz geprüft. Integrationstests mit einem Postgres-Dienst in der CI sind vorgemerkt.
5. **Registrierung.** Das erste Konto einer Instanz wird in der Oberfläche angelegt, weitere
   nur mit `ALLOW_REGISTRATION=true`. Eine Kontoverwaltung in der Oberfläche (Konten anlegen,
   Passwort ändern) ist noch nicht vorhanden – bitte sagen, ob sie in Phase 2 mit soll.

## Fragen an den Auftraggeber – beantwortet am 24.10.2026

1. **Kontoverwaltung:** Die betreuende Person soll Konten anlegen und Passwörter zurücksetzen
   können. Umsetzung mit Rolle `admin`, Kontenverwaltung in der Oberfläche und Einmal-Passwort
   beim Zurücksetzen – siehe `docs/entscheidungen.md`, V5.
2. **Platzhalter-Feld:** Formen bleiben dauerhaft. Das Rechteck wächst in Phase 2.3 zum
   Formwerkzeug mit allen Formen aus Anhang A – siehe V4.

Damit sind Punkt 2 und 5 unter „Grenzen und offene Punkte“ geklärt; Phase 2 kann ohne offene
Rückfragen beginnen.
