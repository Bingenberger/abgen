type Raw = Record<string, unknown>;

/**
 * 3→4: Aus dem Niveau eines Feldes (`differentiation`) werden Lerngruppen
 * (`levels`). „none“ heißt „für alle“ und fällt weg.
 */
export function migrateLevels(doc: Raw): Raw {
  const pages = Array.isArray(doc.pages) ? (doc.pages as Raw[]) : [];
  return {
    ...doc,
    pages: pages.map((page) => ({
      ...page,
      items: (Array.isArray(page.items) ? (page.items as Raw[]) : []).map((item) => {
        if (!('differentiation' in item)) return item;
        const { differentiation, ...rest } = item;
        return typeof differentiation === 'string' && differentiation !== 'none'
          ? { ...rest, levels: [differentiation] }
          : rest;
      }),
    })),
  };
}
