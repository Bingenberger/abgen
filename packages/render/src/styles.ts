import type { PageSetup } from '@abgen/model';
import { sheetSize } from './geometry.js';

/**
 * Gemeinsame Darstellung der Felder. Editor, Druckansicht und PDF-Dienst
 * binden denselben Stil ein, damit auf dem Papier steht, was im Editor zu
 * sehen ist.
 */
export const FIELD_CSS = `
.ab-sheet {
  position: relative;
  background: #fff;
  box-sizing: border-box;
}

.ab-sheet * {
  box-sizing: border-box;
}

.ab-field {
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.ab-text,
.ab-bubble-text,
.ab-lined-text,
.ab-table {
  line-height: 1.3;
  overflow-wrap: break-word;
  hyphens: auto;
}

.ab-paragraph {
  margin: 0;
}

.ab-list {
  margin: 0;
  padding-inline-start: 6mm;
}

.ab-text {
  position: relative;
}

.ab-text-body {
  position: relative;
}

.ab-line-numbers {
  position: absolute;
  left: 0;
  top: 0;
  width: 7mm;
  height: 100%;
  font-family: system-ui, sans-serif;
  font-size: 8pt;
  line-height: 1;
  color: #6b7280;
}

.ab-line-numbers span {
  position: absolute;
  right: 1.5mm;
  /* Die Nummer sitzt an der Oberkante ihrer Zeile. */
  transform: translateY(0.3em);
}

.ab-text:has(.ab-line-numbers) .ab-text-body {
  margin-inline-start: 8mm;
}

.ab-gap {
  border-bottom: 0.3mm solid currentColor;
  min-width: 10mm;
}

.ab-gap-filled {
  border-bottom: 0.3mm solid currentColor;
}

.ab-numbering {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  width: 100%;
  height: 100%;
}

.ab-bubble,
.ab-lined,
.ab-shape,
.ab-grid {
  position: relative;
}

.ab-bubble > svg,
.ab-lined > svg,
.ab-shape > svg,
.ab-grid > svg {
  position: absolute;
  inset: 0;
}

.ab-bubble-text,
.ab-lined-text {
  position: absolute;
  inset: 0;
}

.ab-baseline-probe {
  display: inline-block;
  width: 0;
  height: 0;
  vertical-align: baseline;
}

.ab-image img {
  display: block;
}

.ab-image-missing,
.ab-pending-edit span {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-family: system-ui, sans-serif;
  font-size: 9pt;
  color: #6b7280;
}

.ab-pending-edit {
  border: 0.3mm dashed #9aa3b2;
  background: #f6f8fc;
}

/* --- Text-Effekte (Phase 5.2) --- */

.ab-syllable {
  display: inline-block;
  border-bottom: 0.3mm solid currentColor;
  border-radius: 0 0 50% 50%;
  padding-bottom: 0.4mm;
}

.ab-vowel-dot {
  position: relative;
}

.ab-vowel-dot::before {
  content: '';
  position: absolute;
  left: 50%;
  top: -0.2em;
  width: 0.14em;
  height: 0.14em;
  border-radius: 50%;
  background: currentColor;
  transform: translateX(-50%);
}

.ab-outline {
  /* Nur Striche: Umriss in der Textfarbe, Fläche bleibt leer.
     Die Farbe setzt der Renderer, damit sie auch im Druck sicher steht. */
  -webkit-text-stroke-width: 0.05em;
}

.ab-mirrored {
  display: inline-block;
  transform: scaleX(-1);
}

.ab-gap-line {
  border-bottom: 0.3mm solid currentColor;
}

.ab-gap-box {
  border: 0.3mm solid currentColor;
  min-height: 1em;
}

.ab-gap-dots {
  border-bottom: 0.3mm dotted currentColor;
}

.ab-solution-words {
  margin: 1mm 0 0;
  font-size: 0.85em;
}

.ab-write-line {
  margin: 2mm 0 0;
  border-bottom: 0.3mm solid currentColor;
  min-height: 6mm;
}

/* --- Wortsuchrätsel und Schüttelwort (Phase 5.3/5.4) --- */

.ab-wordsearch {
  display: flex;
  flex-direction: column;
  gap: 1.5mm;
}

.ab-wordsearch-grid {
  display: grid;
  justify-items: center;
  align-items: center;
  flex: 1;
}

.ab-wordsearch-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  line-height: 1;
}

.ab-wordsearch-words {
  display: flex;
  flex-wrap: wrap;
  gap: 1mm 3mm;
  margin: 0;
  font-size: 0.85em;
}

.ab-wordsearch-first {
  color: #6b7280;
}

.ab-lettercloud {
  position: relative;
  width: 100%;
  height: 100%;
}

.ab-cloud-piece {
  position: absolute;
  white-space: nowrap;
}

.ab-cloud-first {
  text-decoration: underline;
}

.ab-cloud-solution {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  margin: 0;
  text-align: center;
  font-size: 0.9em;
}

/* --- Aufgabenfelder (Phase 3.2) --- */

.ab-task {
  display: flex;
  align-items: flex-start;
  justify-content: center;
}

.ab-task-rows,
.ab-task-wall,
.ab-task-house {
  display: flex;
  flex-direction: column;
  gap: 1mm;
  width: 100%;
}

.ab-task-wall,
.ab-task-house {
  align-items: center;
}

.ab-task-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1mm;
}

.ab-task-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  text-align: center;
  line-height: 1;
}

.ab-task-box {
  border: 0.3mm solid currentColor;
}

.ab-task-line {
  border-bottom: 0.3mm solid currentColor;
}

.ab-task-plain {
  border: none;
}

.ab-task-roof {
  display: flex;
  justify-content: center;
  margin-bottom: 1mm;
}

.ab-task-floors {
  display: flex;
  flex-direction: column;
  gap: 1mm;
}

.ab-task-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0.3mm dashed #9aa3b2;
  background: #f6f8fc;
  font-family: system-ui, sans-serif;
  font-size: 9pt;
  color: #6b7280;
}

/* --- Seitenrahmen (Phase 2.9) --- */

.ab-frame {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.ab-frame-header,
.ab-frame-footer {
  position: absolute;
  left: 0;
  right: 0;
  display: flex;
  flex-direction: column;
}

.ab-frame-header {
  top: 0;
}

.ab-frame-footer {
  bottom: 0;
  justify-content: flex-end;
}

.ab-frame-row {
  display: flex;
  align-items: center;
  gap: 6mm;
}

.ab-frame-field {
  display: flex;
  align-items: baseline;
  gap: 1.5mm;
  flex: 1;
}

.ab-frame-line {
  flex: 1;
  border-bottom: 0.3mm solid currentColor;
  min-width: 25mm;
  height: 0.8em;
}

.ab-frame-line-short {
  display: inline-block;
  min-width: 12mm;
  flex: none;
}

.ab-frame-title {
  font-weight: 700;
  flex: 1;
}

.ab-frame-page {
  margin-inline-start: auto;
}

.ab-frame-assessment {
  display: flex;
  gap: 2mm;
  font-size: 1.4em;
  margin-inline-start: auto;
}

.ab-frame-image {
  max-height: 9mm;
  max-width: 25mm;
}

.ab-frame-rule {
  border-top-style: solid;
}

.ab-frame-block-rule {
  position: absolute;
  left: 0;
  right: 0;
  border-top-style: dashed;
}

.ab-frame-points {
  position: absolute;
  right: 0;
  display: flex;
  flex-direction: column;
  border-left-style: solid;
}

.ab-frame-points span {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 1mm;
}

.ab-frame-sum {
  display: flex;
  align-items: baseline;
  gap: 1.5mm;
  margin-inline-start: auto;
}
`;

/** Zusätzlicher Stil nur für die Druckansicht (eine Seite je Blatt). */
export const PRINT_CSS = `
@page {
  margin: 0;
}

html,
body {
  margin: 0;
  padding: 0;
  background: #fff;
}

.ab-print {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.ab-print .ab-sheet {
  break-after: page;
  page-break-after: always;
}

.ab-print .ab-sheet:last-child {
  break-after: auto;
  page-break-after: auto;
}

.ab-attribution {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -6mm;
  margin: 0;
  font-family: system-ui, sans-serif;
  font-size: 6pt;
  color: #6b7280;
  text-align: center;
}

@media screen {
  .ab-print {
    gap: 8mm;
    padding: 8mm 0;
    background: #e9ebef;
  }

  .ab-print .ab-sheet {
    box-shadow: 0 1px 6px rgb(0 0 0 / 25%);
  }
}
`;

/** Beschnittzugabe für den Profidruck in mm (Phase 4.1). */
export const BLEED_MM = 3;

/**
 * Seitengröße für den PDF-Druck. Chromium übernimmt mit `preferCSSPageSize`
 * genau dieses Maß, damit Ränder und Linien stimmen (Phase 4.1). Mit
 * Beschnittzugabe wächst die Seite um 3 mm je Kante; Schnittmarken zeigen das
 * Endformat.
 */
export function pageCss(setup: PageSetup, bleed = false): string {
  const sheet = sheetSize(setup);
  const extra = bleed ? BLEED_MM * 2 : 0;
  const width = round1(sheet.width + extra);
  const height = round1(sheet.height + extra);
  return `
@page {
  size: ${width}mm ${height}mm;
  margin: 0;
}

.ab-print .ab-sheet {
  width: ${round1(sheet.width)}mm;
  height: ${round1(sheet.height)}mm;
}

@media print {
  .ab-print {
    gap: 0;
    padding: 0;
  }

  .ab-print .ab-sheet {
    margin: ${bleed ? `${BLEED_MM}mm` : '0'};
  }
}

.ab-crop-mark {
  position: absolute;
  width: ${BLEED_MM}mm;
  height: ${BLEED_MM}mm;
  border: 0 solid #000;
  pointer-events: none;
}

.ab-crop-mark[data-corner='tl'] {
  top: -${BLEED_MM}mm;
  left: -${BLEED_MM}mm;
  border-left-width: 0.2mm;
  border-top-width: 0.2mm;
}

.ab-crop-mark[data-corner='tr'] {
  top: -${BLEED_MM}mm;
  right: -${BLEED_MM}mm;
  border-right-width: 0.2mm;
  border-top-width: 0.2mm;
}

.ab-crop-mark[data-corner='bl'] {
  bottom: -${BLEED_MM}mm;
  left: -${BLEED_MM}mm;
  border-left-width: 0.2mm;
  border-bottom-width: 0.2mm;
}

.ab-crop-mark[data-corner='br'] {
  bottom: -${BLEED_MM}mm;
  right: -${BLEED_MM}mm;
  border-right-width: 0.2mm;
  border-bottom-width: 0.2mm;
}

.ab-variant {
  position: absolute;
  top: 4mm;
  right: 6mm;
  margin: 0;
  font-family: system-ui, sans-serif;
  font-size: 8pt;
  color: #6b7280;
}
`;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
