import { useEffect, useMemo, useState } from 'react';
import {
  attributionTexts,
  type Differentiation,
  type FontId,
  type WorksheetDocument,
} from '@abgen/model';
import { variantDocument, variantLabel } from '@abgen/generators';
import { PageView, pageCss, PRINT_CSS, type RenderMode } from '@abgen/render';
import { api, ApiError } from '../api/client.js';
import { assetUrl } from '../api/assets.js';
import { settlePendingTexts } from '../state/settle.js';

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
  /** Nur Felder dieser Niveau-Variante drucken (Phase 8.2). */
  level?: Differentiation;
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

  return [...attributionTexts(fonts), ...assets];
}

interface Sheet {
  key: string;
  document: WorksheetDocument;
  mode: RenderMode;
  variantIndex: number;
  /** Nur gesetzt, wenn mehr als eine Variante gedruckt wird. */
  label: string | null;
}

/** Reihenfolge der Blätter: je Variante erst das Arbeits-, dann das Lösungsblatt. */
export function printSheets(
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

  // Seitengröße und Beschnittzugabe hängen am Dokument.
  useEffect(() => {
    if (!document_) return;
    const style = window.document.createElement('style');
    style.dataset.abgen = 'page';
    style.textContent = pageCss(document_.setup, bleed);
    window.document.head.append(style);
    return () => style.remove();
  }, [document_, bleed]);

  useEffect(() => {
    if (document_) window.document.title = document_.meta.title;
  }, [document_]);

  const notes = useMemo(() => (document_ ? attributions(document_) : []), [document_]);
  const sheets = useMemo(
    () =>
      document_
        ? printSheets(document_, {
            mode,
            variants,
            ...(variantIndex === undefined ? {} : { variantIndex }),
            jobSeed,
          })
        : [],
    [document_, mode, variants, variantIndex, jobSeed],
  );

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!document_) return <p className="hint">Wird geladen …</p>;

  const lastSheet = sheets.length - 1;

  return (
    <div
      className="ab-print"
      data-testid="druckansicht"
      data-variant={mode === 'both' ? 'both' : mode}
      {...(bleed ? { 'data-bleed': 'true' } : {})}
    >
      {sheets.map((sheet, sheetIndex) =>
        sheet.document.pages.map((page, index) => {
          const last = sheetIndex === lastSheet && index === sheet.document.pages.length - 1;
          return (
            <PageView
              key={`${sheet.key}-${page.id}`}
              document={sheet.document}
              pageIndex={index}
              mode={sheet.mode}
              assetUrl={(id) => assetUrl(sheet.document.assets[id])}
              {...(level && level !== 'none' ? { level } : {})}
              overlay={
                <>
                  {sheet.label ? (
                    <p className="ab-variant" data-testid="variante">
                      {sheet.label}
                    </p>
                  ) : null}
                  {bleed
                    ? (['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
                        <span key={corner} className="ab-crop-mark" data-corner={corner} />
                      ))
                    : null}
                  {last && notes.length > 0 ? (
                    <p className="ab-attribution" data-testid="impressum">
                      {notes.join(' · ')}
                    </p>
                  ) : null}
                </>
              }
            />
          );
        }),
      )}
      {/* Marke für den PDF-Dienst: alles gezeichnet. */}
      <span data-print-ready="true" hidden />
    </div>
  );
}
