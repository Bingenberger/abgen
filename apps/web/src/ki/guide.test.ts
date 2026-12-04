// @vitest-environment node
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FONT_IDS, parseIncomingDocument, TASK_KINDS } from '@abgen/model';
import { fillTasks } from '@abgen/generators';
import { buildGuide, exampleDocuments } from './guide.js';

const docs = (name: string) => fileURLToPath(new URL(`../../../../docs/${name}`, import.meta.url));
const part1 = readFileSync(docs('ki-anleitung/teil-1.md'), 'utf8');
const guide = buildGuide(part1);

describe('Anleitung für KI-Assistenten', () => {
  it('passt zum Code (neu schreiben: pnpm ki-anleitung)', () => {
    if (process.env.UPDATE_KI_ANLEITUNG) writeFileSync(docs('ki-anleitung.md'), guide);
    expect(readFileSync(docs('ki-anleitung.md'), 'utf8')).toBe(guide);
  });

  it('jedes Beispiel nimmt abgen an; die Übungen werden erzeugt', () => {
    const examples = exampleDocuments(part1);
    expect(examples.length).toBeGreaterThan(0);
    for (const example of examples) {
      const result = parseIncomingDocument(example, fillTasks);
      expect(result.ok ? [] : result.problems).toEqual([]);
      if (!result.ok) continue;
      for (const page of result.document.pages) {
        for (const item of page.items) {
          if (item.type === 'task') expect(item.resolved.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('nennt alle Aufgabenarten und Schriften', () => {
    const reference = guide.slice(guide.indexOf('## Teil 2'));
    for (const kind of TASK_KINDS) expect(reference).toContain(`\`${kind}\``);
    for (const font of FONT_IDS) expect(reference).toContain(`\`${font}\``);
  });

  it('sagt je Schrift, ob es sie fett gibt', () => {
    expect(guide).toContain('| `grundschrift` | Grundschrift | Druckschrift | nein |');
    expect(guide).toContain('| `andika` | Andika | Leselernschrift | ja |');
  });

  it('enthält das vollständige JSON-Schema von document.json', () => {
    const block = /```json\n(\{"\$schema".*\})\n```/.exec(guide);
    expect(block).not.toBeNull();
    const schema = JSON.parse(block![1]!) as { properties: Record<string, unknown> };
    expect(Object.keys(schema.properties)).toEqual(
      expect.arrayContaining(['schemaVersion', 'pages', 'setup', 'assets']),
    );
  });
});
