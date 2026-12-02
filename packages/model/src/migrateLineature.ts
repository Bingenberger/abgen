import type { Grade } from './common.js';
import { richTextToPlain, type RichText } from './text.js';
import {
  estimatedBaselineOffset,
  GRADE_ROW_HEIGHT,
  lineatureFontSizePt,
  legacyLineatureGeometry,
  lineHeightForRow,
} from './lineature.js';

type Raw = Record<string, unknown>;

/** Text-Eigenschaften, die eine Lineatur seit Schemaversion 2 nicht mehr hat. */
const TEXT_KEYS = ['content', 'effects', 'font', 'fontSize', 'padding', 'autoHeight'] as const;

/** Innenabstand des neuen Textfelds (Vorgabe für Textfelder). */
const TEXT_PADDING = 1;

const MM_PER_PT = 25.4 / 72;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function hasText(content: unknown): boolean {
  if (!content || typeof content !== 'object') return false;
  try {
    return richTextToPlain(content as RichText).trim() !== '';
  } catch {
    return false;
  }
}

/**
 * Migration 1→2: Die Lineatur trägt keinen Text mehr. Eine beschriebene
 * Lineatur (oder eine, in die Text fließt) wird zu einer Lineatur ohne Text
 * plus einem Textfeld `<id>-text` direkt darüber – gleiche Schrift, eine
 * Textzeile je Schreibzeile, die erste Grundlinie geschätzt auf der ersten
 * Schreiblinie (`pendingLineatureFit`: der Editor misst genau nach).
 */
export function migrateLineatureText(doc: Raw): Raw {
  const pages = Array.isArray(doc.pages) ? (doc.pages as Raw[]) : [];
  const styles = (doc.styles ?? {}) as Raw;
  const defaultFontSize = typeof styles.defaultFontSize === 'number' ? styles.defaultFontSize : 16;
  const groups = { ...((doc.groups ?? {}) as Record<string, Raw>) };

  // Lineaturen, in die ein anderes Feld Text fließen lässt, brauchen ein Ziel.
  const flowTargets = new Set<string>();
  for (const page of pages) {
    for (const item of (page.items ?? []) as Raw[]) {
      if (typeof item.flowTo === 'string') flowTargets.add(item.flowTo);
    }
  }

  const renamed = new Map<string, string>();
  const nextPages = pages.map((page) => {
    const items: Raw[] = [];
    for (const item of (page.items ?? []) as Raw[]) {
      if (item.type !== 'linedText') {
        items.push(item);
        continue;
      }
      const lined: Raw = { ...item };
      for (const key of TEXT_KEYS) delete lined[key];

      const grade = (item.grade ?? 1) as Grade;
      const oldPercent = typeof item.lineHeightPercent === 'number' ? item.lineHeightPercent : 100;
      if (item.ratio === 'font') {
        // Früher: Zeilenhöhe aus der Schriftgröße. Jetzt dieselbe Höhe über die Klassenstufe.
        const fontPt = typeof item.fontSize === 'number' ? item.fontSize : defaultFontSize;
        const rowHeight = (fontPt * MM_PER_PT * 2 * oldPercent) / 100;
        lined.ratio = 'auto';
        lined.lineHeightPercent = Math.min(
          300,
          Math.max(40, Math.round((rowHeight / GRADE_ROW_HEIGHT[grade]) * 10000) / 100),
        );
      }

      items.push(lined);
      if (!hasText(item.content) && !flowTargets.has(String(item.id))) continue;

      const geometry = legacyLineatureGeometry({
        grade,
        ratio: lined.ratio as 'auto' | '1:1:1' | '1:2:1',
        lineHeightPercent: lined.lineHeightPercent as number,
        height: item.height as number,
      });
      const fontSizePt =
        typeof item.fontSize === 'number' ? item.fontSize : lineatureFontSizePt(geometry);
      const lineHeightPercent = lineHeightForRow(geometry.rowHeight, fontSizePt);
      const width = item.width as number;
      const house = Math.min(width * 0.12, geometry.rowHeight * 0.46);
      const side = item.writingHouse;
      const insetStart = side === 'left' || side === 'both' ? house + 1.5 : 1.5;
      const insetEnd = side === 'right' || side === 'both' ? house + 1.5 : 1.5;
      const firstBaseline = (item.y as number) + (geometry.rows[0]?.baseline ?? 0);
      const id = `${String(item.id)}-text`;
      renamed.set(String(item.id), id);

      // Lage wie ungedreht; bei gedrehter Lineatur die Mitte um deren Mitte mitdrehen.
      const textWidth = Math.max(5, width - insetStart - insetEnd + 2 * TEXT_PADDING);
      const height = item.height as number;
      let x = (item.x as number) + insetStart - TEXT_PADDING;
      let y = firstBaseline - estimatedBaselineOffset(fontSizePt, lineHeightPercent, TEXT_PADDING);
      const rotation = typeof item.rotation === 'number' ? item.rotation : 0;
      if (rotation !== 0) {
        const linedCenter = {
          x: (item.x as number) + width / 2,
          y: (item.y as number) + height / 2,
        };
        const dx = x + textWidth / 2 - linedCenter.x;
        const dy = y + height / 2 - linedCenter.y;
        const angle = (rotation * Math.PI) / 180;
        const cx = linedCenter.x + dx * Math.cos(angle) - dy * Math.sin(angle);
        const cy = linedCenter.y + dx * Math.sin(angle) + dy * Math.cos(angle);
        x = cx - textWidth / 2;
        y = cy - height / 2;
      }
      const text: Raw = {
        id,
        type: 'text',
        x: round1(x),
        y: round1(y),
        width: round1(textWidth),
        height,
        rotation,
        locked: item.locked ?? false,
        content: item.content ?? { type: 'doc', content: [{ type: 'paragraph' }] },
        effects: Array.isArray(item.effects) ? item.effects : [],
        ...(item.font ? { font: item.font } : {}),
        fontSize: fontSizePt,
        lineHeightPercent,
        padding: TEXT_PADDING,
        // Gedreht wächst das Feld nicht mit, sonst wandert seine Drehmitte.
        autoHeight: rotation === 0,
        pendingLineatureFit: true,
        ...(item.groupId ? { groupId: item.groupId } : {}),
        ...(item.hidden ? { hidden: item.hidden } : {}),
        ...(item.differentiation ? { differentiation: item.differentiation } : {}),
        // Tafel-Verhalten (z. B. Aufdecken) und Verankerung an Layoutlinien gelten auch für den Text.
        ...(item.board ? { board: item.board } : {}),
        ...(Array.isArray(item.anchors) ? { anchors: item.anchors } : {}),
      };
      items.push(text);

      const groupId = typeof item.groupId === 'string' ? item.groupId : null;
      const group = groupId ? groups[groupId] : undefined;
      if (groupId && group && Array.isArray(group.memberIds)) {
        groups[groupId] = { ...group, memberIds: [...(group.memberIds as string[]), id] };
      }
    }
    return { ...page, items };
  });

  // Textfluss auf das neue Textfeld umlenken.
  const finalPages = nextPages.map((page) => ({
    ...page,
    items: (page.items as Raw[]).map((item) =>
      typeof item.flowTo === 'string' && renamed.has(item.flowTo)
        ? { ...item, flowTo: renamed.get(item.flowTo) }
        : item,
    ),
  }));

  return { ...doc, pages: finalPages, ...(doc.groups ? { groups } : {}) };
}
