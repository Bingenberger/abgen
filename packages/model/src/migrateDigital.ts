type Raw = Record<string, unknown>;

/** Feldtypen, die es nur auf dem digitalen Arbeitsblatt gab. */
const DIGITAL_TYPES = new Set(['audio', 'link']);

/** Wie der frühere Renderer: Akzentfarbe für Link und Vorlese-Symbol. */
const ACCENT = { type: 'color', attrs: { color: 'accent' } };

/** Hat das Feld auf Papier etwas gezeigt? */
function printed(item: Raw): boolean {
  const hidden = (item.hidden ?? {}) as Raw;
  if (hidden.paper === true) return false;
  return !(item.type === 'audio' && item.invisible === true);
}

/**
 * Gedruckter Inhalt eines Link- oder Vorlese-Felds als Textfeld an derselben
 * Stelle: der Link als unterstrichene Beschriftung (sonst die Adresse), das
 * Vorlese-Feld als „▶ Vorlesetext“ – so wie beide bisher auf Papier standen.
 */
function asText(item: Raw): Raw {
  const runs: Raw[] =
    item.type === 'link'
      ? [
          {
            type: 'text',
            text: String(item.label || item.url || ''),
            marks: [{ type: 'underline' }, ACCENT],
          },
        ]
      : [
          { type: 'text', text: '▶', marks: [ACCENT] },
          ...(typeof item.speechText === 'string' && item.speechText.trim()
            ? [{ type: 'text', text: ` ${item.speechText}` }]
            : []),
        ];
  const kept: Raw = {};
  for (const key of [
    'id',
    'x',
    'y',
    'width',
    'height',
    'rotation',
    'locked',
    'groupId',
    'anchors',
    'hidden',
    'board',
    'differentiation',
  ]) {
    if (item[key] !== undefined) kept[key] = item[key];
  }
  return {
    ...kept,
    type: 'text',
    content: { type: 'doc', content: [{ type: 'paragraph', content: runs }] },
    effects: [],
    padding: 0,
    valign: 'middle',
  };
}

/**
 * Migration 2→3: abgen erstellt nur noch Material zum Drucken (das Tafelbild
 * bleibt). Vorlesen- und Link-Felder werden zu Textfeldern mit dem, was sie
 * auf Papier zeigten; nur Felder, die nie gedruckt wurden (unsichtbares
 * Vorlesen, auf Papier ausgeblendet), entfallen samt Verweisen. Dazu fallen
 * „auf dem digitalen Blatt ausblenden“, Angaben zur digitalen Seite und die
 * Ausgabe „digital“ weg.
 */
export function migrateDigital(doc: Raw): Raw {
  const removed = new Set<string>();
  const pages = (Array.isArray(doc.pages) ? (doc.pages as Raw[]) : []).map((page) => {
    const rest: Raw = { ...page };
    delete rest.digital;
    const items = ((page.items ?? []) as Raw[])
      .filter((item) => {
        if (!DIGITAL_TYPES.has(String(item.type)) || printed(item)) return true;
        removed.add(String(item.id));
        return false;
      })
      .map((item) => {
        const next = DIGITAL_TYPES.has(String(item.type)) ? asText(item) : item;
        if (!next.hidden || typeof next.hidden !== 'object') return next;
        const hidden: Raw = { ...(next.hidden as Raw) };
        delete hidden.digital;
        return { ...next, hidden };
      });
    return { ...rest, items };
  });

  // Verknüpfungen der Selbstkontrolle ohne entfernte Felder.
  const cleaned = pages.map((page) => ({
    ...page,
    items: (page.items as Raw[]).map((item) =>
      Array.isArray(item.linkedItemIds)
        ? {
            ...item,
            linkedItemIds: (item.linkedItemIds as string[]).filter((id) => !removed.has(id)),
          }
        : item,
    ),
  }));

  // Gruppen ohne entfernte Mitglieder; leere Gruppen entfallen.
  const groups: Record<string, Raw> = {};
  for (const [id, group] of Object.entries((doc.groups ?? {}) as Record<string, Raw>)) {
    const memberIds = ((group.memberIds ?? []) as string[]).filter(
      (member) => !removed.has(member),
    );
    if (memberIds.length > 0) groups[id] = { ...group, memberIds };
  }

  const setup = (doc.setup ?? {}) as Raw;
  return {
    ...doc,
    setup: setup.output === 'digital' ? { ...setup, output: 'paper' } : setup,
    pages: cleaned,
    ...(doc.groups ? { groups } : {}),
  };
}
