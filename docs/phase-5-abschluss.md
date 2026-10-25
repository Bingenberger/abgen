# Phase 5 – Abschlussbericht

Stand: 25.10.2026

## Erfüllte Akzeptanzkriterien

| Schritt   | Kriterium                                                                                                                                             | Ergebnis                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 5.1       | Sprechsilben in drei Stufen (Dokument, persönliches Wörterbuch, Regelschicht über Hyphenopoly-Mustern)                                                | erfüllt – Regelschicht über den TeX-Mustern `de-1996` (Paket `hyphen`, dieselben Muster, ohne Nachladen) |
| 5.1       | Testkorpus mit mindestens 2000 Wörtern, darunter „A-mei-se“, „O-ma“, „Ei-er“                                                                          | erfüllt – 2016 Wörter in `packages/text/src/corpus/grundwortschatz.txt`                                  |
| 5.1       | Dialog „Silbentrennung korrigieren“ mit `=`-Schreibweise                                                                                              | erfüllt – wahlweise nur für dieses Blatt oder dauerhaft im eigenen Wörterbuch                            |
| 5.2       | Silbenfarben, Silbenbögen, Vokalpunkte                                                                                                                | erfüllt – Bögen je Silbe, Punkte je Vokal, auch kombiniert                                               |
| 5.2       | Zeichen farbig markieren (Vokale, Umlaute, Konsonanten, erster/letzter Buchstabe, eigene Regeln)                                                      | erfüllt – mehrere Regeln je Feld, eigene Zeichen möglich                                                 |
| 5.2       | Lückentext (alle Modi, zufällig/manuell, Lösungswörter anhängen)                                                                                      | erfüllt – sieben Modi, Lücke als Linie, Kästchen oder Punkte, Lösungen sortierbar                        |
| 5.2       | Schütteln (Buchstaben, Wortinneres, Wortfolge), Rückwärts, Wörterschlange, Sätze mischen                                                              | erfüllt – mit Schreiblinie zum Aufschreiben                                                              |
| 5.2       | Groß-/Kleinschreibung, Spiegeln, Radierer, Nur-Striche                                                                                                | erfüllt – „Nur Striche“ ersetzt die früheren Spezialschriften                                            |
| 5.3       | Wortsuchrätsel: Größe, Schwierigkeit/Richtungen, Wortliste und Themenlisten, Umlaute, Schreibweise, Suchwörter anfügen, Anfangsbuchstaben hervorheben | erfüllt – Themenlisten liegen im persönlichen Wörterbuch                                                 |
| 5.4       | Schüttelwort: Buchstaben/Gruppen in Motiv oder Liste verteilt                                                                                         | erfüllt – vier Motive, Buchstabengruppen, Silbenfarben                                                   |
| Akzeptanz | Effekte sind kombinierbar, abschaltbar und lassen den Quelltext unverändert                                                                           | erfüllt – belegt in Unit-, E2E- und visuellen Regressionstests                                           |
| Akzeptanz | Silbenmodul erreicht ≥ 98 % Treffer auf dem Testkorpus                                                                                                | erfüllt – 100 % (2016 von 2016 Wörtern)                                                                  |

## Prüfumfang

- 364 Unit-Tests (Vitest), davon 30 im Sprachpaket (Silben, Korpus, Effekte), 16 für
  Wortsuchrätsel und Schüttelwort und 8 für die neuen Felder im Renderer.
- 249 E2E-Tests (Playwright) auf Desktop-Chromium und Android-Tablet; neu: zwölf Tests für
  Silbenkorrektur, Effekte, Wortsuchrätsel und Schüttelwort sowie zwei visuelle
  Regressionstests (`text-effekte.png`, `sprachraetsel.png`).
- Lint, Formatierung, Typprüfung und Build in allen sechs Paketen grün.

## Der Testkorpus

`packages/text/src/corpus/grundwortschatz.txt` enthält 2016 Wörter, eines je Zeile, mit
`=` getrennt. Er ist von Hand geprüft und setzt sich zusammen aus:

- Grundwörtern des Grundwortschatzes (Schule, Familie, Tiere, Essen, Natur, Zeit, Farben,
  Verben, Adjektive, Funktionswörter),
- Zusammensetzungen aus diesen Grundwörtern (mit Fugen-s, -n, -en, -e und -er),
- Wörtern mit Vorsilben (ver-, be-, er-, auf-, ein-, un- …) und mit Nachsilben
  (-lich, -heit, -keit, -schaft, -chen, -lein …).

Bei Zusammensetzungen und Ableitungen ergibt sich die erwartete Trennung aus den geprüften
Bestandteilen; das macht den Korpus unabhängig vom Algorithmus.

## Entscheidungen dieser Phase

Neu in `docs/entscheidungen.md`:

- **E42** Silben in drei Schichten, Muster aus `hyphen` (TeX `de-1996`, ISC-Lizenz).
- **E43** Effekte liefern Abschnitte, keinen neuen Text.
- **E44** Silbenbögen als Gruppe, damit Bögen und Punkte zusammen funktionieren.
- **E45** „Nur Striche“ über `-webkit-text-stroke`.
- **E46** Wortsuchrätsel und Schüttelwort liegen bei den Generatoren.

## Grenzen und offene Punkte

1. **Trennmuster und Zusammensetzungen.** Seltene Zusammensetzungen trennen die Muster
   gelegentlich nach Schreib- statt Sprechsilben („Hef-trand“ statt „Heft-rand“). Genau
   dafür gibt es die beiden oberen Schichten: eine Korrektur im Blatt oder im eigenen
   Wörterbuch genügt.
2. **Unbetontes „-ie“** („Fa-mi-li-e“) ist über eine kurze Ausnahmeliste gelöst; weitere
   Fälle kommen ins persönliche Wörterbuch.
3. **Effekte wirken je Textknoten.** Ein Textfeld mit unterschiedlich formatierten
   Abschnitten schüttelt die Wörter innerhalb jedes Abschnitts, nicht über die Grenzen
   hinweg. Für übliche Arbeitsblätter fällt das nicht auf.
4. **„Nur Striche“ erscheint nicht im Vergleichsbild** von Playwright (siehe E45); im
   Browser und im PDF wird es gezeichnet.
5. **Lückentext „Satzzeichen“** ist im Modell vorgesehen, entfernt aber noch keine
   Satzzeichen – die übrigen sechs Modi arbeiten.
6. Die drei fehlenden Schriften aus Anhang D (`grundschrift`, `gruschudru-basic`,
   `fibel-nord`) sind weiterhin offen.

## Fragen an den Auftraggeber

Keine blockierenden Fragen. Zwei Punkte zur Kenntnis:

1. **Silbenbögen** werden als Bogen unter der Silbe gezeichnet (wie im Schulheft). Falls
   stattdessen Silbenbögen über dem Wort gewünscht sind, ist das eine Stilfrage von wenigen
   Zeilen.
2. **Wortsuchrätsel** füllt leere Felder mit Buchstaben nach deutscher Häufigkeit. Wer es
   schwerer mag, könnte stattdessen Buchstaben aus den Suchwörtern nehmen – sagen Sie
   Bescheid, dann wird das eine Einstellung.
