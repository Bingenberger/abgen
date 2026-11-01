import {
  TextAlignLeftIcon,
  TextAlignCenterIcon,
  TextAlignRightIcon,
  TextAlignJustifyIcon,
  AlignTopSimpleIcon,
  AlignCenterVerticalSimpleIcon,
  AlignBottomSimpleIcon,
  ProhibitIcon,
  SquareIcon,
  RectangleIcon,
  RectangleDashedIcon,
  LineSegmentIcon,
  PaintBucketIcon,
  GridFourIcon,
  DotsNineIcon,
  HashIcon,
  PencilSimpleIcon,
  SparkleIcon,
  PlusIcon,
  MinusIcon,
  XIcon,
  DivideIcon,
  ShuffleIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  CircleIcon,
  ChartBarIcon,
  ChartBarHorizontalIcon,
  ChartPieIcon,
  ChatCircleIcon,
  CloudIcon,
  StarIcon,
  UsersIcon,
  ScissorsIcon,
  PaintBrushIcon,
  BookOpenIcon,
  SpeakerHighIcon,
  LightbulbIcon,
  CheckSquareIcon,
  DesktopIcon,
  PenIcon,
  ClipboardIcon,
  LockIcon,
  LinkIcon,
} from '@phosphor-icons/react';
import type { Icon } from '@phosphor-icons/react';

/** Icons describe the option itself; labels stay visible to avoid guessing meanings. */
export function propertyIcon(label: string, value: string) {
  if (label === 'Niveau' && value === 'none') return <UsersIcon />;
  if (!value || value === 'none') return <ProhibitIcon />;
  if (label === 'Ausrichtung' && ['portrait', 'landscape'].includes(value))
    return (
      <RectangleIcon style={{ transform: value === 'portrait' ? 'rotate(90deg)' : undefined }} />
    );
  if (label === 'Ausrichtung') {
    const icons = {
      left: TextAlignLeftIcon,
      center: TextAlignCenterIcon,
      right: TextAlignRightIcon,
      justify: TextAlignJustifyIcon,
    };
    const Glyph = icons[value as keyof typeof icons];
    return Glyph ? <Glyph /> : null;
  }
  if (label === 'Senkrecht') {
    const Glyph = {
      top: AlignTopSimpleIcon,
      middle: AlignCenterVerticalSimpleIcon,
      bottom: AlignBottomSimpleIcon,
    }[value];
    return Glyph ? <Glyph /> : null;
  }
  if (label === 'Linienart') return <span className={`line-choice line-choice-${value}`} />;
  if (label === 'Niveau' && ['basic', 'standard', 'advanced'].includes(value))
    return (
      <span className="level-choice">
        {Array.from({ length: { basic: 1, standard: 2, advanced: 3 }[value] ?? 1 }, (_, index) => (
          <StarIcon key={index} weight="fill" />
        ))}
      </span>
    );
  const icons: Record<string, Icon> = {
    generated: SparkleIcon,
    manual: PencilSimpleIcon,
    add: PlusIcon,
    sub: MinusIcon,
    mul: XIcon,
    div: DivideIcon,
    mixed: ShuffleIcon,
    random: ShuffleIcon,
    forward: ArrowRightIcon,
    backward: ArrowLeftIcon,
    speech: ChatCircleIcon,
    thought: CloudIcon,
    solid: PaintBucketIcon,
    pattern: HashIcon,
    grid: GridFourIcon,
    hatch: LineSegmentIcon,
    cross: HashIcon,
    dots: DotsNineIcon,
    box: SquareIcon,
    roundBox: RectangleIcon,
    dashed: RectangleDashedIcon,
    line: LineSegmentIcon,
    single: LineSegmentIcon,
    double: TextAlignJustifyIcon,
    arrow: ArrowRightIcon,
    dot: CircleIcon,
    column: ChartBarIcon,
    bar: ChartBarHorizontalIcon,
    pie: ChartPieIcon,
    cut: ScissorsIcon,
    glue: ClipboardIcon,
    paint: PaintBrushIcon,
    read: BookOpenIcon,
    write: PenIcon,
    listen: SpeakerHighIcon,
    speak: ChatCircleIcon,
    partner: UsersIcon,
    group: UsersIcon,
    think: LightbulbIcon,
    check: CheckSquareIcon,
    computer: DesktopIcon,
    confirm: LockIcon,
    open: LinkIcon,
    allowlist: CheckSquareIcon,
  };
  if ((label === 'Anfang' || label === 'Ende') && value === 'none') return <LineSegmentIcon />;
  const Glyph = icons[value];
  if (Glyph) return <Glyph />;
  if (/^[1-9]\d*$/.test(value)) return <span className="number-choice">{value}</span>;
  return null;
}
