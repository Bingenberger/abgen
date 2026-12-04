import { availableFonts, FONTS, FONT_IDS, type FontId } from '@abgen/model';
import { backend } from '../backend/index.js';
import { cssFontStack } from '../fonts/fontFaces.js';

const PURPOSE_LABEL: Record<string, string> = {
  ausgangsschrift: 'Ausgangsschriften',
  druckschrift: 'Druckschriften',
  leselernschrift: 'Leselernschriften',
  barrierefrei: 'Gut lesbare Schriften',
};

const SAMPLE = 'Die Mäuse üben Schönschrift: 1, 2, 3 – ÄÖÜ ß?!';

function FontRow({ id }: { id: FontId }) {
  const entry = FONTS[id];
  return (
    <li className="font-row">
      <div className="font-meta">
        <strong>{entry.name}</strong>
        <code>{id}</code>
        <span>
          {entry.license.spdx}
          {entry.license.author ? ` · ${entry.license.author}` : ''}
        </span>
        <a href={backend.fontUrl(id, entry.license.file)}>Lizenzdatei</a>
      </div>
      <p className="font-sample" style={{ fontFamily: cssFontStack(id) }} lang="de">
        {SAMPLE}
      </p>
    </li>
  );
}

/** Übersicht der eingebundenen Schriften (Anhang B) mit Textprobe. */
export function FontsView() {
  const available = availableFonts();
  const pending = FONT_IDS.filter((id) => FONTS[id].status === 'pending');
  const byPurpose = new Map<string, FontId[]>();
  for (const { id, entry } of available) {
    byPurpose.set(entry.purpose, [...(byPurpose.get(entry.purpose) ?? []), id]);
  }

  return (
    <section className="fonts">
      <h2>Schriften</h2>
      <p className="hint">
        Nur frei lizenzierte Schriften aus der Allowlist. Jede Schrift wird mit ihrer Lizenzdatei
        ausgeliefert.
      </p>
      {[...byPurpose.entries()].map(([purpose, ids]) => (
        <section key={purpose}>
          <h3>{PURPOSE_LABEL[purpose] ?? purpose}</h3>
          <ul className="font-list">
            {ids.map((id) => (
              <FontRow key={id} id={id} />
            ))}
          </ul>
        </section>
      ))}
      {pending.length > 0 ? (
        <section>
          <h3>Noch nicht eingebunden</h3>
          <ul className="font-list pending">
            {pending.map((id) => (
              <li key={id}>
                <strong>{FONTS[id].name}</strong> <code>{id}</code>
                <p className="hint">{FONTS[id].pendingReason}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
