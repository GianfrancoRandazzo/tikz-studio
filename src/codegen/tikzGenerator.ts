import type {
  TikZDocument,
  TikZElement,
  NodeElement,
  PathElement,
} from '../models/document';
import { colorToTikZ } from '../utils/colors';

export function generateTikZ(doc: TikZDocument): string {
  const lines: string[] = [];
  const libraries = new Set<string>();

  // Collect all elements across layers
  const allElements = doc.layers.flatMap((l) => l.elements);

  // Scan for required libraries
  for (const el of allElements) {
    detectLibraries(el, libraries);
  }

  // Generate preamble comment
  if (libraries.size > 0) {
    lines.push(`% \\usetikzlibrary{${Array.from(libraries).join(', ')}}`);
  }

  // Generate custom colors
  for (const [name, color] of Object.entries(doc.customColors)) {
    if (color.type === 'rgb') {
      lines.push(`% \\definecolor{${name}}{RGB}{${color.r},${color.g},${color.b}}`);
    }
  }

  if (lines.length > 0) lines.push('');

  lines.push('\\begin{tikzpicture}');

  // Generate elements per layer
  for (const layer of doc.layers) {
    if (layer.elements.length === 0) continue;

    for (const el of layer.elements) {
      const code = generateElement(el, 1);
      if (code) lines.push(code);
    }
  }

  lines.push('\\end{tikzpicture}');

  return lines.join('\n');
}

function generateElement(el: TikZElement, indent: number): string {
  const pad = '  '.repeat(indent);

  switch (el.type) {
    case 'node':
      return generateNode(el, pad);
    case 'path':
      return generatePath(el, pad);
    case 'group': {
      const lines = [`${pad}\\begin{scope}`];
      for (const child of el.children) {
        const code = generateElement(child, indent + 1);
        if (code) lines.push(code);
      }
      lines.push(`${pad}\\end{scope}`);
      return lines.join('\n');
    }
    default:
      return '';
  }
}

function generateNode(el: NodeElement, pad: string): string {
  const options: string[] = [];

  // Shape
  if (el.shape !== 'coordinate') {
    options.push(el.shape);
  }

  // Stroke
  if (el.stroke) {
    const drawColor = colorToTikZ(el.stroke.color);
    if (drawColor !== 'none') {
      options.push(drawColor === 'black' ? 'draw' : `draw=${drawColor}`);
    }

    // Width
    if (typeof el.stroke.width === 'string' && el.stroke.width !== 'thin') {
      options.push(el.stroke.width);
    } else if (typeof el.stroke.width === 'number') {
      options.push(`line width=${el.stroke.width}pt`);
    }

    // Dash
    if (el.stroke.dashPattern && el.stroke.dashPattern !== 'solid') {
      options.push(el.stroke.dashPattern);
    }
  }

  // Fill
  if (el.fill?.color && colorToTikZ(el.fill.color) !== 'none') {
    const fillColor = colorToTikZ(el.fill.color);
    options.push(fillColor === 'white' ? 'fill=white' : `fill=${fillColor}`);
    if (el.fill.opacity !== undefined && el.fill.opacity < 1) {
      options.push(`fill opacity=${el.fill.opacity}`);
    }
  }

  // Size
  if (el.shape !== 'coordinate') {
    if (el.shape === 'circle') {
      options.push(`minimum size=${formatDim(Math.max(el.minimumWidth, el.minimumHeight))}`);
    } else {
      if (el.minimumWidth > 0) options.push(`minimum width=${formatDim(el.minimumWidth)}`);
      if (el.minimumHeight > 0) options.push(`minimum height=${formatDim(el.minimumHeight)}`);
    }
  }

  // Corner radius
  if (el.cornerRadius && el.cornerRadius > 0) {
    options.push(`rounded corners=${formatDim(el.cornerRadius)}`);
  }

  // Inner sep
  if (el.innerSep !== undefined && el.innerSep !== 0.33) {
    options.push(`inner sep=${formatDim(el.innerSep)}`);
  }

  // Rotation
  if (el.rotation) {
    options.push(`rotate=${el.rotation}`);
  }

  // Font
  if (el.font) {
    const fontParts: string[] = [];
    if (el.font.size && el.font.size !== '\\normalsize') fontParts.push(el.font.size);
    if (el.font.bold) fontParts.push('\\bfseries');
    if (el.font.italic) fontParts.push('\\itshape');
    if (fontParts.length > 0) options.push(`font=${fontParts.join('')}`);
  }

  // Text color
  if (el.textColor) {
    const tc = colorToTikZ(el.textColor);
    if (tc !== 'black') options.push(`text=${tc}`);
  }

  // Build the node command
  const optStr = options.length > 0 ? `[${options.join(', ')}]` : '';
  const nameStr = el.name ? ` (${el.name})` : '';
  const posStr = ` at (${fmtNum(el.position.x)},${fmtNum(el.position.y)})`;
  const labelStr = el.label ? `{${el.label}}` : '{}';

  return `${pad}\\node${optStr}${nameStr}${posStr} ${labelStr};`;
}

function generatePath(el: PathElement, pad: string): string {
  const options: string[] = [];

  // Stroke
  if (el.stroke) {
    const drawColor = colorToTikZ(el.stroke.color);
    if (drawColor !== 'black') {
      options.push(`${drawColor}`);
    }

    if (typeof el.stroke.width === 'string' && el.stroke.width !== 'thin') {
      options.push(el.stroke.width);
    }

    if (el.stroke.dashPattern && el.stroke.dashPattern !== 'solid') {
      options.push(el.stroke.dashPattern);
    }
  }

  // Arrows
  const arrowStr = formatArrows(el.arrowStart, el.arrowEnd);
  if (arrowStr) options.push(arrowStr);

  // Fill
  if (el.fill?.color && colorToTikZ(el.fill.color) !== 'none') {
    options.push(`fill=${colorToTikZ(el.fill.color)}`);
  }

  const optStr = options.length > 0 ? `[${options.join(', ')}]` : '';
  const command = `\\${el.command}`;

  // Build path segments
  const parts: string[] = [];
  for (let i = 0; i < el.segments.length; i++) {
    const seg = el.segments[i];
    switch (seg.kind) {
      case 'moveto':
        parts.push(`(${fmtNum(seg.point.x)},${fmtNum(seg.point.y)})`);
        break;
      case 'lineto':
        parts.push(`-- (${fmtNum(seg.point.x)},${fmtNum(seg.point.y)})`);
        break;
      case 'curveto':
        parts.push(
          `.. controls (${fmtNum(seg.control1!.x)},${fmtNum(seg.control1!.y)}) and (${fmtNum(
            seg.control2!.x
          )},${fmtNum(seg.control2!.y)}) .. (${fmtNum(seg.point.x)},${fmtNum(seg.point.y)})`
        );
        break;
    }
  }

  return `${pad}${command}${optStr} ${parts.join(' ')};`;
}

function formatArrows(
  start?: { kind: string } | null,
  end?: { kind: string } | null
): string | null {
  if (!start && !end) return null;

  const s = start ? start.kind : '';
  const e = end ? end.kind : '';

  if (s || e) {
    return `${s}-${e}`;
  }
  return null;
}

function formatDim(val: number): string {
  if (val === Math.round(val)) return `${val}cm`;
  return `${fmtNum(val)}cm`;
}

function fmtNum(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  if (rounded === Math.round(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

function detectLibraries(el: TikZElement, libs: Set<string>): void {
  if (el.type === 'node') {
    const geo = ['ellipse', 'diamond', 'regular polygon', 'star', 'trapezium'];
    if (geo.includes(el.shape)) libs.add('shapes.geometric');
  }

  if (el.type === 'path') {
    if (el.arrowStart || el.arrowEnd) libs.add('arrows.meta');
  }

  if (el.type === 'group') {
    for (const child of el.children) {
      detectLibraries(child, libs);
    }
  }
}
