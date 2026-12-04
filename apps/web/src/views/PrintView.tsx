import { useEffect, useMemo, useState } from 'react';
import { attributionTexts, type Level, type FontId, type WorksheetDocument } from '@abgen/model';
import { variantDocument, variantLabel } from '@abgen/generators';
import {
  contentBox,
  isA5,
  LEVEL_MARK,
  levelsUsed,
  PageView,
  pageCss,
  PRINT_CSS,
  sheetSize,
  twoUpPageCss,
  type RenderMode,
  type TwoUp,
} from '@abgen/render';
import { api, ApiError } from '../api/client.js';
import { assetUrl } from '../api/assets.js';
import { settlePendingTexts } from '../state/settle.js';
import { PrintReadyMarker } from './printReady.js';

export type PrintVariant = 'worksheet' | 'solution';
/** „beides“ druckt hinter jedes Arbeitsblatt sein Lösungsblatt. */
export type PrintMode = PrintVariant | 'both';

export interface PrintViewProps {
  documentId: string;
  /** Welche Blätter gedruckt werden. */
  mode?: PrintMode;
  /** Anzahl der Varianten A, B, C … (Phase 4.2). */
  variants?: number;
  /** Nur diese eine Variante drucken (der PDF-Dienst nutzt das). */
  variantIndex?: number;
  /** 0 = wie gespeichert; sonst werden alle Aufgaben für den Druck neu gewürfelt. */
  jobSeed?: number;
  /** 3 mm Beschnittzugabe mit Schnittmarken für den Profidruck. */
  bleed?: boolean;
  /** Freigabe- oder Render-Token statt der Anmeldung. */
  token?: string;
  /** Eine Lerngruppe drucken oder alle benutzten nacheinander. */
  level?: Level | 'all';
  /** Lerngruppen-Zeichen oben rechts aufs Blatt (Voreinstellung an). */
  stars?: boolean;
  /** Zwei A5-Seiten auf ein A4-Blatt (nur bei A5-Blättern). */
  twoUp?: TwoUp;
}

/**
 * Seiten für „zwei auf A4“ paarweise zusammenlegen: „doppelt“ legt jede Seite
 * zweimal auf einen Bogen (zum Halbieren), „fortlaufend“ die Seiten der Reihe
 * nach; bei ungerader Zahl bleibt die letzte Hälfte leer.
 */
export function twoUpPairs<T>(pages: readonly T[], mode: TwoUp): [T, T | null][] {
  if (mode === 'duplicate') return pages.map((page) => [page, page]);
  const pairs: [T, T | null][] = [];
  for (let index = 0; index < pages.length; index += 2) {
    pairs.push([pages[index]!, pages[index + 1] ?? null]);
  }
  return pairs;
}

/** Schriften und Bilder, die eine Namensnennung verlangen (Anhang B, A.8). */
export function attributions(document_: WorksheetDocument): string[] {
  const fonts = new Set<FontId>([document_.styles.defaultFont.family]);
  for (const page of document_.pages) {
    for (const item of page.items) {
      if ('font' in item && item.font) fonts.add(item.font.family);
    }
  }
  for (const frame of Object.values(document_.frames)) fonts.add(frame.font.family);

  const assets = Object.values(document_.assets)
    .filter((asset) => asset.license.attributionRequired)
    .map(
      (asset) =>
        asset.license.attributionText ??
        `${asset.meta.name} von ${asset.license.author ?? 'unbekannt'} (${asset.license.spdx})`,
    );

  // Viele Bilder derselben Quelle (z. B. BildWort) tragen denselben Hinweis: nur einmal nennen.
  return [...new Set([...attributionTexts(fonts), ...assets])];
}

interface Sheet {
  key: string;
  document: WorksheetDocument;
  mode: RenderMode;
  variantIndex: number;
  /** Nur gesetzt, wenn mehr als eine Variante gedruckt wird. */
  label: string | null;
  /** Lerngruppe dieses Blatts (nur beim Druck je Lerngruppe). */
  level?: Level;
}

/**
 * Reihenfolge der Blätter: je Lerngruppe (★, ★★, ★★★), darin je Variante erst
 * das Arbeits-, dann das Lösungsblatt – jeder Stapel lässt sich so austeilen.
 */
export function printSheets(
  document_: WorksheetDocument,
  options: {
    mode: PrintMode;
    variants: number;
    variantIndex?: number;
    jobSeed: number;
    levels?: readonly Level[];
  },
): Sheet[] {
  const levels: (Level | undefined)[] = options.levels?.length ? [...options.levels] : [undefined];
  return levels.flatMap((level) =>
    sheetsOfLevel(document_, options).map((sheet) =>
      level ? { ...sheet, key: `${level}-${sheet.key}`, level } : sheet,
    ),
  );
}

function sheetsOfLevel(
  document_: WorksheetDocument,
  options: { mode: PrintMode; variants: number; variantIndex?: number; jobSeed: number },
): Sheet[] {
  const indexes =
    options.variantIndex === undefined
      ? Array.from({ length: Math.max(1, options.variants) }, (_, index) => index)
      : [options.variantIndex];
  const modes: RenderMode[] =
    options.mode === 'both'
      ? ['print', 'solution']
      : options.mode === 'solution'
        ? ['solution']
        : ['print'];
  const many = indexes.length > 1;

  return indexes.flatMap((variantIndex) => {
    const variant = variantDocument(document_, { variantIndex, jobSeed: options.jobSeed });
    return modes.map((mode) => ({
      key: `${variantIndex}-${mode}`,
      document: variant,
      mode,
      variantIndex,
      label: many ? variantLabel(variantIndex) : null,
    }));
  });
}

/**
 * Lerngruppen-Zeichen mittig im oberen Seitenrand, 6 mm vom rechten Blattrand –
 * außerhalb des Inhaltsbereichs, damit es nie die Kopfzeile „Name / Datum“
 * berührt (auch bei schmalen Rändern). Die Angaben sind relativ zum
 * Inhaltsbereich, in dem das Overlay liegt.
 */
function levelBadgeStyle(setup: WorksheetDocument['setup'], pageIndex: number) {
  const box = contentBox(setup, pageIndex);
  const sheet = sheetSize(setup);
  const badgeHeight = 4.5;
  const top = Math.max(1, (box.y - badgeHeight) / 2) - box.y;
  const right = 6 - (sheet.width - box.x - box.width);
  return { top: `${top}mm`, right: `${right}mm` };
}

/**
 * Druckansicht: nur die Blätter, ohne Editor-Oberfläche. Der PDF-Dienst lädt
 * diese Seite in Chromium (Phase 4.1); sie dient auch den visuellen
 * Regressionstests.
 */
export function PrintView({
  documentId,
  mode = 'worksheet',
  variants = 1,
  variantIndex,
  jobSeed = 0,
  bleed = false,
  token,
  level,
  stars = true,
  twoUp,
}: PrintViewProps) {
  const [document_, setDocument] = useState<WorksheetDocument | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api
      .getDocument(documentId, token)
      // Aus Lineaturen umgewandelte Texte genau einmessen (Schemaversion 2).
      .then(async (result) => setDocument(await settlePendingTexts(result.document)))
      .catch((cause: unknown) =>
        setError(cause instanceof ApiError ? cause.message : 'Dokument nicht ladbar.'),
      );
  }, [documentId, token]);

  useEffect(() => {
    const style = window.document.createElement('style');
    style.dataset.abgen = 'print';
    style.textContent = PRINT_CSS;
    window.document.head.append(style);
    window.document.body.dataset.print = 'true';
    return () => {
      style.remove();
      delete window.document.body.dataset.print;
    };
  }, []);

  useEffect(() => {
    if (document_) window.document.title = document_.meta.title;
  }, [document_]);

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!document_) return <p className="hint">Wird geladen …</p>;

  return (
    <PrintSheets
      document={document_}
      mode={mode}
      variants={variants}
      {...(variantIndex === undefined ? {} : { variantIndex })}
      jobSeed={jobSeed}
      bleed={bleed}
      {...(level ? { level } : {})}
      stars={stars}
      {...(twoUp ? { twoUp } : {})}
    />
  );
}

export type PrintSheetsProps = Omit<PrintViewProps, 'documentId' | 'token'> & {
  document: WorksheetDocument;
};

/**
 * Die Blätter eines Druckauftrags mit Seitenformat: Druckansicht des Servers und Drucken
 * im Browser (HTML-Fassung) zeigen dasselbe.
 */
export function PrintSheets({
  document: document_,
  mode = 'worksheet',
  variants = 1,
  variantIndex,
  jobSeed = 0,
  bleed = false,
  level,
  stars = true,
  twoUp,
}: PrintSheetsProps) {
  // „Zwei auf A4“ nur für A5-Blätter; Beschnittzugabe gilt dann nicht.
  const pairing = twoUp && isA5(document_.setup) ? twoUp : null;

  // Seitengröße und Beschnittzugabe hängen am Dokument.
  useEffect(() => {
    const style = window.document.createElement('style');
    style.dataset.abgen = 'page';
    style.textContent = pairing ? twoUpPageCss(document_.setup) : pageCss(document_.setup, bleed);
    window.document.head.append(style);
    return () => style.remove();
  }, [document_, bleed, pairing]);

  const notes = useMemo(() => attributions(document_), [document_]);
  const sheets = useMemo(
    () =>
      printSheets(document_, {
        mode,
        variants,
        ...(variantIndex === undefined ? {} : { variantIndex }),
        jobSeed,
        ...(level === 'all' ? { levels: levelsUsed(document_) } : level ? { levels: [level] } : {}),
      }),
    [document_, mode, variants, variantIndex, jobSeed, level],
  );

  const lastSheet = sheets.length - 1;
  const withBleed = bleed && !pairing;
  const pages = sheets.flatMap((sheet, sheetIndex) =>
    sheet.document.pages.map((page, index) => ({
      key: `${sheet.key}-${page.id}`,
      sheet,
      index,
      last: sheetIndex === lastSheet && index === sheet.document.pages.length - 1,
    })),
  );
  const render = (entry: (typeof pages)[number], copy = 0) => (
    <PageView
      key={`${entry.key}-${copy}`}
      document={entry.sheet.document}
      pageIndex={entry.index}
      mode={entry.sheet.mode}
      assetUrl={(id) => assetUrl(entry.sheet.document.assets[id])}
      {...(entry.sheet.level ? { level: entry.sheet.level } : {})}
      overlay={
        <>
          {entry.sheet.level && stars ? (
            <p
              className="ab-level-badge"
              data-testid="lerngruppe"
              style={levelBadgeStyle(entry.sheet.document.setup, entry.index)}
            >
              {LEVEL_MARK[entry.sheet.level]}
            </p>
          ) : null}
          {entry.sheet.label ? (
            <p className="ab-variant" data-testid="variante">
              {entry.sheet.label}
            </p>
          ) : null}
          {withBleed
            ? (['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
                <span key={corner} className="ab-crop-mark" data-corner={corner} />
              ))
            : null}
          {/* Bildnachweise einmal, unter der letzten Seite. */}
          {entry.last && copy === 0 && notes.length > 0 ? (
            <p className="ab-attribution" data-testid="impressum">
              {notes.join('; ')}
            </p>
          ) : null}
        </>
      }
    />
  );

  return (
    <div
      className="ab-print"
      data-testid="druckansicht"
      data-variant={mode === 'both' ? 'both' : mode}
      {...(withBleed ? { 'data-bleed': 'true' } : {})}
      {...(pairing ? { 'data-two-up': pairing } : {})}
    >
      {pairing
        ? twoUpPairs(pages, pairing).map(([first, second], index, all) => (
            <div
              key={`${first.key}-${index}`}
              className={index === all.length - 1 ? 'ab-two-up is-last' : 'ab-two-up'}
              data-testid="a4-bogen"
            >
              {render(first)}
              {second ? render(second, 1) : <div className="ab-two-up-empty" />}
              <span className="ab-cut-mark" data-edge="start" />
              <span className="ab-cut-mark" data-edge="end" />
            </div>
          ))
        : pages.map((entry) => render(entry))}
      {/* Marke für den PDF-Dienst: alles gezeichnet. */}
      <PrintReadyMarker />
    </div>
  );
}
