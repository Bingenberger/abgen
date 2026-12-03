import {
  SquareIcon,
  RectangleIcon,
  CircleIcon,
  LineSegmentIcon,
  ArrowRightIcon,
  BezierCurveIcon,
  DiamondIcon,
  PolygonIcon,
  StarIcon,
  TriangleIcon,
  CircleHalfIcon,
  GridFourIcon,
  CirclesFourIcon,
  DotsNineIcon,
  HexagonIcon,
  OctagonIcon,
} from '@phosphor-icons/react';
import type { ShapeItem, TaskKind, GridItem } from '@abgen/model';
import type { ReactElement } from 'react';

export const SHAPE_KINDS: { kind: ShapeItem['kind']; label: string; icon: ReactElement }[] = [
  { kind: 'rect', label: 'Rechteck', icon: <RectangleIcon /> },
  { kind: 'roundRect', label: 'Abgerundetes Rechteck', icon: <SquareIcon /> },
  { kind: 'ellipse', label: 'Ellipse / Kreis', icon: <CircleIcon /> },
  { kind: 'line', label: 'Linie', icon: <LineSegmentIcon /> },
  { kind: 'arrow', label: 'Pfeil', icon: <ArrowRightIcon /> },
  { kind: 'arc', label: 'Bogen', icon: <BezierCurveIcon /> },
  { kind: 'diamond', label: 'Raute', icon: <DiamondIcon /> },
  { kind: 'polygon', label: 'Vieleck', icon: <PolygonIcon /> },
  { kind: 'star', label: 'Stern', icon: <StarIcon /> },
  { kind: 'pyramid', label: 'Dreieck', icon: <TriangleIcon /> },
  { kind: 'fractionCircle', label: 'Bruchkreis', icon: <CircleHalfIcon /> },
];
export const GRID_DISPLAYS: { display: GridItem['display']; label: string; icon: ReactElement }[] =
  [
    { display: 'squares', label: 'Karos', icon: <GridFourIcon /> },
    { display: 'circles', label: 'Kreise', icon: <CirclesFourIcon /> },
    { display: 'octagons', label: 'Achtecke', icon: <OctagonIcon /> },
    { display: 'dots', label: 'Punkte', icon: <DotsNineIcon /> },
    { display: 'iso', label: 'Isometrisch', icon: <HexagonIcon /> },
  ];
export const TASK_CATEGORIES: { label: string; kinds: TaskKind[] }[] = [
  {
    label: 'Rechnen',
    kinds: [
      'operations',
      'writtenMethod',
      'partialWrittenMethod',
      'decomposition',
      'comparison',
      'wordProblem',
    ],
  },
  {
    label: 'Rechenmuster',
    kinds: [
      'numberWall',
      'numberHouse',
      'numberTriangle',
      'arrowChain',
      'numberChain',
      'arithmeticTable',
      'magicSquare',
      'operatorWheel',
      'calcWheel',
      'multiplicationGrid',
      'discoveryPacket',
    ],
  },
  {
    label: 'Zahlen entdecken',
    kinds: [
      'tenFrame',
      'twentyFrame',
      'hundredFrame',
      'hundredChart',
      'numberLine',
      'calcLine',
      'abacus',
      'placeValueTable',
      'baseTenBlocks',
    ],
  },
  { label: 'Alltag & Geometrie', kinds: ['clock', 'money', 'geoboard', 'gridPattern'] },
  {
    label: 'Sprache & Wissen',
    kinds: [
      'trueFalse',
      'multipleChoice',
      'matching',
      'crossword',
      'syllablePuzzle',
      'phonicsTable',
      'readColor',
      'syllableCarpet',
      'sentencePuzzle',
      'gapWords',
      'abcOrder',
      'pictureWrite',
      'wordPictureMatch',
    ],
  },
];
