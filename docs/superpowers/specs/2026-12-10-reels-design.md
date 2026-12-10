# Instagram-Reels für abgen – Entwurf

## Warum

Werbung für abgen auf Instagram: Lehrkräfte sollen in wenigen Sekunden sehen, was abgen kann, und auf
**abgen.foerster.rocks** landen (Seite entsteht später).

## Ziele

- Fünf Reels im Hochformat 1080×1920, je 20–30 s, ohne Sprecher, mit Musik und großen Schlagzeilen.
- Jedes Reel zweimal: mit eingebauter Musik und ohne Musik.
- Am Ende Logo und „abgen.foerster.rocks“.

## Nicht-Ziele / Anti-Ziele

- Keine Videos, keine Musik im Repository (wie bei den Erklärvideos: `docs/videos/.gitignore`).
- Keine Aussagen wie „kostenlos“ oder „ohne Anmeldung“, solange der Nutzer sie nicht bestätigt.
- Keine geschützte Musik; keine echten Personendaten.

## Ansätze

- **A (gewählt): vorhandene Erklärvideo-Aufnahmen schneiden.** `ausgabe/<video>/aufnahme.mp4` und
  `szenen.json` liegen schon vor. Remotion schneidet Szenen heraus, beschleunigt sie und setzt einen
  Ausschnitt ins Hochformat. Keine neuen Aufnahmen, gleiche Daten, schnell.
- B: eigene Aufnahmen für jedes Reel – mehr Kontrolle, aber doppelte Arbeit für dieselben Szenen.
- C: Handy-Ansicht der App aufnehmen – abgen ist für den Desktop gebaut, die Ansicht wäre zu klein.

## Entscheidungen

- **Musik (Nutzer):** lizenzfreie Pixabay-Stücke von kulakovka in `docs/videos/reels/musik/`
  („Lofi Upbeat“, „Ambient Inspiration“). Die Pixabay-Lizenz erlaubt Werbung ohne Namensnennung.
- **Aufruf (Nutzer):** abgen.foerster.rocks.
- **Bildaufbau (meine Wahl):** oben Schlagzeile, Mitte App-Ausschnitt 1080×1350 (4:5), unten Fortschritt;
  abgen-Farben und -Logo wie in den Erklärvideos.
- **Takt (meine Wahl):** Tempo der Musik wird gemessen, Schnitte und Schlagzeilen fallen auf Schläge.
- **Inhalte:**
  1. „Arbeitsblatt in 60 Sekunden“ – Video 01, Zeitraffer vom leeren Blatt bis zum Ausdruck.
  2. „Nie wieder Aufgaben ausdenken“ – Video 04, Würfeln.
  3. „Lesen leicht gemacht“ – Video 02 Silben, Video 03 Klassen-Lineaturen.
  4. „Ein Blatt, drei Niveaus“ – Video 11 Lerngruppen, Video 12 Lösungsblatt.
  5. „Vom Blatt an die Tafel“ – Video 14 Tafelbild.

## Dem Bauenden überlassen

Genaue Szenen-Ausschnitte, Tempo je Szene, Wortlaut der Unterzeilen, welches Stück zu welchem Reel.
