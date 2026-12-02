/**
 * Selbst gezeichnete Piktogramme im Tabler-Raster (24 × 24, nur Linien, runde
 * Enden) – für Symbole, die Tabler nicht passend hat.
 */

/** Kreis als zwei Bögen, wie Tabler ihn schreibt. */
const circle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy}m-${r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0`;

/** Ein Stift: Schaft, Spitze, Rand der Spitze. */
const pencil = (x: number) => `M${x} 21v-12l1.5 -4l1.5 4v12 M${x} 9h3`;

export const OWN_PATHS = {
  // Sitzkreis: sechs Köpfe rund um die Mitte.
  circleTime: [
    circle(12, 12, 3),
    ...(
      [
        [19, 12],
        [15.5, 18.06],
        [8.5, 18.06],
        [5, 12],
        [8.5, 5.94],
        [15.5, 5.94],
      ] as const
    ).map(([x, y]) => circle(x, y, 1.6)),
  ].join(' '),
  // Klebestift mit Kappe und Banderole.
  glue: 'M9 10h6v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z M10 10v-4a2 2 0 0 1 4 0v4 M9 14h6',
  // Ein Wort, von Hand eingekreist (Schlaufe läuft leicht über).
  encircle:
    'M5 9c2 -3 6 -4 10 -3.5s6 3 5.5 6s-4 6 -9 6s-8 -2.5 -8 -5.5c0 -1.5 1 -3 2.5 -4 M9 11h6 M9 14h4',
  // Drei Buntstifte nebeneinander.
  pencils: [pencil(5), pencil(10.5), pencil(16)].join(' '),
} as const;
