# Piktogramme für die Grundschule – Entwurf

Stand: 2026-12-02 · Zweig `piktogramme`

## Absicht

Das Feld „Piktogramm“ (Gestalten) zeigt, was bei einem Arbeitsauftrag zu tun ist. Es kennt
heute 12 selbst gezeichnete Symbole. Für die Grundschule fehlen vor allem Arbeitsformen
(Einzelarbeit, Sitzkreis …), Tätigkeiten (ankreuzen, unterstreichen …) und Material
(Lineal, Rechenrahmen …). Die Lehrkraft hatte keine gute Bildquelle; gewählt ist
**Tabler Icons** (MIT, Version 3.55.0).

## Ziele

- 39 Symbole in vier Gruppen (Liste unten), alle in einem Stil.
- Die 12 vorhandenen Symbole werden ebenfalls durch die Tabler-Fassung ersetzt
  (Entscheidung der Lehrkraft: „A“). Gespeicherte Blätter behalten ihren Schlüssel und
  zeigen beim nächsten Öffnen die neue Zeichnung.
- Auswahl im Eigenschaftenfeld als Bildraster mit Beschriftung, nach Gruppen geordnet.
- Wahlweise farbiger Hintergrund mit abgerundeten Ecken (Wunsch der Lehrkraft,
  2026-12-02). Ohne Hintergrund sieht das Piktogramm aus wie bisher.

### Farbiger Hintergrund

```
 ohne Hintergrund        mit Hintergrund (Blau, Symbol Weiß)
      ✂                      ╭────────╮
                             │   ✂    │
                             ╰────────╯
  Ausschneiden              Ausschneiden
```

- Neues optionales Feld `background?: Color` im Modell; fehlt es, gibt es keinen
  Hintergrund (alte Blätter unverändert).
- Die Kachel liegt nur hinter dem Symbol, die Beschriftung steht darunter
  (wie App-Symbole). Kachel quadratisch, so groß wie der Symbolbereich; das Symbol hat
  rundum etwa 15 % Abstand; Eckenradius etwa 22 % der Kachelseite.
- Die Kachel ist eine Fläche ohne Rand: Sie druckt mit (`print-color-adjust: exact`) und
  wird im handgezeichneten Stil nicht krumm.
- Eigenschaftenfeld: zwei Farbwahlen mit der vorhandenen `ColorField`-Palette –
  „Symbolfarbe“ (bisher ohne Bedienung, Standard Textfarbe) und „Hintergrund“ (Standard
  „ohne“). Keine automatische Kontrastwahl; die Palette enthält Weiß für dunkle und
  Hellgelb/Hellblau für helle Kacheln.

## Nicht-Ziele

- Keine Suche nach beliebigen Tabler-Symbolen, keine Bildsuche (dafür gibt es das Bildfeld
  mit ARASAAC/BildWort).
- Keine mehrfarbigen Symbole (eine Symbolfarbe, wahlweise eine Kachelfarbe), keine Lehrkraft-eigenen Symbole.

## Anti-Ziele

- Nichts wird zur Laufzeit aus dem Netz geladen (Druck, PDF-Dienst, Unterricht offline).
- Kein Lizenzhinweis auf dem Arbeitsblatt.
- Alte Blätter dürfen nicht kaputtgehen: Jeder bisherige Schlüssel bleibt gültig.

## Ansätze

- **A – alle auf Tabler (gewählt).** Einheitlicher Stil; alte Blätter sehen leicht anders aus.
- **B – die 12 behalten, nur Neues von Tabler.** Alte Blätter unverändert, aber zwei Stile
  nebeneinander. Verworfen.
- Als Quelle verworfen: ARASAAC (farbig, CC BY-NC-SA mit Hinweis auf dem Blatt), METACOM
  (kostenpflichtig), Lucide (zu wenige Schulsymbole), OpenMoji (farbig, CC BY-SA).

## Symbolliste

Schlüssel (Modell) · Beschriftung · Quelle. „bisher“ = vorhandener Schlüssel.

**Arbeitsformen**

| Schlüssel          | Beschriftung   | Quelle                |
| ------------------ | -------------- | --------------------- |
| `single`           | Einzelarbeit   | Tabler `user`         |
| `partner` (bisher) | Partnerarbeit  | Tabler `users`        |
| `group` (bisher)   | Gruppenarbeit  | Tabler `users-group`  |
| `circleTime`       | Sitzkreis      | selbst gezeichnet     |
| `present`          | Vortragen      | Tabler `presentation` |
| `quiet`            | Leise arbeiten | Tabler `volume-off`   |

**Tätigkeiten**

| Schlüssel           | Beschriftung   | Quelle                         |
| ------------------- | -------------- | ------------------------------ |
| `read` (bisher)     | Lesen          | Tabler `book`                  |
| `write` (bisher)    | Schreiben      | Tabler `pencil`                |
| `paint` (bisher)    | Anmalen        | Tabler `brush`                 |
| `cut` (bisher)      | Ausschneiden   | Tabler `scissors`              |
| `glue` (bisher)     | Aufkleben      | selbst gezeichnet (Klebestift) |
| `listen` (bisher)   | Zuhören        | Tabler `ear`                   |
| `speak` (bisher)    | Sprechen       | Tabler `message-circle`        |
| `think` (bisher)    | Nachdenken     | Tabler `bubble`                |
| `check` (bisher)    | Kontrollieren  | Tabler `circle-check`          |
| `tick`              | Ankreuzen      | Tabler `square-check`          |
| `underline`         | Unterstreichen | Tabler `underline`             |
| `encircle`          | Einkreisen     | selbst gezeichnet              |
| `connect`           | Verbinden      | Tabler `line`                  |
| `calculate`         | Rechnen        | Tabler `math-symbols`          |
| `lay`               | Legen          | Tabler `puzzle`                |
| `point`             | Zeigen         | Tabler `hand-finger`           |
| `lookup`            | Nachschlagen   | Tabler `search`                |
| `computer` (bisher) | Am Gerät       | Tabler `device-laptop`         |

**Material**

| Schlüssel    | Beschriftung | Quelle                 |
| ------------ | ------------ | ---------------------- |
| `ruler`      | Lineal       | Tabler `ruler-2`       |
| `eraser`     | Radiergummi  | Tabler `eraser`        |
| `pencils`    | Buntstifte   | selbst gezeichnet      |
| `notebook`   | Heft         | Tabler `notebook`      |
| `book`       | Buch         | Tabler `book-2`        |
| `dictionary` | Wörterbuch   | Tabler `abc`           |
| `abacus`     | Rechenrahmen | Tabler `abacus`        |
| `dice`       | Würfel       | Tabler `dice-5`        |
| `counters`   | Plättchen    | Tabler `circles`       |
| `tablet`     | Tablet       | Tabler `device-tablet` |
| `headphones` | Kopfhörer    | Tabler `headphones`    |

**Organisation**

| Schlüssel  | Beschriftung  | Quelle             |
| ---------- | ------------- | ------------------ |
| `time`     | Zeit          | Tabler `hourglass` |
| `tip`      | Tipp          | Tabler `bulb`      |
| `extra`    | Zusatzaufgabe | Tabler `star`      |
| `homework` | Hausaufgabe   | Tabler `home`      |

Vier Symbole zeichne ich selbst im Tabler-Raster (24 × 24, nur Linien, runde Enden):
Sitzkreis, Aufkleben, Einkreisen, Buntstifte. Die Skizzen der Vorschauseite sind der
Ausgangspunkt und dürfen noch verfeinert werden.

## Wie es gebaut wird

- **Modell** (`packages/model/src/items.ts`): `pictogramItemSchema.symbol` bekommt alle 39
  Schlüssel; die bisherigen 12 bleiben unverändert. Abwärtskompatibel wie E57.
- **Übernahme aus Tabler:** `@tabler/icons@3.55.0` als exakt festgelegte Entwicklungs-
  abhängigkeit im Wurzelpaket. Ein Skript `scripts/pictograms.mjs` liest die Liste
  (Schlüssel → Tabler-Name), entfernt den unsichtbaren Hintergrundpfad `M0 0h24v24H0z`,
  fügt die übrigen Pfade zu einem `d` zusammen und schreibt
  `packages/render/src/fields/pictograms.generated.ts` (eingecheckt, Kopfzeile mit Quelle,
  Version und Lizenz). Die selbst gezeichneten Symbole stehen in einer eigenen,
  handgepflegten Datei. Alle Tabler-Outline-Symbole bestehen nur aus `<path>`; das Skript
  bricht ab, wenn ein anderes Element vorkommt.
- **Darstellung** (`formats.tsx`): `PICTOGRAM_PATHS` kommt aus diesen beiden Dateien;
  `viewBox 0 0 24 24`, Strichstärke 1,6 wie bisher.
- **Auswahl** (`apps/web/src/components/properties/media.tsx`): Raster mit vier
  Überschriften (Arbeitsformen, Tätigkeiten, Material, Organisation). Jede Schaltfläche
  zeigt das Symbol und die Beschriftung, das gewählte ist hervorgehoben (`aria-pressed`).
  Bedienbar mit Tastatur und Finger (Tablet). Das bestehende „Beschriftung mitziehen“
  bleibt.
- **Lizenz:** MIT-Lizenztext von Tabler unter `docs/lizenzen/tabler-icons.txt`, Hinweis im
  README-Abschnitt „Lizenzen“.

## Meine Festlegungen (bitte prüfen)

1. Strichstärke bleibt 1,6 statt Tablers 2. Das hält das Druckbild wie bisher;
   Kosten falls falsch: Symbole wirken etwas zarter als im Original.
2. Piktogramme bleiben im handgezeichneten Stil **exakt** (`data-ab-exact`). Sie sind
   klein und detailreich und sehen mit runden Enden schon freundlich aus; krumm würden
   Würfel oder Rechenrahmen unleserlich. Kosten: Sie wackeln nicht mit.
3. Die Beschriftung bisheriger Symbole bleibt gleich („Am Gerät“ usw.).
4. Neue Felder starten weiter mit „Ausschneiden“.
5. Hintergrund nur hinter dem Symbol, nicht hinter der Beschriftung; Kosten falls falsch:
   eine Zeile CSS. Dazu kommt die bisher fehlende Wahl der Symbolfarbe, weil auf dunklen
   Kacheln ein weißes Symbol nötig ist.
6. Bei Nachdenken, Verbinden, Legen, Nachschlagen, Leise arbeiten, Lineal, Wörterbuch,
   Anmalen und Hausaufgabe stehen in der Vorschau Alternativen; gewählt ist jeweils das
   große Symbol.

## Prüfung

- Modell: alle 39 Schlüssel gültig, ein altes Blatt mit jedem bisherigen Schlüssel lädt.
- Darstellung: jedes Symbol hat einen nicht leeren Pfad; Skript bleibt deterministisch
  (zweiter Lauf ändert die erzeugte Datei nicht).
- Auswahl: Gruppen und Beschriftungen sichtbar, Klick wählt, Beschriftung zieht mit.
- Hintergrund: ohne Angabe keine Kachel; mit Farbe Kachel mit runden Ecken in der
  Druckansicht und im PDF; im handgezeichneten Stil unverändert glatt.
- Browser: Symbol „Lineal“ im Raster wählen, in Druckansicht sichtbar.
- Sichtprobe aller 39 Symbole im Druck (Bildschirmfotos) vor dem Zusammenführen.

## Offen für den Umsetzenden

Feinschliff der vier eigenen Zeichnungen; genaue Rastergröße im Eigenschaftenfeld.
