import { useEffect, useRef } from 'react';
import { COMMAND_GROUP_LABEL, COMMANDS, type CommandGroup } from '../commands/commands.js';
import { formatShortcut } from '../commands/shortcuts.js';

export interface HelpDialogProps {
  open: boolean;
  onClose(): void;
}

const EXTRA_SHORTCUTS: { keys: string; description: string }[] = [
  { keys: '↑ ↓ ← →', description: 'Auswahl um 1 mm verschieben' },
  { keys: 'Umschalt + ↑ ↓ ← →', description: 'Auswahl um 5 mm verschieben' },
  { keys: 'Tab', description: 'Zwischen überlappenden Feldern unter dem Zeiger wechseln' },
  { keys: 'Strg + Mausrad', description: 'Zoomen (Tablet: zwei Finger)' },
  { keys: 'Umschalt beim Ziehen', description: 'Bewegung auf eine Achse beschränken' },
  { keys: 'Alt beim Ziehen', description: 'Einrasten vorübergehend aus (Tablet: zweiter Finger)' },
  {
    keys: 'Gewähltes Textfeld antippen',
    description: 'Darin schreiben (wie Doppelklick oder Eingabetaste)',
  },
  { keys: 'Strg + V mit Text', description: 'Text aus einer anderen App als neues Textfeld' },
  {
    keys: 'Umschalt beim Skalieren',
    description: 'Seitenverhältnis halten (Bilder an den Ecken: frei skalieren)',
  },
  { keys: 'Strg beim Skalieren', description: 'Symmetrisch um die Mitte skalieren' },
];

/** Tastenkürzel-Übersicht (Phase 1.4, Akzeptanz: Hilfe-Dialog). */
export function HelpDialog({ open, onClose }: HelpDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const groups = [...new Set(COMMANDS.map((command) => command.group))] as CommandGroup[];

  return (
    <dialog className="help-dialog" ref={dialog} onClose={onClose} aria-label="Tastenkürzel">
      <header>
        <h2>Tastenkürzel</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>
      {/* Inhalt erst beim Öffnen aufbauen: Der Dialog liegt dauerhaft im Editor. */}
      {open ? (
        <div className="help-body">
          <section>
            <h3>Wo finde ich was?</h3>
            <dl>
              <div>
                <dt>Federmäppchen unten</dt>
                <dd>
                  Schreiben, Üben, Gestalten, Bilder: Felder einfügen (antippen oder aufs Blatt
                  ziehen). Unter Üben stehen alle Übungen mit Vorschau, nach Themen sortiert
                  (Rechnen, Rechenmuster, Zahlen &amp; Mengen, Größen &amp; Geometrie, Sprache &amp;
                  Rätsel, Lösen &amp; Prüfen, Fertiges). Textaufgaben kommen aus Vorlagen; mit „Text
                  bearbeiten“ schreibst du eigene – Zahlen als {'{a}'} bis {'{f}'}, die Rechnung z.
                  B. {'{a} - {b}'}, im Antwortsatz {'{=}'} für das Ergebnis. Seiten: Miniaturen,
                  Ebenen und unter „Blatt“ Format, Ränder, Kopfzeile „Name / Datum“, Seitenrahmen
                  und Stil der Übungen.
                </dd>
              </div>
              <div>
                <dt>Wortlisten</dt>
                <dd>
                  Üben → Fertiges → Wortlisten: Grundwortschatz der Länder oder eigene Listen,
                  filtern (z. B. „Enthält alle von: ie“ oder „Nur aus diesen Buchstaben: m a l e
                  n“), Wörter ankreuzen. „Bilder holen“ sucht je Wort ein Bild bei BildWort oder
                  ARASAAC; „Übung erstellen“ macht aus der Auswahl Wortsuche, Schüttelwörter,
                  Kreuzworträtsel, Silbenrätsel, Lückenwörter, ABC-Ordnen oder Bildübungen.
                </dd>
              </div>
              <div>
                <dt>Texte</dt>
                <dd>
                  Üben → Fertiges → Texte: 180 Lese- und Übungstexte für Klasse 1–4, filterbar nach
                  Thema, Klasse, Länge, Textsorte und Grammatik-Schwerpunkt (z. B. Präteritum oder
                  wörtliche Rede). Die meisten gibt es kurz, mittel und lang. „Als Lesetext“ setzt
                  den Text aufs Blatt, „Als Abschreibtext“ dazu Schreiblinien in der Lineatur der
                  Klasse.
                </dd>
              </div>
              <div>
                <dt>Als Datei sichern</dt>
                <dd>
                  ☰ Menü → „Als Datei herunterladen (.ablatt)“ oder Teilen → Datei: Die Datei
                  enthält das ganze Blatt mit allen Seiten und Bildern. In der Übersicht öffnet
                  „Arbeitsblatt einlesen“ sie wieder – auch an einer anderen Schule.
                </dd>
              </div>
              <div>
                <dt>Karte am Feld</dt>
                <dd>
                  Erscheint neben dem gewählten Feld: das Wichtigste und „Alle Einstellungen …“ mit
                  den Reitern Text, Effekte und Lage (andere Felder: Feld und Lage).
                </dd>
              </div>
              <div>
                <dt>Kopfzeile</dt>
                <dd>Prüfen (Rechtschreibung im ganzen Blatt), Teilen, Drucken und ☰ Menü.</dd>
              </div>
              <div>
                <dt>Ecken unten</dt>
                <dd>Links Einrasten, Raster, Layoutlinien; rechts Seiten blättern und Zoom.</dd>
              </div>
              <div>
                <dt>Lerngruppen ★ / ★★ / ★★★</dt>
                <dd>
                  Unter „Lage → Erscheint für“ legst du fest, auf welchen Blättern ein Feld steht.
                  Beim Drucken bekommt jede Lerngruppe ein eigenes Blatt.
                </dd>
              </div>
            </dl>
          </section>
          {groups.map((group) => {
            const commands = COMMANDS.filter(
              (command) => command.group === group && command.shortcut,
            );
            if (commands.length === 0) return null;
            return (
              <section key={group}>
                <h3>{COMMAND_GROUP_LABEL[group]}</h3>
                <dl>
                  {commands.map((command) => (
                    <div key={command.id}>
                      <dt>{command.label}</dt>
                      <dd>
                        <kbd>{formatShortcut(command.shortcut!)}</kbd>
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            );
          })}
          <section>
            <h3>Maus, Stift und Touch</h3>
            <dl>
              {EXTRA_SHORTCUTS.map((entry) => (
                <div key={entry.keys}>
                  <dt>{entry.description}</dt>
                  <dd>
                    <kbd>{entry.keys}</kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      ) : null}
    </dialog>
  );
}
