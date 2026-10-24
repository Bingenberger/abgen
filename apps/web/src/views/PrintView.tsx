import { useEffect, useMemo, useState } from 'react';
import { attributionTexts, type FontId, type WorksheetDocument } from '@abgen/model';
import { PageView, PRINT_CSS, type RenderMode } from '@abgen/render';
import { api, ApiError } from '../api/client.js';
import { assetUrl } from '../api/assets.js';

export type PrintVariant = 'worksheet' | 'solution';

export interface PrintViewProps {
  documentId: string;
  variant?: PrintVariant;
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

/**
 * Druckansicht: nur die Blätter, ohne Editor-Oberfläche. Der PDF-Dienst lädt
 * diese Seite ab Phase 4 in Chromium; hier dient sie auch den visuellen
 * Regressionstests.
 */
export function PrintView({ documentId, variant = 'worksheet' }: PrintViewProps) {
  const [document_, setDocument] = useState<WorksheetDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mode: RenderMode = variant === 'solution' ? 'solution' : 'print';

  useEffect(() => {
    void api
      .getDocument(documentId)
      .then((result) => setDocument(result.document))
      .catch((cause: unknown) =>
        setError(cause instanceof ApiError ? cause.message : 'Dokument nicht ladbar.'),
      );
  }, [documentId]);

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

  const notes = useMemo(() => (document_ ? attributions(document_) : []), [document_]);

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!document_) return <p className="hint">Wird geladen …</p>;

  return (
    <div className="ab-print" data-testid="druckansicht" data-variant={variant}>
      {document_.pages.map((page, index) => (
        <PageView
          key={page.id}
          document={document_}
          pageIndex={index}
          mode={mode}
          assetUrl={(id) => assetUrl(document_.assets[id])}
          {...(index === document_.pages.length - 1 && notes.length > 0
            ? {
                overlay: (
                  <p className="ab-attribution" data-testid="impressum">
                    {notes.join(' · ')}
                  </p>
                ),
              }
            : {})}
        />
      ))}
      {/* Marke für den PDF-Dienst: alles gezeichnet. */}
      <span data-print-ready="true" hidden />
    </div>
  );
}
