import type { Color } from '../models/document';

const NAMED_COLORS: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#00ff00',
  blue: '#0000ff',
  cyan: '#00ffff',
  magenta: '#ff00ff',
  yellow: '#ffff00',
  orange: '#ff8000',
  purple: '#800080',
  pink: '#ffc0cb',
  brown: '#a52a2a',
  gray: '#808080',
  darkgray: '#404040',
  lightgray: '#c0c0c0',
  lime: '#bfff00',
  olive: '#808000',
  teal: '#008080',
  violet: '#8000ff',
  none: 'none',
};

export function colorToCss(color: Color): string {
  if (color.type === 'named') {
    return NAMED_COLORS[color.name || 'black'] || color.name || '#000000';
  }
  if (color.type === 'rgb') {
    return `rgb(${color.r ?? 0}, ${color.g ?? 0}, ${color.b ?? 0})`;
  }
  // Mix expressions - approximate for canvas preview
  return '#000000';
}

export function cssToColor(hex: string): Color {
  if (hex === 'none') return { type: 'named', name: 'none' };

  // Check named colors
  for (const [name, value] of Object.entries(NAMED_COLORS)) {
    if (value.toLowerCase() === hex.toLowerCase()) {
      return { type: 'named', name };
    }
  }

  // Parse hex to RGB
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return { type: 'rgb', r, g, b };
}

export function colorToTikZ(color: Color): string {
  if (color.type === 'named') return color.name || 'black';
  if (color.type === 'rgb') {
    return `{rgb,255:red,${color.r};green,${color.g};blue,${color.b}}`;
  }
  if (color.type === 'mix') return color.mixExpr || 'black';
  return 'black';
}

export { NAMED_COLORS };
