import type { Mm, ShapeItem } from '@abgen/model';
import { lineWeight, resolveColor, type RenderContext } from '../context.js';

const numberParam = (item: ShapeItem, key: string, fallback: number): number => {
  const value = item.params[key];
  return typeof value === 'number' ? value : fallback;
};

const booleanParam = (item: ShapeItem, key: string, fallback: boolean): boolean => {
  const value = item.params[key];
  return typeof value === 'boolean' ? value : fallback;
};

/** Punkte eines regelmäßigen Vielecks. */
export function polygonPoints(width: Mm, height: Mm, sides: number, rotation = -90): string {
  const cx = width / 2;
  const cy = height / 2;
  return Array.from({ length: Math.max(3, sides) }, (_, index) => {
    const angle = ((360 / Math.max(3, sides)) * index + rotation) * (Math.PI / 180);
    return `${(cx + (width / 2) * Math.cos(angle)).toFixed(2)},${(cy + (height / 2) * Math.sin(angle)).toFixed(2)}`;
  }).join(' ');
}

/** Punkte eines Sterns mit `points` Spitzen. */
export function starPoints(width: Mm, height: Mm, points: number, innerRatio = 0.45): string {
  const cx = width / 2;
  const cy = height / 2;
  const count = Math.max(3, points);
  return Array.from({ length: count * 2 }, (_, index) => {
    const angle = ((360 / (count * 2)) * index - 90) * (Math.PI / 180);
    const radius = index % 2 === 0 ? 1 : innerRatio;
    return `${(cx + (width / 2) * radius * Math.cos(angle)).toFixed(2)},${(cy + (height / 2) * radius * Math.sin(angle)).toFixed(2)}`;
  }).join(' ');
}

/** Kreissektoren eines Bruchkreises (2–50 Segmente, `filled` davon gefüllt). */
export function fractionSectors(
  width: Mm,
  height: Mm,
  segments: number,
  filled: number,
): { path: string; filled: boolean }[] {
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) / 2;
  const count = Math.min(50, Math.max(2, segments));
  return Array.from({ length: count }, (_, index) => {
    const start = (index / count) * Math.PI * 2 - Math.PI / 2;
    const end = ((index + 1) / count) * Math.PI * 2 - Math.PI / 2;
    const large = end - start > Math.PI ? 1 : 0;
    const x1 = cx + radius * Math.cos(start);
    const y1 = cy + radius * Math.sin(start);
    const x2 = cx + radius * Math.cos(end);
    const y2 = cy + radius * Math.sin(end);
    return {
      path: `M ${cx.toFixed(2)} ${cy.toFixed(2)} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`,
      filled: index < filled,
    };
  });
}

/** Formen: Linie, Pfeil, Bogen, Rechteck, Raute, Ellipse, Vieleck, Stern, … (Phase 2.3). */
export function ShapeContent({ item, context }: { item: ShapeItem; context: RenderContext }) {
  const { setup } = context.document;
  const stroke = resolveColor(item.stroke.color, setup);
  const weight = lineWeight(item.stroke.weight, setup);
  const width = Math.max(item.width, 0.1);
  const height = Math.max(item.height, 0.1);
  const patternId = `ab-pattern-${item.id}`;

  const dash =
    item.stroke.dash === 'dashed'
      ? `${weight * 4} ${weight * 3}`
      : item.stroke.dash === 'dotted'
        ? `${weight} ${weight * 2}`
        : undefined;

  const fill =
    item.fill.kind === 'solid'
      ? resolveColor(item.fill.color, setup)
      : item.fill.kind === 'none'
        ? 'none'
        : `url(#${patternId})`;

  const common = {
    fill,
    stroke,
    strokeWidth: weight,
    ...(dash ? { strokeDasharray: dash } : {}),
  };

  const arrowId = `ab-arrow-${item.id}`;
  const dotId = `ab-dot-${item.id}`;
  const markerEnd =
    item.stroke.endCap === 'arrow'
      ? `url(#${arrowId})`
      : item.stroke.endCap === 'dot'
        ? `url(#${dotId})`
        : undefined;
  const markerStart =
    item.stroke.startCap === 'arrow'
      ? `url(#${arrowId})`
      : item.stroke.startCap === 'dot'
        ? `url(#${dotId})`
        : undefined;

  return (
    <div className="ab-field ab-shape">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          {item.fill.kind === 'pattern' ? (
            <pattern id={patternId} width={2} height={2} patternUnits="userSpaceOnUse">
              {item.fill.pattern === 'dots' ? (
                <circle cx={1} cy={1} r={0.3} fill={resolveColor(item.fill.color, setup)} />
              ) : (
                <>
                  <line
                    x1={0}
                    y1={2}
                    x2={2}
                    y2={0}
                    stroke={resolveColor(item.fill.color, setup)}
                    strokeWidth={0.25}
                  />
                  {item.fill.pattern === 'cross' ? (
                    <line
                      x1={0}
                      y1={0}
                      x2={2}
                      y2={2}
                      stroke={resolveColor(item.fill.color, setup)}
                      strokeWidth={0.25}
                    />
                  ) : null}
                </>
              )}
            </pattern>
          ) : null}
          {item.fill.kind === 'grid' ? (
            <pattern
              id={patternId}
              width={item.fill.step}
              height={item.fill.step}
              patternUnits="userSpaceOnUse"
            >
              <rect
                width={item.fill.step}
                height={item.fill.step}
                fill="none"
                stroke={resolveColor(item.fill.color, setup)}
                strokeWidth={0.2}
              />
            </pattern>
          ) : null}
          <marker
            id={arrowId}
            viewBox="0 0 10 10"
            refX={8}
            refY={5}
            markerWidth={4}
            markerHeight={4}
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={stroke} />
          </marker>
          <marker id={dotId} viewBox="0 0 10 10" refX={5} refY={5} markerWidth={3} markerHeight={3}>
            <circle cx={5} cy={5} r={4} fill={stroke} />
          </marker>
        </defs>

        {item.kind === 'line' || item.kind === 'arrow' ? (
          <line
            x1={0}
            y1={height}
            x2={width}
            y2={0}
            stroke={stroke}
            strokeWidth={weight}
            {...(dash ? { strokeDasharray: dash } : {})}
            {...(markerStart ? { markerStart } : {})}
            markerEnd={item.kind === 'arrow' ? `url(#${arrowId})` : markerEnd}
          />
        ) : null}

        {item.kind === 'arc' ? (
          <path
            d={`M 0 ${height} A ${width} ${height} 0 0 1 ${width} ${height}`}
            {...common}
            fill={item.fill.kind === 'none' ? 'none' : fill}
            {...(markerEnd ? { markerEnd } : {})}
          />
        ) : null}

        {item.kind === 'rect' || item.kind === 'roundRect' ? (
          <rect
            x={weight / 2}
            y={weight / 2}
            width={Math.max(width - weight, 0)}
            height={Math.max(height - weight, 0)}
            rx={item.kind === 'roundRect' ? numberParam(item, 'radius', 2) : 0}
            {...common}
          />
        ) : null}

        {item.kind === 'diamond' ? (
          <polygon
            points={`${width / 2},${weight / 2} ${width - weight / 2},${height / 2} ${width / 2},${height - weight / 2} ${weight / 2},${height / 2}`}
            {...common}
          />
        ) : null}

        {item.kind === 'ellipse' ? (
          <ellipse
            cx={width / 2}
            cy={height / 2}
            rx={Math.max(width / 2 - weight / 2, 0)}
            ry={Math.max(height / 2 - weight / 2, 0)}
            {...common}
          />
        ) : null}

        {item.kind === 'polygon' ? (
          <polygon
            points={polygonPoints(width, height, numberParam(item, 'sides', 6))}
            {...common}
          />
        ) : null}

        {item.kind === 'star' ? (
          <polygon
            points={starPoints(
              width,
              height,
              numberParam(item, 'points', 5),
              numberParam(item, 'innerRatio', 0.45),
            )}
            {...common}
          />
        ) : null}

        {item.kind === 'pyramid' ? (
          <polygon
            points={`${width / 2},${weight / 2} ${width - weight / 2},${height - weight / 2} ${weight / 2},${height - weight / 2}`}
            {...common}
          />
        ) : null}

        {item.kind === 'fractionCircle'
          ? fractionSectors(
              width,
              height,
              numberParam(item, 'segments', 4),
              numberParam(item, 'filled', 1),
            ).map((sector, index) => (
              <path
                key={index}
                d={sector.path}
                fill={
                  sector.filled
                    ? item.fill.kind === 'solid'
                      ? resolveColor(item.fill.color, setup)
                      : resolveColor('accent', setup)
                    : booleanParam(item, 'hollow', true)
                      ? 'none'
                      : '#ffffff'
                }
                stroke={stroke}
                strokeWidth={weight}
              />
            ))
          : null}
      </svg>
    </div>
  );
}
