import { useEffect, useRef } from 'react';
import { backend } from '../backend/index.js';
import { availableCommands, COMMAND_GROUP_LABEL, type CommandGroup } from '../commands/commands.js';
import { formatShortcut } from '../commands/shortcuts.js';
import { GuideDownload } from '../ki/GuideDownload.js';

export interface HelpDialogProps {
  open: boolean;
  onClose(): void;
}

const EXTRA_SHORTCUTS: { keys: string; description: string }[] = [
  { keys: '↑ ↓ ← →', description: 'Auswahl um 1 mm verschieben' },
  { keys: 'Umschalt + ↑ ↓ ← →', description: 'Auswahl um 5 mm verschieben' },
  { keys: 'Tab', description: 'Zwischen überlappenden Feldern unter dem Zeiger wechseln' },
  { keys: 'Strg + Mausrad', description: 'Zoomen (Tablet: zwei Finger, die auch verschieben)' },
  {
    keys: 'Tablet: mit einem Finger wischen',
    description: 'Blatt scrollen – auch über Feldern, die nicht ausgewählt sind',
  },
  {
    keys: 'Tablet: Feld antippen',
    description: 'Auswählen; ein ausgewähltes Feld lässt sich dann mit dem Finger verschieben',
  },
  { keys: 'Tablet: Finger halten, dann ziehen', description: 'Auswahlrechteck aufziehen' },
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

/** Hilfe: Erklärungen (Begriff über Text) und darunter die Tastenkürzel in Spalten. */
export function HelpDialog({ open, onClose }: HelpDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const commandsHere = availableCommands(backend.capabilities);
  const groups = [...new Set(commandsHere.map((command) => command.group))] as CommandGroup[];

  return (
    <dialog className="help-dialog" ref={dialog} onClose={onClose} aria-label="Hilfe">
      <header>
        <h2>Hilfe</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>
      {/* Inhalt erst beim Öffnen aufbauen: Der Dialog liegt dauerhaft im Editor. */}
      {open ? (
        <div className="help-body">
          {backend.capabilities.localBackup ? <AboutHtmlEdition /> : null}
          <section className="help-info">
            <h3>Wo finde ich was?</h3>
            <dl className="help-terms">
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
                <dt>Ordner</dt>
                <dd>
                  In der Übersicht legt „Neuer Ordner“ einen Ordner an (bis zu drei Ebenen). Blätter
                  kommen über „Verschieben …“ oder durch Ziehen auf einen Ordner hinein; neue
                  Blätter landen im offenen Ordner. Die Ordner der Schulbibliothek pflegt die
                  Betreuung – beim Freigeben wählst du, wohin dein Blatt kommt.
                </dd>
              </div>
              <div>
                <dt>Anleitung für KI-Assistenten</dt>
                <dd>
                  Gib sie einer KI zusammen mit deinem Auftrag (z. B. „Leseblatt zum Igel, Klasse 2,
                  mit Silben“). Die KI baut dann eine .ablatt, die du über „Arbeitsblatt einlesen“
                  öffnest. Die Anleitung erklärt alle Funktionen, damit die KI Silben, Lücken und
                  Übungen von abgen nutzt statt sie nachzubauen.
                  <span className="help-action">
                    <GuideDownload />
                  </span>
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
          <h3 className="help-keys-title">Tastenkürzel</h3>
          <div className="help-keys-grid">
            {groups.map((group) => {
              const commands = commandsHere.filter(
                (command) => command.group === group && command.shortcut,
              );
              if (commands.length === 0) return null;
              return (
                <section key={group} className="help-keys">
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
            <section className="help-keys">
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
        </div>
      ) : null}
    </dialog>
  );
}

/** HTML-Fassung: wo die Daten liegen, wie gedruckt wird, Lizenzen und Quellen. */
function AboutHtmlEdition() {
  return (
    <section className="help-info" aria-label="Über diese Fassung">
      <h3>Über diese Fassung</h3>
      <dl className="help-terms">
        <div>
          <dt>Ohne Server</dt>
          <dd>
            abgen läuft hier ganz im Browser, ohne Anmeldung. Deine Blätter, Vorlagen und Bilder
            liegen nur in diesem Browser auf diesem Gerät. Sichere sie regelmäßig in der Übersicht
            über „Alle Blätter sichern“ – und lies die Datei auf einem anderen Gerät mit „Sicherung
            einlesen“ ein. Teilen per Link, gemeinsames Bearbeiten, die Schulbibliothek und
            gespeicherte Fassungen gibt es nur mit einem abgen-Server.
          </dd>
        </div>
        <div>
          <dt>Drucken</dt>
          <dd>
            Gedruckt wird über den Druckdialog des Browsers. Damit das Blatt maßstabsgetreu wird:
            Ränder „Keine“, Skalierung „100 %“, Hintergrundgrafiken an. Ein PDF bekommst du über
            „Als PDF speichern“.
          </dd>
        </div>
        <div>
          <dt>Bildersuche</dt>
          <dd>
            Die Suche fragt ARASAAC (Piktogramme von Sergio Palao, CC BY-NC-SA 4.0), BildWort
            (symbole.urff.app, CC BY 4.0) und die Schulgalerie (bilder.gsndk.de, CC0) direkt aus
            deinem Browser.
          </dd>
        </div>
        <div>
          <dt>Lizenzen</dt>
          <dd>
            Schriften unter der SIL Open Font License, die Grundschrift von Christian Urff unter CC
            BY 3.0 – Lizenzdateien unter „Schriften“. Wortlisten: amtliche Grundwortschätze der
            Länder, Quelle je Liste in der Werkstatt. Texte: eigens für abgen geschrieben.
            Quelltext:{' '}
            <a href="https://github.com/Bingenberger/abgen" target="_blank" rel="noreferrer">
              github.com/Bingenberger/abgen
            </a>
          </dd>
        </div>
      </dl>
    </section>
  );
}
