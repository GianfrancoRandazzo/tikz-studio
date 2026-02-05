import type { PathElement } from '../../models/document';
import { tikzToSvg } from '../../utils/geometry';
import { colorToCss } from '../../utils/colors';

interface PathRendererProps {
  element: PathElement;
  isSelected: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
}

export function PathRenderer({ element, isSelected, onMouseDown }: PathRendererProps) {
  const strokeColor = element.stroke ? colorToCss(element.stroke.color) : 'none';
  const fillColor = element.fill?.color ? colorToCss(element.fill.color) : 'none';

  const strokeWidth = getStrokeWidth(element.stroke?.width);
  const dashArray = getDashArray(element.stroke?.dashPattern);

  // Build SVG path data
  let d = '';
  for (const seg of element.segments) {
    const p = tikzToSvg(seg.point);
    switch (seg.kind) {
      case 'moveto':
        d += `M ${p.x} ${p.y} `;
        break;
      case 'lineto':
        d += `L ${p.x} ${p.y} `;
        break;
      case 'curveto': {
        const c1 = tikzToSvg(seg.control1!);
        const c2 = tikzToSvg(seg.control2!);
        d += `C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p.x} ${p.y} `;
        break;
      }
      case 'arc': {
        // Simplified arc rendering
        d += `L ${p.x} ${p.y} `;
        break;
      }
    }
  }

  // Arrow markers
  const arrowEndId = element.arrowEnd ? `arrow-end-${element.id}` : undefined;
  const arrowStartId = element.arrowStart ? `arrow-start-${element.id}` : undefined;

  return (
    <g>
      {/* Arrow marker definitions */}
      {(arrowEndId || arrowStartId) && (
        <defs>
          {arrowEndId && (
            <marker
              id={arrowEndId}
              markerWidth="10"
              markerHeight="7"
              refX="10"
              refY="3.5"
              orient="auto"
            >
              <polygon
                points="0 0, 10 3.5, 0 7"
                fill={strokeColor}
              />
            </marker>
          )}
          {arrowStartId && (
            <marker
              id={arrowStartId}
              markerWidth="10"
              markerHeight="7"
              refX="0"
              refY="3.5"
              orient="auto"
            >
              <polygon
                points="10 0, 0 3.5, 10 7"
                fill={strokeColor}
              />
            </marker>
          )}
        </defs>
      )}

      {/* Hit area (wider invisible path for easier clicking) */}
      <path
        d={d}
        fill="none"
        stroke="transparent"
        strokeWidth={Math.max(strokeWidth + 10, 12)}
        cursor="move"
        onMouseDown={onMouseDown}
      />

      {/* Visible path */}
      <path
        d={d}
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={dashArray}
        strokeOpacity={element.stroke?.opacity ?? 1}
        fillOpacity={element.fill?.opacity ?? 1}
        strokeLinecap={element.stroke?.lineCap === 'rect' ? 'square' : (element.stroke?.lineCap || 'butt')}
        strokeLinejoin={element.stroke?.lineJoin || 'miter'}
        markerEnd={arrowEndId ? `url(#${arrowEndId})` : undefined}
        markerStart={arrowStartId ? `url(#${arrowStartId})` : undefined}
        pointerEvents="none"
      />

      {/* Selection highlight */}
      {isSelected && (
        <path
          d={d}
          fill="none"
          stroke="#3b82f6"
          strokeWidth={strokeWidth + 4}
          strokeDasharray="6 3"
          pointerEvents="none"
          opacity={0.5}
        />
      )}

      {/* Control points when selected */}
      {isSelected &&
        element.segments.map((seg, i) => {
          const p = tikzToSvg(seg.point);
          return (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={4}
              fill="white"
              stroke="#3b82f6"
              strokeWidth={2}
              cursor="crosshair"
            />
          );
        })}
    </g>
  );
}

function getStrokeWidth(width?: number | string): number {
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
