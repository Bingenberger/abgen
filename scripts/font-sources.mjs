/**
 * Bezugsquellen der Allowlist-Schriften (Anhang B). Nur freie Lizenzen; jede
 * Quelle liefert die Lizenzdatei mit, die neben die Schrift gelegt wird.
 *
 * `files`: Zieldateiname (print) → URL der TTF/OTF-Datei.
 * `woff2`: Zieldateiname → URL, falls die Quelle WOFF2 direkt anbietet;
 *          sonst wird WOFF2 lokal aus der print-Datei erzeugt.
 */
const GF = 'https://raw.githubusercontent.com/google/fonts/main/ofl';
const AVELA =
  'https://raw.githubusercontent.com/christianurff/avela/d06ef93288526fec89d18440ecc7f77906001e13';
const AVELA_BUCH = ['Regular', 'Bold', 'Italic', 'BoldItalic'];
const OD = 'https://raw.githubusercontent.com/antijingoist/opendyslexic/master';

const googleFont = (dir, files, license = 'OFL.txt') => ({
  license: { name: license, url: `${GF}/${dir}/OFL.txt` },
  files: Object.fromEntries(
    files.map((file) => [file, `${GF}/${dir}/${encodeURIComponent(file)}`]),
  ),
});

export const FONT_SOURCES = {
  grundschrift: {
    license: {
      name: 'LICENSE.txt',
      url: 'https://raw.githubusercontent.com/christianurff/grundschrift/0545c85000d24fef9eb939832dc8427afad8ad5d/LICENSE.md',
    },
    files: {
      'Grundschrift-Regular.otf':
        'https://raw.githubusercontent.com/christianurff/grundschrift/0545c85000d24fef9eb939832dc8427afad8ad5d/Grundschrift-Regular.otf',
    },
  },
  'playwrite-de-va': {
    ...googleFont('playwritedeva', ['PlaywriteDEVA[wght].ttf']),
    extra: googleFont('playwritedevaguides', ['PlaywriteDEVAGuides-Regular.ttf']),
  },
  'playwrite-de-la': googleFont('playwritedela', ['PlaywriteDELA[wght].ttf']),
  'playwrite-de-sas': googleFont('playwritedesas', ['PlaywriteDESAS[wght].ttf']),
  'playwrite-de-grund': googleFont('playwritedegrund', ['PlaywriteDEGrund[wght].ttf']),
  'playwrite-at': googleFont('playwriteat', [
    'PlaywriteAT[wght].ttf',
    'PlaywriteAT-Italic[wght].ttf',
  ]),
  andika: googleFont('andika', [
    'Andika-Regular.ttf',
    'Andika-Bold.ttf',
    'Andika-Italic.ttf',
    'Andika-BoldItalic.ttf',
  ]),
  atkinson: googleFont('atkinsonhyperlegible', [
    'AtkinsonHyperlegible-Regular.ttf',
    'AtkinsonHyperlegible-Bold.ttf',
    'AtkinsonHyperlegible-Italic.ttf',
    'AtkinsonHyperlegible-BoldItalic.ttf',
  ]),
  // Release v1.0.0; nur Avela Buch (OFL). Text, Rechnen und Übungsschriften stehen unter CC BY.
  'avela-buch': {
    license: { name: 'OFL.txt', url: `${AVELA}/licenses/OFL-1.1-Avela-Buch.txt` },
    files: Object.fromEntries(
      AVELA_BUCH.map((style) => [
        `AvelaBuch-${style}.ttf`,
        `${AVELA}/fonts/ttf/AvelaBuch-${style}.ttf`,
      ]),
    ),
    woff2: Object.fromEntries(
      AVELA_BUCH.map((style) => [
        `AvelaBuch-${style}.woff2`,
        `${AVELA}/web/AvelaBuch-${style}.woff2`,
      ]),
    ),
  },
  abeezee: googleFont('abeezee', ['ABeeZee-Regular.ttf', 'ABeeZee-Italic.ttf']),
  opendyslexic: {
    license: { name: 'OFL.txt', url: `${OD}/OFL.txt` },
    files: {
      'OpenDyslexic-Regular.otf': `${OD}/compiled/OpenDyslexic-Regular.otf`,
      'OpenDyslexic-Bold.otf': `${OD}/compiled/OpenDyslexic-Bold.otf`,
      'OpenDyslexic-Italic.otf': `${OD}/compiled/OpenDyslexic-Italic.otf`,
      'OpenDyslexic-BoldItalic.otf': `${OD}/compiled/OpenDyslexic-BoldItalic.otf`,
    },
    woff2: {
      'OpenDyslexic-Regular.woff2': `${OD}/compiled/OpenDyslexic-Regular.woff2`,
      'OpenDyslexic-Bold.woff2': `${OD}/compiled/OpenDyslexic-Bold.woff2`,
      'OpenDyslexic-Italic.woff2': `${OD}/compiled/OpenDyslexic-Italic.woff2`,
      'OpenDyslexic-BoldItalic.woff2': `${OD}/compiled/OpenDyslexic-BoldItalic.woff2`,
    },
  },
};

/**
 * Schriften ohne automatische Quelle (Anhang D): Lizenz an der Originalquelle
 * prüfen bzw. Datei vom Auftraggeber erhalten.
 */
export const MANUAL_FONTS = {
  'gruschudru-basic': 'Datei und OFL.txt stellt der Auftraggeber bereit',
  'fibel-nord':
    'https://www.peter-wiegel.de/Fonts/FibelNordTT.zip (eingebunden; Zuordnung siehe assets/fonts/fibel-nord/SOURCE.txt)',
};
