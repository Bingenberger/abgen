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
  // Sitzkreis: drei Kinder (Kopf und Schultern) hinter einem Kreis auf dem Boden.
  circleTime: [
    'M4 18a8 3 0 1 0 16 0a8 3 0 1 0 -16 0',
    circle(12, 6, 2),
    'M9 13a3 3 0 0 1 6 0',
    circle(4, 10, 1.6),
    'M1.8 15a2.2 2.2 0 0 1 4.4 0',
    circle(20, 10, 1.6),
    'M17.8 15a2.2 2.2 0 0 1 4.4 0',
  ].join(' '),
  // Klebestift mit Kappe und Banderole.
  glue: 'M9 10h6v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z M10 10v-4a2 2 0 0 1 4 0v4 M9 14h6',
  // Ein Stift zieht gerade eine Schlaufe um ein Wort.
  encircle:
    'M6 14h6 M16 10.5c-1.8 -1 -3.8 -1.5 -6 -1.5c-4.5 0 -8 2.2 -8 5s3.5 5 8 5s7.5 -1.8 8 -4.5 ' +
    'M18 14.5l-1 -3.2l3.2 -7.3a1.4 1.4 0 0 1 2.4 1l-3.2 7.3z M17 11.3l2.6 1.2',
  // Drei Buntstifte nebeneinander.
  pencils: [pencil(5), pencil(10.5), pencil(16)].join(' '),
} as const;
