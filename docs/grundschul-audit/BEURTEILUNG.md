# Untersuchung aus Sicht einer Grundschullehrkraft

Stand: 26. Oktober 2026. Untersucht wurde der vorhandene Arbeitsstand einschließlich der bereits uncommitteten Änderungen. Die Untersuchung verändert keine Anwendungsfunktionen.

Nachtrag: Die daraus am 27. Oktober abgeleiteten Änderungen sind in [UMSETZUNG.md](UMSETZUNG.md) dokumentiert. Dieser Bericht beschreibt weiterhin den Zustand vor diesen Änderungen.

**Gesamturteil:** Die App bietet einen vielseitigen Werkzeugkasten für selbst gestaltetes Grundschulmaterial. Für erfahrene Lehrkräfte kann sie bereits nützlich sein. Für eine verlässlich zeitsparende Materialproduktion und selbstständige digitale Arbeit einer ganzen Klasse fehlen jedoch entscheidende Absicherungen: fachlich richtige Generatorvorgaben, vollständig sichtbare Aufgaben, tatsächlich bedienbare digitale Formate und verlässliche Rückmeldungen. Diese vier Punkte sind derzeit wichtiger als zusätzliche Aufgabenarten.

**1. Was tatsächlich untersucht wurde**

- Lokaler Betrieb von Weboberfläche, API mit Arbeitsspeicher und Chromium-PDF-Dienst; keine Verwendung echter Kinder- oder Schuldaten.
- Anmeldung, Arbeitsbereich, Vorlagenauswahl und Öffnen der Mathevorlage im aktuellen Editor.
- Alle 31 Aufgabenarten mit ihren Standardkonfigurationen und Standardgrößen: Aufgabe erzeugen, speichern, Kurzcode anlegen, im Browser öffnen, Lösungsziele und vorhandene Eingabefelder vergleichen. Dokument-Seed 4711; Feldkennung jeweils `audit-<Aufgabenart>`.
- Eigene fachliche Gegenbeispiele für Geld, Überträge, gemischte Zahlenmauern und die Auswahl von Einmaleins-Reihen bei Division.
- Digitales Bearbeiten, Kürzelwechsel am selben Gerät, Prüfen, Zurücksetzen und mehrseitiges Blatt mit Ergebnissammlung.
- Unterrichtsansicht auf Desktop und in emulierten Tablet-Abmessungen, Druckansicht, Tafelbild sowie echter PDF-Export mit zwei Varianten und jeweils Arbeits- und Lösungsblatt.
- Quellcodeprüfung zu Differenzierung, Texten, Silbenhilfen, Anlauttabelle, Speicherung, Lösungsvergleich, Freigaben und Offlineverhalten.
- Bestehende Tests: **604 Tests in 43 Testdateien bestanden**. TypeScript-Prüfung aller Pakete bestanden.

Die Browseruntersuchung lief in Chromium. Tablet-Abmessungen ersetzen keinen Versuch mit echten Fingern, Bildschirmtastatur, Safari, Stift oder Screenreader. Eine vollständige Barrierefreiheitsprüfung, ein Test mit einer Schulklasse, ein Papierausdruck am Schulkopierer und eine Prüfung des produktiven Datenbankbetriebs fanden nicht statt. Der aktive Offlineversuch prüft Weiterarbeiten und Abgabe bei Netzausfall, nicht die vollständige Installation und Wiederöffnung der PWA. Die 31 Standardfälle sind keine vollständige Prüfung aller Einstellungskombinationen.

Beim Beenden der Testdienste zeigte die gesammelte Ausgabe des Vite-Entwicklungsservers wiederholt die React-Meldung `Maximum update depth exceeded` während der Browserprüfung. Der erfasste `pageerror`-Kanal blieb leer; dieser Kanal enthält solche Konsolenmeldungen nicht. Eine konkrete auslösende Komponente und das Verhalten im Produktionsbuild wurden nicht isoliert. Dies ist ein zusätzlicher offener Stabilitätsbefund und ausdrücklich keine Bestätigung eines fehlerfreien Laufzeitverhaltens.

Belege: [Messwerte aller Aufgabenarten](messungen.json), [fachliche Gegenbeispiele](mathe-stichproben.json), [Lern- und Abgabeversuche](lernen-messungen.json), [PDF](mathe-arbeitsblatt-und-loesungen.pdf).

**2. Die wichtigsten Unterrichtsprobleme**

Priorität P1 bedeutet: vor breiter Verwendung der betroffenen Funktion beheben. P2 bedeutet: wichtig für Alltagstauglichkeit und Qualität. „Praktisch bestätigt“ bezeichnet einen eigenen Browser- oder Generatorversuch; „Codebefund“ eine nachvollziehbare Implementierungsgrenze ohne vollständigen Praxistest.

| Befund                                                                            | Priorität / Nachweis                      | Folge für Lehrkraft und Kind                                                     |
| --------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------- |
| 19 Aufgabenarten haben digitale Lösungsziele, aber keine Eingabefelder            | P1, praktisch bestätigt                   | Kinder können Aufgaben sehen und prüfen, aber keine Antwort abgeben.             |
| Mathevorlage überlagert Name/Datum; letzte Rechenzeile ist abgeschnitten          | P1, Editor, Druckansicht und echtes PDF   | Schon mitgeliefertes Material muss vor dem Kopieren repariert werden.            |
| Geldaufgaben mit „nur Scheine“ können falsche Lösungen enthalten                  | P1, Generatorversuch                      | Ein richtig zählendes Kind würde eine falsche Musterlösung erhalten.             |
| Gemischte Zahlenmauern können viele gültige Lösungen besitzen                     | P1, Generatorversuch und Vergleichslogik  | Eigene richtige Lösungen werden digital als falsch gewertet.                     |
| „Mit Übertrag“ ausgeschaltet verhindert nicht alle Überträge                      | P1, Generatorversuch                      | Gezielte Förderung ohne Übergang ist nicht zuverlässig einstellbar.              |
| Ein Kinderkürzelwechsel übernimmt Antworten und Versuche                          | P1, Browser und gespeicherte Abgaben      | Ergebnisse können dem falschen Kind zugeordnet werden.                           |
| Eine vollständig richtige Seite meldet ein mehrseitiges Blatt als fertig          | P1, Browser und gespeicherte Abgabe       | Die Lehrkraft erhält eine irreführende Fertigmeldung.                            |
| Offline-Abgaben werden nicht automatisch nachgesendet                             | P1 bei Ergebnissammlung, Browser und Code | Lernarbeit bleibt lokal, die Lehrkraft sieht einen veralteten Stand.             |
| Anlauttabelle enthält nur Buchstaben und Wörter; Standardhöhe schneidet Zeilen ab | P1 für Nutzung als Erstlesehilfe, Browser | Kinder brauchen zum Benutzen der vermeintlichen Lesehilfe bereits Lesefähigkeit. |
| Doppelklick-Zelleneditor unterstützt nur drei Aufgabenarten                       | P2, Codebefund                            | Der allgemeine Hinweis zur manuellen Eingabe verspricht mehr als verfügbar ist.  |
| Rückmeldungen und Lösungskriterien sind zu wenig auf das Lernziel abgestimmt      | P2, Browser und Code                      | Richtige Schreibweisen bzw. alternative Wege werden unangemessen bewertet.       |
| Rückmeldeübersicht zeigt fast nur „fertig/in Arbeit“ und Anzahl Antworten         | P2, Codebefund                            | Förderentscheidungen erfordern weiterhin manuelle Nacharbeit.                    |

**3. Fachliche Qualität Mathematik**

**Rechengeld: echter inhaltlicher Fehler.** Mit `pieces: notes`, Höchstbetrag 2000 Cent und Zufallsstart 0 erzeugt der Generator einen Erwartungswert von **18,10 €**. Gegeben sind ein 10-Euro-Schein und ein 5-Euro-Schein: **15 €**. Der Betrag wird unabhängig von den erlaubten Stückelungen gezogen; die anschließende Zerlegung verwirft einen nicht darstellbaren Rest. Die Lehrkraft müsste jede Aufgabe nachrechnen. Das gilt bereits für Papier und Musterlösung, unabhängig von den fehlenden digitalen Eingabefeldern. Behebung: ausschließlich vollständig darstellbare Beträge erzeugen und die Summe der Stückelungen gegen die Lösung prüfen. Quelle: [formats.ts](../../packages/generators/src/generators/formats.ts), `splitAmount` und `moneyGenerator`.

Außerdem sind offene Bezahlaufgaben fachlich mehrdeutig: Für denselben Betrag sind verschiedene Münzkombinationen richtig. Eine einzelne gespeicherte Stückelung ist dafür kein ausreichendes Prüfkriterium. Die Aufgabe muss entweder „mit möglichst wenigen Münzen“ präzisieren oder wertgleiche Kombinationen akzeptieren. Die verwendeten Münz- und Scheinbilder sind abstrakte beschriftete Formen; ihre Eignung für das Erkennen realer Geldstücke ist gesondert zu betrachten.

**Schriftliche Addition: Fördervorgabe wird verletzt.** Bei ausgeschaltetem Übertrag entsteht **591 + 226 = 817**. Die Eineraddition benötigt keinen Übertrag, die Zehneraddition dagegen sehr wohl. Die Auswahl prüft nur die Einerstelle. Ein Kind, das gerade ohne Übertrag arbeiten soll, bekommt eine unpassende Aufgabe. Behebung: jede Stelle einschließlich eingehender Überträge prüfen. Quelle: [methods.ts](../../packages/generators/src/generators/methods.ts), `writtenMethodGenerator`, insbesondere die Prüfung `hasCarry`.

**Zahlenmauer: offene Aufgabe wird wie eine eindeutige Aufgabe geprüft.** Ein erzeugtes gemischtes Beispiel gibt ausschließlich die mittlere untere Zahl **1** vor. Der Generator speichert als Grundreihe **6, 1, 6**, daraus entstehen **7, 7, 14**. Unter den geprüften Grenzen existieren **153 gültige Grundreihen**. Beispielsweise ist auch **1, 1, 1 → 2, 2 → 4** korrekt. Das kann eine gute offene Forscheraufgabe sein; der digitale Einzelwertvergleich würde sie ablehnen. Behebung: entweder Eindeutigkeit der Vorgaben sichern oder die Beziehungen in der ausgefüllten Mauer prüfen. Quelle: [numberWall.ts](../../packages/generators/src/generators/numberWall.ts), `wallRoles`, sowie [targets.ts](../../packages/model/src/targets.ts), `isCorrect`.

**Division und Einmaleins-Reihen: missverständliche Steuerung.** Die Auswahl der 7er-Reihe erzeugt beispielsweise **28 : 4 = 7**, **70 : 10 = 7**, **35 : 5 = 7**. Festgelegt wird der Quotient, nicht der Divisor. Für „Teilen durch 7“ passt diese Einstellung nicht. Als Umkehrung von Aufgaben der 7er-Reihe lässt sich das fachlich begründen; die Oberfläche muss aber die beabsichtigte Bedeutung erklären oder beide Zielsetzungen getrennt anbieten. Dies ist ein didaktischer Steuerungsbefund, kein Nachweis falscher Rechnungen. Quelle: [operations.ts](../../packages/generators/src/generators/operations.ts), `drawTask`.

**Stärken:** Zahlenraum, Rechenarten, gesuchte Positionen, Übergänge, Ziffernmuster, Tausch-/Umkehr-/Nachbaraufgaben und Anschauungsformen bieten viele Möglichkeiten für passgenaues Üben. Gespeicherte Zahlen und deterministische Varianten sind wertvoll, weil Blatt und Lösungsblatt zusammenpassen sollen. Diese Möglichkeiten werden erst verlässlich, wenn sämtliche gesetzten Bedingungen auch für abgeleitete Aufgaben und alle relevanten Stellen gelten.

**Didaktische Grenze:** Viele Formate erzeugen vor allem kurze Aufgaben mit festen Antworten. Eigene Lösungswege, Begründen, Darstellungswechsel und gemeinsame Entdeckungen muss die Lehrkraft zusätzlich konstruieren. Ein sinnvoller Ausbau wäre etwa: „Verändere einen Grundstein um 1. Was passiert oben? Begründe.“ Als Maßstab dient hier das PIKAS-Verständnis von Aufgaben mit unterschiedlichen Anspruchsniveaus, mehreren Strategien und Raum für individuelles Denken; dies ist keine behauptete Lehrplanzertifizierung. [PIKAS: Gute Aufgaben](https://pikas.dzlm.de/unterricht/gute-aufgaben).

**4. Digitaler Einsatz: 31 Aufgabenarten im Vergleich**

Die Tabelle zeigt gezählte Lösungsziele und tatsächlich angelegte Eingabefelder im jeweiligen Standardfall. Gleiche Zahlen bedeuten nur, dass Felder vorhanden sind; sie belegen noch keine vollständig geeignete Bedienung, richtige Aufgabenstellung oder korrekte Bewertung.

| Aufgabenart               | Lösungsziele |                     Eingabefelder |
| ------------------------- | -----------: | --------------------------------: |
| Rechenpäckchen            |            5 |                                 5 |
| Zahlenmauer               |            3 |                                 3 |
| Zahlenhaus                |            3 |                                 3 |
| Rechendreieck             |            3 |                             **0** |
| Pfeilbild                 |            3 |                                 3 |
| Zahlenkette               |            3 |                                 3 |
| Rechentabelle             |            9 |                                 9 |
| Zehnerfeld                |            3 |                             **0** |
| Zwanzigerfeld             |            3 |                             **0** |
| Hunderterfeld             |            3 |                             **0** |
| Hundertertafel            |           80 |                                80 |
| Zahlenstrahl              |            2 |                             **0** |
| Uhr                       |            1 |                             **0** |
| Schriftliches Rechnen     |            5 |                             **0** |
| Halbschriftliches Rechnen |            3 |                             **0** |
| Zerlegungsaufgabe         |           16 |                             **0** |
| Vergleichsaufgabe         |            6 |                                 6 |
| Magisches Quadrat         |            4 |                                 4 |
| Operatorfeld              |            6 |                             **0** |
| Rechenrad                 |            6 |                             **0** |
| Mal-Tabelle mit Summen    |           15 |                                15 |
| Geobrett                  |            1 |                             **0** |
| Stellenwerttafel          |           12 |                                12 |
| Rechengeld                |           18 |                             **0** |
| Mehrsystemblöcke          |            3 |                             **0** |
| Richtig/Falsch            |            5 |                             **0** |
| Ankreuzen                 |            4 |                             **0** |
| Zuordnen                  |            5 |                             **0** |
| Kreuzworträtsel           |           12 |                             **0** |
| Silbenrätsel              |            3 |                             **0** |
| Anlauttabelle             |            0 | 0, als Nachschlagehilfe erwartbar |

**Ursache:** Der Player leitet Ziele aus sämtlichen Lösungszellen ab, findet die Eingabepositionen aber nur an Elementen mit passender `data-slot`-Kennung. Vielen spezialisierten Zeichnungen fehlen diese Anker. Betroffen sind **19 von 30 Aufgabenarten mit Lösungszielen**. Bei Richtig/Falsch und Ankreuzen sind die sichtbaren Kästchen zudem bloß Zeichnungen. Es fehlen echte Auswahlhandlungen. Quellen: [AnswerLayer.tsx](../../apps/web/src/components/player/AnswerLayer.tsx), `measureTargets`, [targets.ts](../../packages/model/src/targets.ts), `solutionTargets`, und die spezialisierten Renderer in [formats.tsx](../../packages/render/src/fields/formats.tsx) bzw. [math.tsx](../../packages/render/src/fields/math.tsx).

Ein tragfähiges digitales Blatt benötigt je Format passende Handlungen: Ankreuzen durch Antippen, Zeiger bewegen, Punkte legen, Linien verbinden, Buchstaben eingeben. Ein generisches Texteingabefeld wäre dafür nur ein erster technischer Schritt. Besonders für Klasse 1 darf die Bedienung keine zusätzliche Lese- und Schreibprüfung werden.

**5. Rückmeldung, Diagnostik und gemeinsam genutzte Geräte**

**Kinderwechsel ist kein Sitzungswechsel.** Im Versuch trägt Hase-7 die Antwort `999` ein. Nach Änderung des Kürzels zu Igel-2 steht weiterhin `999` im Eingabefeld und wird auch für Igel-2 abgegeben. Der Browserspeicher ist nach Blattcode organisiert; `setPseudonym` ersetzt nur den Namen. Benötigt wird ein eindeutiger Ablauf „Nächstes Kind“ mit leerem Zustand oder getrennten lokalen Profilen. Ein bloßes Umbenennen darf keine fremden Antworten zuordnen. [Browserbeleg](messungen.json); [playerStore.ts](../../apps/web/src/state/playerStore.ts).

**„Fertig“ wird zu früh gespeichert.** Bei einem Blatt mit zwei Seiten genügte die korrekte Antwort auf Seite 1, um eine Abgabe mit `completed: true` und Abschlusszeit zu speichern. Seite 2 war leer. Der Player berechnet Vollständigkeit nur aus den Zielen der aktuellen Seite, verwendet dieses Ergebnis aber als Abschluss des gesamten Blatts. Behebung: Seitenabschluss und Blattabschluss unterscheiden. [Browserbeleg](lernen-messungen.json); [PlayerView.tsx](../../apps/web/src/views/PlayerView.tsx), `onCheck`.

**Netzausfall erzeugt eine stille Lücke.** Auf der zweiten Seite war Weiterarbeiten bei abgeschaltetem Netz möglich. Die korrekte Antwort erhielt „Alles richtig!“. Nach Wiederverbindung stand serverseitig weiterhin ausschließlich die frühere Abgabe von Seite 1. Es gibt weder eine automatische Warteschlange noch einen zuverlässigen Übermittlungsstatus. Das ist besonders relevant, wenn eine Lehrkraft anhand der Rückmeldungen entscheiden möchte, welche Kinder Unterstützung brauchen. Benötigt werden „lokal gespeichert“, „wird übertragen“ und „bei der Lehrkraft angekommen“ sowie automatisches Nachsenden. [Browserbeleg](lernen-messungen.json); [PlayerView.tsx](../../apps/web/src/views/PlayerView.tsx), `send`.

**Versuchszahlen hinken hinterher.** Die erste falsche Browserabgabe enthält noch keine Fehlversuche; die nächste enthält den ersten. `check` aktualisiert den Store synchron, während `send` die Werte aus dem vorherigen Render verwendet. Dadurch sind die aufgezeichneten Versuche für eine pädagogische Auswertung nicht zuverlässig. [Browserbeleg](messungen.json).

**Rückmeldung bleibt nach Neustart stehen.** „Noch einmal“ leert die Antworten, lässt aber „Alles richtig!“ stehen. Der Browserversuch bestätigt den Widerspruch. Auch eine Belohnung kann vorübergehend noch sichtbar bleiben. Eine neue Runde braucht einen vollständig zurückgesetzten Rückmeldestand. [Browserbeleg](lernen-messungen.json).

**Lösungsvergleich braucht Lernzielprofile.** `Hund` und `hund` gelten immer als gleich. Für eine reine Inhaltsfrage kann das sinnvoll sein, für eine Aufgabe zur Nomen-Großschreibung ist es fachlich falsch. Numerisch wird `3.0` als 3 akzeptiert, `3,0` dagegen nicht. Bei einer Geld- oder Uhrzeitaufgabe reichen zusätzliche Leerzeichen- und Schreibweisenvarianten ebenfalls nicht automatisch aus. Benötigt werden konfigurierbare Kriterien für Zahl, Geldbetrag, Uhrzeit, Rechtschreibung, akzeptierte Alternativen und offene Antwort. Quellen: [targets.ts](../../packages/model/src/targets.ts), `isCorrect`; [Messwerte](messungen.json) und [Schreibversuch](lernen-messungen.json).

**Die Übersicht reicht noch nicht für Förderung.** Die Oberfläche zeigt Kürzel, „fertig/in Arbeit“ und Anzahl Antworten. Einzelne Schwierigkeiten, richtige/falsche Antworten je Aufgabe, Lernziele, verwendete Hilfen, Aktualität der Abgabe und Unterschiede zwischen Blattfassungen werden dort nicht aufgeschlüsselt. Ein kindbezogener Blick und eine einfache Aufgabenübersicht würden mehr Unterrichtsnutzen bringen als eine bloße Zahl abgegebener Antworten. Quelle: [ShareDialog.tsx](../../apps/web/src/components/ShareDialog.tsx), Rückmeldungen.

**Weitere Codebefunde:** „Nur noch gebrauchte Lösungen“ entfernt einen Wert bereits dann, wenn er irgendwo eingegeben wurde. Häufigkeiten mehrfach benötigter Lösungen und die Richtigkeit der Zuordnung werden dabei nicht berücksichtigt. Für Bildlösungen ist im gemeinsamen AnswerLayer zwar eine nicht schreibbare Eingabe vorgesehen, jedoch keine eigentliche Bildauswahl; die Lösungsleiste liefert keine Bildkärtchen. HTML-Drag-and-drop ohne gleichwertige Tippauswahl ist für Touchgeräte zusätzlich zu überprüfen. Diese Punkte wurden nicht auf realen Tablets verifiziert.

**6. Deutsch, Schriftspracherwerb und Sprachförderung**

**Sinnvolle Basis:** Lineaturen für verschiedene Klassenstufen, mehrere Schul- und Leseschriften, Silbenfarben und -bögen, persönliche Silbenkorrekturen, Wörterlisten, Lückentexte und eine Textbibliothek erlauben individuelle Anpassungen. Besonders wertvoll ist, dass die Lehrkraft Silbentrennungen im Dokument bzw. eigenen Wörterbuch korrigieren kann. Damit behält sie die fachliche Kontrolle. Quellen: [SyllableDialog.tsx](../../apps/web/src/components/SyllableDialog.tsx), [library.ts](../../packages/text/src/library.ts).

**Anlauttabelle ist gegenwärtig eine Buchstaben-Wort-Tabelle.** In der tatsächlichen Ansicht stehen A–Affe, B–Ball usw.; Bilder fehlen. Hinzu kommt ein sichtbarer Beschnitt: In der Standardhöhe verschwinden die unteren Einträge. Für noch nicht lesende Kinder ergibt sich ein Zirkelschluss: Sie müssten die Wörter lesen können, um deren Anlaut zu erschließen. Die Zuordnungen benötigen zudem fachliche Kuratierung; beispielsweise bildet „Chor“ für „Ch“ den Laut /k/ ab und erklärt die sonstigen ch-Laute nicht. Für eine echte Lauttabelle braucht es bekannte, eindeutig benennbare Bilder, passende Lautbeispiele, kleine und große Buchstaben, bei Bedarf Hörbeispiele und eine zur schulischen Einführung passende Auswahl. [Ansicht](digital-phonicsTable.png), [Generator](../../packages/generators/src/generators/formats.ts) und [Renderer](../../packages/render/src/fields/formats.tsx).

Die Bedeutung eindeutiger Bilder und gut ausgewählter Lautbeispiele wird auch in den fachlichen Hinweisen zum Schriftspracherwerb erläutert. Daraus folgt meine Bewertung, dass die aktuelle Wortliste für selbstständigen Einsatz am Schulanfang nicht genügt. [MSB NRW: Kriterien zur Verwendung und Bewertung einer Anlauttabelle](https://msb.xn--broschren-v9a.nrw/handreichungstaerkunglesekompetenz/wie-koennen-kinder-mit-schwierigkeiten-beim-erlernen-des-lesens-gezielt-unterstuetzt-werden).

**Silbenrätsel benötigt Offenheit.** Wenn Silben zu Wörtern zusammengesetzt werden sollen, können mehrere sinnvolle Wörter oder andere Reihenfolgen entstehen. Eine feste Lösung je Zeile ist dann nur mit eindeutigem Bild- oder Bedeutungsanker fair. Im geprüften Standardfall gibt es ohnehin noch keine digitalen Eingabefelder. Für Papier sollte die Aufgabe ausdrücklich erklären, ob alle Silben einmal verwendet werden und ob die Reihenfolge der Wörter frei ist.

**Vorlesen ist noch keine durchgängige Lesehilfe.** Vorhanden sind Vorlesefelder und Sprachausgabe für Lösungskärtchen. Der Player bietet jedoch keinen allgemeinen, direkt an jeder Aufgabenanweisung erreichbaren Vorleseknopf. Für DaZ, schwache Leserinnen und Leser und Erstklässler wäre genau diese Stelle wichtig. Kurze sprachliche Aufträge, Bildunterstützung und ein vorgemachtes Beispiel helfen stärker als allein die Möglichkeit, Schriftart oder Silbenfarben zu ändern.

**Textbibliothek als Startbestand betrachten.** Es gibt kurze Texte mit Klassenstufenzuordnung und Suchfiltern. Klassenstufe und Wortzahl allein belegen aber keine passende Leseschwierigkeit für ein konkretes Kind. Sichtwortschatz, eingeführte Grapheme, Satzbau, Vorwissen und sinnverstehende Anschlussfragen bleiben von der Lehrkraft zu prüfen. Eine gefilterte Bibliothek nach tatsächlich eingeführten Buchstaben und ein kleines Set fachlich redigierter Leseverständnisaufgaben wären nützlich.

**7. Differenzierung und Inklusion**

Die App hat echte Ansatzpunkte: Zahlenraum und Übergänge, Aufgabenzahl, Schrift und Zellmaße, Lineatur, Silbenhilfen, Wortlisten sowie Niveaukennzeichnungen. Hilfen und Erweiterungen lassen sich in eigenen Vorlagen wiederverwenden.

Die Niveauauswahl beim Drucken filtert jedoch bereits markierte Felder. Sie erzeugt keine pädagogisch abgestimmte leichte, mittlere und anspruchsvolle Fassung derselben Aufgabe. Die Lehrkraft muss diese Felder selbst entwerfen und richtig zuordnen; gemeinsame unmarkierte Felder bleiben erhalten. Durch Wegfiltern entstehen unter Umständen freie Flächen, weil die Felder feste Positionen besitzen. Im digitalen Player wird keine entsprechende Niveauauswahl an PageView übergeben. Quellen: [context.ts](../../packages/render/src/context.ts), `matchesLevel`, [PrintView.tsx](../../apps/web/src/views/PrintView.tsx) und [PlayerView.tsx](../../apps/web/src/views/PlayerView.tsx).

Pädagogisch sinnvoll wäre ein gemeinsamer Lerngegenstand mit veränderbaren Hilfen: dieselbe Zahlenmauer mit Materialbild, mit Teilvorgaben oder mit einer Begründungsfrage. Mehr bzw. größere Zahlen allein erfassen nicht alle Möglichkeiten der Differenzierung. Das entspricht dem PIKAS-Ansatz, Aufgaben durch unterschiedliche Teilaufgaben und Anforderungen zugänglich zu machen. [PIKAS: Gute Aufgaben im Selbststudium](https://pikas.dzlm.de/selbststudium/gute-aufgaben).

Für Inklusion sind zusätzlich zu Schriftwahl echte Bedienalternativen nötig. Ziffernweises Eintippen, Ziehen und kleine Antwortflächen können motorisch anspruchsvoll sein. Die gemessenen Felder werden teilweise auf 28 × 24 Bildpunkte begrenzt; das ist als Ausgangspunkt für einen Praxistest relevant, keine nachgewiesene Barrierefreiheitskonformität. Screenreader-Beschriftungen verwenden teils interne Zellnamen wie `r0.result`; die sichtbare Aufgabe sollte semantisch mit der Eingabe verknüpft werden. Die erzeugte Beispiel-PDF ist laut PDF-Metadaten nicht getaggt.

**8. Vorbereitung, Layout und Drucken unter Zeitdruck**

**Was hilft:** Die aktuelle Oberfläche bietet einen übersichtlichen Arbeitsbereich, Feldsuche, Werkzeugkacheln, getrennte Eigenschaften, Undo/Redo, Vorlagen, gespeicherte Fassungen, Druck und Teilen. Die Speicherung besitzt eine Warteschlange und einen sichtbaren Status; vor dem Druck wird explizit gespeichert. Das ist eine gute Grundlage für verlässliches Arbeiten. Quelle: [useAutosave.ts](../../apps/web/src/hooks/useAutosave.ts).

**Was Zeit kostet:** Die Einstiegsmöglichkeiten orientieren sich an Feldtypen. Eine Lehrkraft denkt eher in „Zehnerübergang üben“, „Leseverständnis zum Herbst“, „Wochenplan für meine Klasse“ oder „Förderblatt für zehn Minuten“. Millimeter, Seed und viele technische Parameter verlangen zusätzliche Entscheidungen. Eine geführte Schnellvorbereitung mit Lernziel, Zahlenraum/Wortmaterial, Umfang, Hilfe und Druckansicht würde den Werkzeugkasten im Alltag leichter zugänglich machen.

**Vorlagen müssen fertig benutzbar sein.** Die Mathevorlage beginnt bei y=0 im selben Inhaltsbereich wie die Name-/Datumzeile. Beide überlagern sich. Die letzte Rechenzeile wird am Feldrand abgeschnitten; derselbe Fehler ist im tatsächlichen PDF zu sehen. Der Auftrag „Rechne und male die Lösungen aus“ liefert weder Farblegende noch eine erkennbare Ausmalhandlung. Das Lineaturblatt fordert „Schreibe die Wörter ab“, bringt aber selbst keine abzuschreibenden Wörter mit. Solche Vorlagen sind brauchbare Gerüste, sollten dann auch als Gerüste beschrieben werden. [Editor](02-mathe-editor.png), [Druckansicht](04-druckansicht.png), [gerenderte PDF-Seite](06-pdf-seite-1.png); [starters.ts](../../packages/model/src/starters.ts).

**Beschnitt betrifft mehr als die Vorlage.** Die Anlauttabelle verliert untere Zeilen; das Richtig/Falsch-Feld schneidet die letzte Aussage an. Die feste Standardhöhe und das Ausblenden überlaufender Inhalte verursachen in diesen Beispielen stille Inhaltsverluste. Benötigt werden passende Standardgrößen und ein Vorabcheck auf sichtbaren Inhalt, Überschneidungen mit Kopf/Fuß und unzureichenden Schreibraum. [Anlauttabelle](digital-phonicsTable.png), [Richtig/Falsch](digital-trueFalse.png), [Standardgrößen](../../apps/web/src/state/factories.ts) und [Render-CSS](../../packages/render/src/styles.ts).

**Manuelle Bearbeitung ist enger als angekündigt.** Der Hinweis „Doppelklick … schreibt in die Kästchen“ erscheint allgemein. Das Layout für diesen Zelleneditor unterstützt im Code aber nur Rechenpäckchen, Zahlenmauer und Zahlenhaus; für alle anderen Arten wird eine leere Zeilenliste zurückgegeben. Eine Lehrkraft sollte bei jeder Aufgabenart klar erkennen, welche Inhalte sie bearbeiten kann und welche Lösungen danach neu berechnet werden. Quelle: [task.tsx](../../packages/render/src/fields/task.tsx), `taskLayout`, und [TaskEditor.tsx](../../apps/web/src/components/TaskEditor.tsx).

**Druck und Varianten:** Der Export mit zwei Varianten und je Arbeits-/Lösungsblatt lieferte erfolgreich eine vierseitige A4-PDF. Das ist eine wichtige, praktisch bestätigte Stärke. Der Druckdialog berücksichtigt „neu würfeln“ aber beim Vorschau-Link nicht: Die Vorschau erhält keinen entsprechenden Auftrags-Seed. Wer diese Option wählt, kann deshalb andere Aufgaben als die zuvor angesehenen drucken. Quelle: [PrintDialog.tsx](../../apps/web/src/components/PrintDialog.tsx), `preview`, und [print.ts](../../apps/server/src/routes/print.ts).

Für Kopien fehlen in der geprüften Druckauswahl ein eigener Schwarzweiß-/Kopiermodus und eine einfache Auswahl einzelner Seiten. Das sind Verbesserungswünsche, keine Aussage, dass eine Auswahl im externen PDF-Viewer unmöglich wäre. Farbabhängige Silben- und Stellenwerthilfen sollten auch am Schulkopierer erprobt werden. Varianten A/B/C müssen für eine schnelle Korrektur eindeutig ihrem Lösungsblatt zuzuordnen bleiben.

**9. Unterrichtseinsatz, Tafel und Zusammenarbeit**

Die Verbindung aus Papier, digitalem Blatt und Tafelbild kann Vorbereitungsarbeit sparen: Material lässt sich gemeinsam besprechen und anschließend individuell bearbeiten. Die Tafelansicht öffnete erfolgreich und bietet Aufdecken, Varianten und Vollbild. [Beispiel](05-tafelbild.png).

In der geprüften Ansicht bleibt ein hochformatiges A4-Blatt auf der breiten Tafel stehen. Dadurch bleibt seitlich viel Platz ungenutzt und ein einzelnes Aufgabenfeld ist aus der letzten Reihe möglicherweise schlecht zu erkennen. Das ist eine begründete Nutzungshypothese aus der Ansicht, kein realer Sichtabstandstest. Ein „Aufgabe groß zeigen“-Modus, Ausschnittzoom und eine einfache Schreib-/Markierfunktion wären näher an typischen Unterrichtshandlungen.

Die App bietet Schulbibliothek, eigene/schulweite Vorlagen und Dateiaustausch. Das ist für ein Kollegium wertvoll, sobald Materialien zuverlässig sind. Die vorhandene Suche nach Titel und Tags reicht für kleine Bestände. Für eine gewachsene Schulbibliothek wären Fach, Klassenstufe, Lernziel, Zahlenraum, Förderhilfen und Prüfstatus hilfreiche Filter. Aktuelle Versions- und Kollaborationsmechanismen wurden im Code gesichtet, aber nicht als gleichzeitige Unterrichtsvorbereitung mit mehreren realen Personen erprobt.

**Freigabe und spätere Änderungen:** Der Kurzcode lädt die aktuelle Dokumentfassung. Antworten werden lokal nach Code gespeichert, nicht nach Fassung. Die API versieht eine Abgabe mit der aktuellen Serverrevision; der Player sendet seine tatsächlich bearbeitete Revision nicht mit. Ändert die Lehrkraft das Blatt während der Bearbeitung, können angezeigte Aufgaben, gespeicherte Antworten und zugeordnete Revision auseinanderlaufen. Das ist ein Codebefund. Für Unterricht sollte ein ausgegebenes Blatt entweder eine feste Fassung besitzen oder einen sichtbaren, kontrollierten Wechsel verlangen. Quellen: [play.ts](../../apps/server/src/routes/play.ts), [PlayerView.tsx](../../apps/web/src/views/PlayerView.tsx) und [playerStore.ts](../../apps/web/src/state/playerStore.ts).

Der Offline-Ladepfad verwendet außerdem einen lokal vorhandenen Bogen bei beliebigen Ladefehlern, auch nach einem erfolglosen Serverzugriff. Zurückziehen eines Codes ist deshalb nicht gleichbedeutend mit Löschen bereits lokal geladener Inhalte. Diese Reichweite sollte für die Lehrkraft klar beschrieben werden. Hieraus wird keine rechtliche Bewertung des Betriebs abgeleitet.

**10. Konkrete Alltagsszenarien**

| Vorhaben einer Lehrkraft                                 | Gegenwärtige Einschätzung                                  | Was für einen sicheren Ablauf fehlt                                  |
| -------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------- |
| In der Pause ein Matheblatt aus Vorlage kopieren         | Nach Sichtkontrolle und Reparatur möglich                  | Fehlerfreie Kopfzeile, vollständige letzte Zeile, passende Anweisung |
| Gezieltes Rechnen ohne Übertrag für eine Fördergruppe    | Betroffene Generatorvorgabe unzuverlässig                  | Prüfung aller Stellen                                                |
| Stationenlernen mit Uhr, Geld und Silben am Tablet       | In den geprüften Standardfällen nicht selbstständig lösbar | Eingabeflächen und passende Bedienhandlungen                         |
| Zwei Kinder nacheinander am Klassentablet                | Ergebniszuordnung gefährdet                                | Klarer Kinderwechsel mit getrenntem Antwortstand                     |
| Wochenaufgabe mit zwei Seiten und Rückmeldung            | Fertigstatus irreführend                                   | Abschlussprüfung über das gesamte Blatt                              |
| Hausaufgabe bei unzuverlässigem WLAN                     | Lokal weiterbearbeitbar, Rückmeldung unsicher              | Nachsenden und sichtbarer Abgabestatus                               |
| Offene Zahlenmauern entdecken lassen                     | Auf Papier didaktisch nutzbar                              | Aufgabenauftrag offen formulieren, digitale Beziehungsprüfung        |
| Eigene, sorgfältig geprüfte Vorlagen im Kollegium teilen | Vielversprechend                                           | Auffindbarkeit, klare Fassungen und fachliche Materialpflege         |

**11. Empfohlene Reihenfolge und überprüfbare Abnahmekriterien**

1. **Fachliche und visuelle Fehler schließen.** Geldstücke ergeben exakt den Erwartungsbetrag; „ohne Übertrag“ gilt an jeder Stelle; eindeutige Aufgaben sind eindeutig, offene Aufgaben akzeptieren alle gültigen Ergebnisse. Sämtliche Startvorlagen sind ohne Überlagerung und ohne Beschnitt druckbar. Die zugehörigen Gegenbeispiele aus dieser Untersuchung müssen bestehen.
2. **Digital unterstützte Formate ehrlich und vollständig anbieten.** Für jede freigegebene Aufgabenart existiert eine passende, erreichbare Eingabe für jedes relevante Ziel. Unvollständige Formate sind beim digitalen Ausgeben erkennbar. Nicht bewertbare Hilfs-/Metadaten zählen nicht als Pflichtantworten. Danach Bedienung auf echten iPads und Android-Tablets prüfen.
3. **Kinderstand und Abgabe verlässlich machen.** Neues Kind beginnt ohne fremde Antworten; Seitenabschluss ist kein Blattabschluss; aktuelle Versuche und bearbeitete Fassung stimmen in der Abgabe; Offline-Abgaben erscheinen nach Wiederverbindung automatisch und erhalten einen sichtbaren Status.
4. **Rückmeldung lernzielbezogen gestalten.** Großschreibung ist bei Rechtschreibaufgaben einstellbar; Zahlen mit deutschem Dezimalkomma werden sinnvoll verarbeitet; Uhrzeit-/Geldvarianten und offene Lösungen haben geeignete Regeln; „Noch einmal“ entfernt alte Erfolgsmeldungen.
5. **Eine kleine Sammlung vollständig redigierter Unterrichtsvorlagen entwickeln.** Jeweils mit Lernziel, verständlichem Auftrag, Beispiel, angemessenem Schreibraum, Hilfen, Erweiterung und geprüftem Lösungsblatt. Gute Beispiele sind: Zehnerübergang bis 20, Stellenwert bis 1000, Uhrzeiten lesen, lautbezogene Wortarbeit und Leseverständnis mit Bildunterstützung.
6. **Vorbereitung verkürzen.** Fach/Lernziel → Ausgangsmaterial → Hilfen und Umfang → überprüfte Vorschau. Häufige Einstellungen als Favoriten und Schulstandard speichern. Experteneinstellungen weiterhin erreichbar lassen.
7. **Pädagogische Rückmeldeübersicht ergänzen.** Wer braucht bei welcher Aufgabe Hilfe? Welche Ergebnisse sind aktuell, vollständig und wirklich angekommen? Fehlerkategorien und Einzelantworten vor bloßen Mengenangaben priorisieren.
8. **Praxisvalidierung durchführen.** Mindestens eine Lehrkraft ohne Einführung ein Blatt erstellen und drucken lassen; Kinder aus Klasse 1/2 und 3/4 an passenden Aufgaben beobachten; eine Fördergruppe und DaZ-Perspektive einbeziehen; Ausdruck am Schulkopierer, reale Touchbedienung und tatsächlichen Tafelabstand prüfen. Die Beobachtungen sollen Aufgabenverständnis, Eingabefehler und Hilfebedarf erfassen, nicht nur technische Klickpfade.

**Einsatzempfehlung für den untersuchten Stand:** Für individuell gestaltete und gründlich kontrollierte Papiermaterialien ist die App bereits interessant. Die geprüften digitalen Grundformate können in begleiteten Versuchen verwendet werden. Als breit einsetzbare selbstständige Lernumgebung mit verlässlicher Ergebnissammlung würde ich sie als Grundschullehrkraft derzeit noch nicht freigeben. Der größte nächste Gewinn liegt in Verlässlichkeit und Unterrichtsführung bei den vorhandenen Funktionen.
