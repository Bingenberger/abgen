import type { Mark, RichText } from '@abgen/model';

/**
 * Auszeichnung für den ganzen Text eines Feldes (Reiter „Text“ in „Alle
 * Einstellungen“). Einzelne Stellen formatiert man weiter beim Schreiben.
 */

type Node = { type: string; text?: string; marks?: Mark[]; content?: Node[] };

function textNodes(node: Node, found: Node[] = []): Node[] {
  if (node.type === 'text' && node.text) found.push(node);
  for (const child of node.content ?? []) textNodes(child, found);
  return found;
}

/** Trägt jeder Text des Feldes diese Auszeichnung? (leerer Text: nein) */
export function allTextHas(content: RichText, type: Mark['type']): boolean {
  const nodes = textNodes(content as unknown as Node);
  return nodes.length > 0 && nodes.every((node) => node.marks?.some((mark) => mark.type === type));
}

/** Gemeinsame Textfarbe des ganzen Feldes, sonst `null`. */
export function textColor(content: RichText): string | null {
  const nodes = textNodes(content as unknown as Node);
  const colors = new Set(
    nodes.map(
      (node) =>
        (node.marks?.find((mark) => mark.type === 'color') as Extract<Mark, { type: 'color' }>)
          ?.attrs.color ?? null,
    ),
  );
  return colors.size === 1 ? [...colors][0]! : null;
}

/** Auszeichnung überall setzen (gleichen Typ ersetzen) oder überall entfernen. */
export function withMarkEverywhere(content: RichText, mark: Mark, on: boolean): RichText {
  const visit = (node: Node): Node => {
    const next: Node = { ...node };
    if (node.type === 'text') {
      const kept = (node.marks ?? []).filter((entry) => entry.type !== mark.type);
      const marks = on ? [...kept, mark] : kept;
      if (marks.length) next.marks = marks;
      else delete next.marks;
    }
    if (node.content) next.content = node.content.map(visit);
    return next;
  };
  return visit(content as unknown as Node) as unknown as RichText;
}
