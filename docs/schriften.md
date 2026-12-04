# Schriften

Es werden ausschließlich frei lizenzierte Schriften aus der Allowlist (Arbeitsauftrag,
Anhang B) eingebunden. Jede Schrift liegt mit ihrer Lizenzdatei in
`assets/fonts/<id>/`, als WOFF2 für den Editor und als TTF/OTF für die PDF-Einbettung.

## Stand

| ID                   | Schrift                       | Lizenz               | Status      |
| -------------------- | ----------------------------- | -------------------- | ----------- |
| `playwrite-de-va`    | Playwrite DE VA (+ Guides)    | OFL 1.1              | eingebunden |
| `playwrite-de-la`    | Playwrite DE LA               | OFL 1.1              | eingebunden |
| `playwrite-de-sas`   | Playwrite DE SAS              | OFL 1.1              | eingebunden |
| `playwrite-de-grund` | Playwrite DE Grund            | OFL 1.1              | eingebunden |
| `playwrite-at`       | Playwrite AT (+ Kursiv)       | OFL 1.1              | eingebunden |
| `andika`             | Andika                        | OFL 1.1              | eingebunden |
| `avela-buch`         | Avela Buch (Christian Urff)   | OFL 1.1              | eingebunden |
| `atkinson`           | Atkinson Hyperlegible         | OFL 1.1              | eingebunden |
| `abeezee`            | ABeeZee                       | OFL 1.1              | eingebunden |
| `opendyslexic`       | OpenDyslexic                  | OFL 1.1              | eingebunden |
| `grundschrift`       | Grundschrift (Christian Urff) | CC BY 3.0            | eingebunden |
| `gruschudru-basic`   | Gruschudru Basic              | OFL 1.1 laut Urheber | **offen**   |
| `fibel-nord`         | Fibel Nord (Peter Wiegel)     | OFL 1.1              | eingebunden |

## Ergänzte Originalquellen (26.10.2026)

- **Grundschrift:** Die [Urheberseite](https://urff.app/grundschrift/) verweist auf
  [Christian Urffs Repository](https://github.com/christianurff/grundschrift).
  Regular liegt unverändert als OTF und zusätzlich als lokal erzeugtes WOFF2 vor.
  `LICENSE.txt` enthält die mitgelieferte CC-BY-3.0-Erklärung. Die verpflichtende
  Namensnennung erfolgt im PDF-Impressum. `pnpm fonts:fetch grundschrift` lädt
  die auf einen Commit festgelegte Version erneut.
- **Fibel Nord:** Die [Urheberseite](https://www.peter-wiegel.de/Fibel.html)
  verlinkt `Fonts/FibelNordTT.zip`. Die darin enthaltene reguläre TTF und die
  mitgelieferte OFL 1.1 sind unverändert eingebunden; WOFF2 wird lokal erzeugt.
  Die genaue Dateizuordnung und die SHA-256-Prüfsumme des Originalarchivs stehen
  in `assets/fonts/fibel-nord/SOURCE.txt`.

## Avela Buch (04.12.2026)

- **Quelle:** [Urheberseite](https://urff.app/avela/), Dateien aus dem Release v1.0.0 von
  [christianurff/avela](https://github.com/christianurff/avela) (in `font-sources.mjs` auf
  den Commit des Releases festgelegt). Regular, Bold, Italic und Bold Italic liegen
  unverändert als TTF und WOFF2 vor; die Prüfsummen stimmen mit dem `MANIFEST.json` des
  Releases überein. `OFL.txt` ist `licenses/OFL-1.1-Avela-Buch.txt` aus dem Release.
- **Lizenz:** Avela Buch ist eine bearbeitete Fassung von Andika und steht deshalb unter der
  OFL 1.1 – keine Namensnennung auf den Blättern. Die übrigen Avela-Familien (Text, Rechnen,
  Spur, Start) stehen unter CC BY 3.0 und sind nicht eingebunden.

## Offene Punkte (Anhang D)

- **Gruschudru Basic:** Schriftdatei und `OFL.txt` mit dem Copyright beider Urheber
  (Florian Emrich, Annie Olsen) stellt der Auftraggeber bereit.
- **Schweizer Schulschrift:** vom Auftraggeber zurückgestellt (24.10.2026, siehe
  `docs/entscheidungen.md`, V3). `locale: "de-CH"` bleibt nutzbar, nur ohne eigene Schrift.

Solange eine Schrift fehlt, steht sie in `packages/model/src/fonts.ts` mit
`status: "pending"` und einem Grund. Sie erscheint nicht in der Schriftauswahl; die
Ansicht „Schriften“ führt sie unter „Noch nicht eingebunden“.

## Arbeitsabläufe

```sh
pnpm fonts:fetch               # alle Schriften mit automatischer Quelle laden
pnpm fonts:fetch andika        # nur eine Schrift aktualisieren
pnpm fonts:check               # Allowlist, Dateien und Lizenzen prüfen
```

`pnpm fonts:check` läuft als erster Schritt von `pnpm build` und bricht ab, wenn

- eine Lizenzdatei neben einer Schriftdatei fehlt,
- einer eingebundenen Schrift eine WOFF2- oder TTF/OTF-Datei fehlt,
- ein Verzeichnis unter `assets/fonts/` nicht zur Allowlist gehört.

## Eine Schrift hinzufügen

1. Eintrag in `FONTS` (`packages/model/src/fonts.ts`) anlegen – Name, Zweck, CSS-Familie,
   Dateien, Lizenz.
2. Quelle in `scripts/font-sources.mjs` ergänzen (oder Dateien manuell ablegen).
3. `pnpm fonts:fetch <id> && pnpm fonts:check`
4. Status auf `available` setzen, sobald Dateien und Lizenz vorliegen.

Spiegel-, Radierer- und Geheimschrift sind keine Schriften, sondern Text-Effekte (Anhang A.5).
