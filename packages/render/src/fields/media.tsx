import qrcode from 'qrcode-generator';
import type { QrItem } from '@abgen/model';
import { lineWeight, resolveColor, type RenderContext } from '../context.js';

/** QR-Code zu einer Adresse oder einem Text (Phase 7.4), etwa zu einem Erklärvideo. */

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
    <div className="ab-field ab-qr" data-ab-straight="">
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
