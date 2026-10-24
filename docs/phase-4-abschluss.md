# Phase 4 – Abschlussbericht (MVP)

Stand: 25.10.2026

## Erfüllte Akzeptanzkriterien

| Schritt   | Kriterium                                                                                                                           | Ergebnis                                                                                         |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 4.1       | Chromium rendert `/print/:docId?mode=worksheet\|solution&variant=n`                                                                 | erfüllt – eigener Container, Adresse genau nach Vorgabe                                          |
| 4.1       | Schriften eingebettet, Vektorgrafik, Ränder exakt                                                                                   | erfüllt – `preferCSSPageSize` mit Seitengröße in mm aus dem Dokument                             |
| 4.1       | Option Beschnittzugabe 3 mm                                                                                                         | erfüllt – Seite wächst um 3 mm je Kante, Schnittmarken an allen vier Ecken                       |
| 4.2       | Arbeitsblatt, Lösungsblatt oder beides                                                                                              | erfüllt – Auswahl im Druckdialog, je Variante erst Arbeits-, dann Lösungsblatt                   |
| 4.2       | Anzahl Varianten (A, B, C …)                                                                                                        | erfüllt – 1 bis 26 Varianten in einem PDF, Buchstabe auf jedem Blatt                             |
| 4.2       | Pro Druckauftrag neu würfeln oder stabil                                                                                            | erfüllt – Haken im Dialog; das gespeicherte Blatt bleibt unverändert                             |
| 4.3       | Dokument als Vorlage speichern, Kategorien, Favoriten, Standardvorlage, Geltungsbereich                                             | erfüllt – privat oder ganze Schule, Favoriten und Standard je Konto                              |
| 4.3       | Mitgelieferte Startvorlagen                                                                                                         | erfüllt – Leeres A4, Mathe-Übungsblatt, Lineaturblatt, Wochenplan, Memory-Karten, Bingo          |
| 4.4       | Export/Import als `.ablatt` (ZIP mit `document.json` und Assets)                                                                    | erfüllt – mit Manifest; Bilder werden beim Einlesen gegen ihren SHA-256 geprüft                  |
| 4.4       | Teilen per privatem Link (Lesen + PDF-Download)                                                                                     | erfüllt – ohne Konto lesbar, Lösungsblatt als PDF, Link jederzeit zurückziehbar                  |
| Akzeptanz | Blatt auf dem Tablet mit Kopfzeile, Text, Bild und drei Aufgabenfeldern, PDF mit Lösungen und zwei Varianten, als Vorlage speichern | erfüllt – `e2e/mvp.spec.ts` läuft auf dem Tablet-Profil und prüft das erzeugte PDF (vier Seiten) |

## Prüfumfang

- 321 Unit-Tests (Vitest), davon 20 neue für Druck, Vorlagen und Austausch im Server und
  15 für Druckauftrag, Blattreihenfolge und Varianten in Editor und Generatoren.
- 224 E2E-Tests (Playwright) auf Desktop-Chromium und Android-Tablet; neu: elf Tests für
  Druckdialog, Varianten, Beschnitt, Vorlagen, Austausch und Freigabe sowie der
  MVP-Abnahmetest. Der PDF-Dienst läuft dabei mit echtem Chromium mit: die Tests prüfen das
  erzeugte PDF auf Seitenzahl und eingebettete Schriften.
- Lint, Formatierung, Typprüfung und Build in allen sechs Paketen grün.
- Docker-Compose-Stack mit vier Containern (`web`, `server`, `pdf`, `postgres`) gebaut und
  gegen eine leere Datenbank geprüft: Blatt aus Vorlage angelegt, PDF mit Lösungsblatt, zwei
  Varianten und Beschnittzugabe erzeugt (vier Seiten, `MediaBox` 215,9 × 303,0 mm, Schriften
  eingebettet), `.ablatt` exportiert und wieder eingelesen, Freigabe-Link ohne Anmeldung
  gelesen und als PDF geladen – ohne Token antwortet die API mit 401.
  Migration `0003_vorlagen_und_freigaben.sql` legt `shares`, `template_favorites` und
  `user_settings` an.

## Entscheidungen dieser Phase

Neu in `docs/entscheidungen.md`:

- **E37** Der PDF-Dienst arbeitet mit einem kurzlebigen Token statt mit einer Sitzung.
- **E38** Varianten entstehen in der Druckansicht; ein Browserlauf liefert das ganze PDF.
- **E39** „Neu würfeln“ beim Drucken ändert das gespeicherte Blatt nicht.
- **E40** Startvorlagen liegen im Code, eigene Vorlagen in der Datenbank.
- **E41** `.ablatt` ist ein ZIP mit Prüfsumme je Bilddatei (gepackt mit `fflate`, MIT).

## Grenzen und offene Punkte

1. **Freigabe-Links laufen standardmäßig nicht ab.** Die API kennt eine Gültigkeit in Tagen,
   die Oberfläche bietet sie noch nicht an. Wenn gewünscht, lässt sich im Teilen-Dialog eine
   Auswahl („7 Tage“, „30 Tage“, „unbegrenzt“) ergänzen.
2. **Der PDF-Dienst hält einen Browser offen** und arbeitet Aufträge nacheinander ab. Für
   eine Schule reicht das; bei vielen gleichzeitigen Drucken wäre eine Warteschlange mit
   mehreren Browserkontexten sinnvoll.
3. **Vorlagen der Schule** kann jede Lehrkraft anlegen, aber nur die Urheberin löschen.
   Ob die betreuende Person fremde Schulvorlagen entfernen können soll, ist offen (siehe
   Frage 1).
4. **Kein Seitenbereich im Druckdialog** („nur Seite 2“); gedruckt wird immer das ganze Blatt.
5. Die drei fehlenden Schriften aus Anhang D (`grundschrift`, `gruschudru-basic`,
   `fibel-nord`) sind weiterhin offen.

## Fragen an den Auftraggeber

1. **Schulvorlagen aufräumen:** Soll die betreuende Person Vorlagen löschen dürfen, die
   andere Lehrkräfte für die Schule freigegeben haben? (Bis dahin gilt: nur die Urheberin.)
2. **Ablauf von Freigabe-Links:** Sollen geteilte Links nach einer Frist automatisch
   ungültig werden, und wenn ja nach welcher?

Beides blockiert nichts; bis zu einer Antwort bleibt es bei der jetzigen Lösung.
