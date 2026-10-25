import qrcode from 'qrcode-generator';
import type { AudioItem, LinkItem, QrItem } from '@abgen/model';
import { lineWeight, resolveColor, type RenderContext } from '../context.js';

/**
 * QR-Code, Link und Vorlese-Feld (Phase 7.4/7.5). Auf Papier zeigt der
 * QR-Code auf das digitale Blatt; im Player sind Link und Vorlese-Feld
 * anklickbar.
 */

/** Module eines QR-Codes als Matrix aus true/false. */
export function qrMatrix(content: string): boolean[][] {
  const code = qrcode(0, 'M');
  code.addData(content);
  code.make();
  const size = code.getModuleCount();
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => code.isDark(row, col)),
  );
}

export function QrContent({ item, context }: { item: QrItem; context: RenderContext }) {
  const matrix = qrMatrix(item.content);
  const size = matrix.length;
  const color = resolveColor(context.document.styles.textColor, context.document.setup);

  return (
    <div className="ab-field ab-qr">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR-Code">
        <rect x={0} y={0} width={size} height={size} fill="#fff" />
        {matrix.flatMap((row, rowIndex) =>
          row.map((dark, colIndex) =>
            dark ? (
              <rect
                key={`${rowIndex}-${colIndex}`}
                x={colIndex}
                y={rowIndex}
                width={1}
                height={1}
                fill={color}
              />
            ) : null,
          ),
        )}
      </svg>
      {item.border && item.border.kind !== 'none' ? (
        <span
          className="ab-qr-frame"
          style={{
            borderWidth: `${lineWeight(item.border.weight, context.document.setup)}mm`,
            borderColor: resolveColor(item.border.color, context.document.setup),
          }}
        />
      ) : null}
    </div>
  );
}

export function LinkContent({ item, context }: { item: LinkItem; context: RenderContext }) {
  const label = item.label ?? item.url;
  const color = resolveColor('accent', context.document.setup);

  // Auf Papier steht die Adresse; im Player ist das Feld anklickbar.
  return (
    <div className="ab-field ab-link" data-security={item.security}>
      <span style={{ color }}>{label}</span>
    </div>
  );
}

export function AudioContent({ item, context }: { item: AudioItem; context: RenderContext }) {
  const color = resolveColor('accent', context.document.setup);
  const invisible = item.invisible && context.mode !== 'edit';

  return (
    <div
      className={invisible ? 'ab-field ab-audio ab-audio-invisible' : 'ab-field ab-audio'}
      data-lang={item.lang}
    >
      {invisible ? null : (
        <span className="ab-audio-icon" style={{ color }} aria-hidden="true">
          ▶
        </span>
      )}
      {item.speechText && !invisible ? (
        <span className="ab-audio-text">{item.speechText}</span>
      ) : null}
    </div>
  );
}
