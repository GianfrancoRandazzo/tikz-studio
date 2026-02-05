import type { NodeElement } from '../../models/document';
import { tikzToSvg, TIKZ_SCALE } from '../../utils/geometry';
import { colorToCss } from '../../utils/colors';

interface NodeRendererProps {
  element: NodeElement;
  isSelected: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
}

export function NodeRenderer({ element, isSelected, onMouseDown }: NodeRendererProps) {
  const svgPos = tikzToSvg(element.position);
  const w = element.minimumWidth * TIKZ_SCALE;
  const h = element.minimumHeight * TIKZ_SCALE;

  const strokeColor = element.stroke ? colorToCss(element.stroke.color) : 'none';
  const fillColor = element.fill?.color ? colorToCss(element.fill.color) : 'none';
  const strokeWidth = getStrokeWidth(element.stroke?.width ?? 'thin');
  const dashArray = getDashArray(element.stroke?.dashPattern);

  const rotation = element.rotation || 0;

  const shapeProps = {
    stroke: strokeColor,
    fill: fillColor,
    strokeWidth,
    strokeDasharray: dashArray,
    strokeOpacity: element.stroke?.opacity ?? 1,
    fillOpacity: element.fill?.opacity ?? 1,
    cursor: 'move',
    onMouseDown,
  };

  let shape: React.ReactElement;

  switch (element.shape) {
    case 'circle':
      shape = (
        <circle
          cx={svgPos.x}
          cy={svgPos.y}
          r={Math.max(w, h) / 2}
          {...shapeProps}
        />
      );
      break;

    case 'ellipse':
      shape = (
        <ellipse
          cx={svgPos.x}
          cy={svgPos.y}
          rx={w / 2}
          ry={h / 2}
          {...shapeProps}
        />
      );
      break;

    case 'diamond':
      shape = (
        <polygon
          points={`${svgPos.x},${svgPos.y - h / 2} ${svgPos.x + w / 2},${svgPos.y} ${svgPos.x},${svgPos.y + h / 2} ${svgPos.x - w / 2},${svgPos.y}`}
          {...shapeProps}
        />
      );
      break;

    case 'coordinate':
      // Invisible node, just renders text
      shape = <g />;
      break;

    case 'rectangle':
    default:
      shape = (
        <rect
          x={svgPos.x - w / 2}
          y={svgPos.y - h / 2}
          width={w}
          height={h}
          rx={element.cornerRadius ? element.cornerRadius * TIKZ_SCALE : 0}
          {...shapeProps}
        />
      );
      break;
  }

  // Selection highlight
  const selectionRect = isSelected ? (
    <rect
      x={svgPos.x - w / 2 - 4}
      y={svgPos.y - h / 2 - 4}
      width={w + 8}
      height={h + 8}
      fill="none"
      stroke="#3b82f6"
      strokeWidth={2}
      strokeDasharray="6 3"
      pointerEvents="none"
    />
  ) : null;

  // Label text
  const labelEl = element.label ? (
    <text
      x={svgPos.x}
      y={svgPos.y}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={getFontSize(element.font?.size)}
      fontWeight={element.font?.bold ? 'bold' : 'normal'}
      fontStyle={element.font?.italic ? 'italic' : 'normal'}
      fill={element.textColor ? colorToCss(element.textColor) : '#000'}
      pointerEvents="none"
    >
      {element.label}
    </text>
  ) : null;

  return (
    <g transform={rotation ? `rotate(${rotation} ${svgPos.x} ${svgPos.y})` : undefined}>
      {shape}
      {labelEl}
      {selectionRect}
    </g>
  );
}

function getStrokeWidth(width: number | string): number {
  if (typeof width === 'number') return width;
  const map: Record<string, number> = {
    'ultra thin': 0.1,
    'very thin': 0.2,
    'thin': 0.4,
    'semithick': 0.6,
    'thick': 0.8,
    'very thick': 1.2,
    'ultra thick': 1.6,
  };
  return map[width as string] ?? 0.4;
}

function getDashArray(pattern?: string): string | undefined {
  const map: Record<string, string> = {
    solid: '',
    dashed: '6 4',
    dotted: '2 3',
    'dash dot': '6 3 2 3',
    'dash dot dot': '6 3 2 3 2 3',
  };
  if (!pattern || pattern === 'solid') return undefined;
  return map[pattern] || undefined;
}

function getFontSize(size?: string): number {
  const map: Record<string, number> = {
    '\\tiny': 8,
    '\\scriptsize': 10,
    '\\footnotesize': 11,
    '\\small': 12,
    '\\normalsize': 14,
    '\\large': 16,
    '\\Large': 19,
    '\\LARGE': 22,
    '\\huge': 26,
    '\\Huge': 30,
  };
  return map[size || '\\normalsize'] || 14;
}
