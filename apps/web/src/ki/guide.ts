/**
 * Anleitung für KI-Assistenten (`docs/ki-anleitung.md`): Teil 1 ist von Hand geschrieben,
 * Teil 2 entsteht hier aus dem Code. `guide.test.ts` hält die Datei aktuell; neu schreiben mit
 * `pnpm ki-anleitung`.
 */
import {
  documentJsonSchema,
  FONTS,
  LINEATURE_STYLE,
  lineatureFontSizePt,
  lineatureGeometry,
  lineHeightForRow,
  type Grade,
  textEffectJsonSchemas,
  type FontId,
  type FontPurpose,
} from '@abgen/model';
import { PICTOGRAM_GROUPS } from '../components/properties/pictograms.js';
import { defaultTaskConfig, defaultTaskSize, TASK_KINDS } from '../state/factories.js';

/** Markierung der Beispieldokumente in Teil 1. */
const EXAMPLE_FENCE = '```json ablatt-beispiel';

const PURPOSE: Record<FontPurpose, string> = {
  ausgangsschrift: 'Schreibschrift',
  druckschrift: 'Druckschrift',
  leselernschrift: 'Leselernschrift',
  barrierefrei: 'barrierefrei',
};

const LINES: Record<string, string> = {
  four: 'Vierlinien',
  band: 'Band',
  baseline: 'Grundlinie',
};

const code = (value: string) => `\`${value}\``;

/** Echter Fettschnitt (eigene Datei oder variable Schrift); sonst bleibt „bold“ ohne Wirkung. */
function hasBold(entry: (typeof FONTS)[FontId]): boolean {
  return entry.files.some(
    (file) =>
      file.weight === 700 ||
      file.style === 'bold' ||
      file.style === 'boldItalic' ||
      file.style === 'variable',
  );
}

function fonts(): string {
  const rows = (Object.entries(FONTS) as [FontId, (typeof FONTS)[FontId]][]).map(
    ([id, entry]) =>
      `| ${code(id)} | ${entry.name} | ${PURPOSE[entry.purpose]} | ${hasBold(entry) ? 'ja' : 'nein'} |`,
  );
  return ['| ID | Name | Art | Fett |', '| --- | --- | --- | --- |', ...rows].join('\n');
}

function tasks(): string {
  return TASK_KINDS.map(({ kind, label }) => {
    const size = defaultTaskSize(kind);
    return [
      `#### ${code(kind)} – ${label}`,
      '',
      `- Generator: ${code(`${kind}@1.0.0`)}`,
      `- Übliche Größe: ${size.width} × ${size.height} mm`,
      `- Standard-\`config\`: ${code(JSON.stringify(defaultTaskConfig(kind)))}`,
    ].join('\n');
  }).join('\n\n');
}

function effects(): string {
  return textEffectJsonSchemas()
    .map((schema) => {
      const properties = (schema.properties ?? {}) as Record<string, { const?: string }>;
      const required = new Set((schema.required ?? []) as string[]);
      const type = properties.type?.const ?? '?';
      const fields = Object.keys(properties)
        .filter((key) => key !== 'type')
        .map((key) => (required.has(key) ? code(key) : `${code(key)} (optional)`));
      return `- ${code(type)}${fields.length ? `: ${fields.join(', ')}` : ''}`;
    })
    .join('\n');
}

function pictograms(): string {
  return PICTOGRAM_GROUPS.map(
    (group) =>
      `- ${group.title}: ${group.symbols.map((entry) => `${code(entry.value)} (${entry.label})`).join(', ')}`,
  ).join('\n');
}

function lineatures(): string {
  const rows = (
    Object.entries(LINEATURE_STYLE) as [`${Grade}`, (typeof LINEATURE_STYLE)[Grade]][]
  ).map(([key, style]) => {
    const grade = Number(key) as Grade;
    // Lineatur wie aus dem Editor: 100 %, Verhältnis 1:1:1, Abstand der Klasse.
    const geometry = lineatureGeometry({
      grade,
      lineHeightPercent: 100,
      ratio: '1:1:1',
      rowGap: style.gap,
      height: 100,
      width: 100,
    });
    const fontSize = lineatureFontSizePt(geometry);
    const lineHeight = lineHeightForRow(geometry.pitch, fontSize);
    return `| ${grade} | ${LINES[style.lines] ?? style.lines} | ${style.rowHeight} | ${style.gap} | ${geometry.pitch} | ${fontSize} | ${lineHeight} |`;
  });
  return [
    '| `grade` | Linien | Zeilenhöhe mm | Abstand mm (`rowGap`) | Zeilenvorschub mm | Text darauf: `fontSize` pt | Text darauf: `lineHeightPercent` |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}

/** Ganze Anleitung: Teil 1 unverändert, dann der erzeugte Teil 2. */
export function buildGuide(part1: string): string {
  return `${part1.trimEnd()}

## Teil 2: Nachschlagen (erzeugt – nicht von Hand ändern)

Dieser Teil entsteht aus dem Programmcode von abgen und passt immer zur aktuellen Fassung.

### Schriften

Nur diese IDs sind erlaubt (\`font: { "family": "<ID>" }\`). „Fett: nein“ heißt: Die Marke
\`bold\` bleibt ohne Wirkung – für Hervorhebungen dann eine Schrift mit Fettschnitt (Marke
\`font\`), Farbe oder Größe nehmen.

${fonts()}

### Lineaturen (\`linedText\`, Feld \`grade\`)

Werte für eine Lineatur mit \`lineHeightPercent: 100\`, \`ratio: "1:1:1"\` und dem
\`rowGap\` der Klasse. Ein Textfeld, das auf der Lineatur stehen soll, bekommt genau die
\`fontSize\` und \`lineHeightPercent\` aus der Tabelle und \`pendingLineatureFit: true\`;
abgen setzt es beim Öffnen genau auf die Schreiblinie.

${lineatures()}

### Text-Effekte (\`effects\` an Text und Sprechblase)

${effects()}

### Piktogramme für Arbeitsaufträge (\`pictogram\`, Feld \`symbol\`)

${pictograms()}

### Aufgabenarten (\`task\`, Feld \`kind\`)

Für jede Übung: \`mode: "generated"\`, \`generator: { "version": "<Generator>", "reseed": 0 }\`,
\`resolved: []\` und eine \`config\`. Die Standard-\`config\` passt immer; ändere nur, was der
Auftrag verlangt (z. B. \`range\`). abgen erzeugt die Aufgaben beim Einlesen.

${tasks()}

### JSON-Schema von \`document.json\`

Vollständig und maßgeblich. Felder, die hier nicht \`required\` sind, haben Vorgaben und dürfen
fehlen.

\`\`\`json
${JSON.stringify(documentJsonSchema())}
\`\`\`
`;
}

/** Alle Beispieldokumente aus Teil 1 (Blöcke mit \`\`\`json ablatt-beispiel). */
export function exampleDocuments(markdown: string): unknown[] {
  const examples: unknown[] = [];
  let start = markdown.indexOf(EXAMPLE_FENCE);
  while (start !== -1) {
    const body = start + EXAMPLE_FENCE.length;
    const end = markdown.indexOf('\n```', body);
    examples.push(JSON.parse(markdown.slice(body, end)) as unknown);
    start = markdown.indexOf(EXAMPLE_FENCE, end);
  }
  return examples;
}
