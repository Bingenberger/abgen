type Raw = Record<string, unknown>;

/** Feldtypen, die es nur auf dem digitalen Arbeitsblatt gab. */
const DIGITAL_TYPES = new Set(['audio', 'link']);

/**
 * Migration 2→3: abgen erstellt nur noch Material zum Drucken (das Tafelbild
 * bleibt). Vorlesen- und Link-Felder, „auf dem digitalen Blatt ausblenden“,
 * Angaben zur digitalen Seite und die Ausgabe „digital“ entfallen. Verweise
 * auf entfernte Felder (Gruppen, Selbstkontrolle) werden bereinigt; im Druck
 * waren diese Felder ohnehin nicht zu sehen.
 */
export function migrateDigital(doc: Raw): Raw {
  const removed = new Set<string>();
  const pages = (Array.isArray(doc.pages) ? (doc.pages as Raw[]) : []).map((page) => {
    const rest: Raw = { ...page };
    delete rest.digital;
    const items = ((page.items ?? []) as Raw[])
      .filter((item) => {
        if (!DIGITAL_TYPES.has(String(item.type))) return true;
        removed.add(String(item.id));
        return false;
      })
      .map((item) => {
        if (!item.hidden || typeof item.hidden !== 'object') return item;
        const hidden: Raw = { ...(item.hidden as Raw) };
        delete hidden.digital;
        return { ...item, hidden };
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
