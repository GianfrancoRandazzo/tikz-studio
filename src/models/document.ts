export type TikZUnit = 'cm' | 'mm' | 'pt' | 'in' | 'em' | 'ex';

export interface Point {
  x: number;
  y: number;
}

export interface Color {
  type: 'named' | 'rgb' | 'mix';
  name?: string;
  r?: number;
  g?: number;
  b?: number;
  mixExpr?: string;
}

export interface StrokeStyle {
  color: Color;
  width: number | 'ultra thin' | 'very thin' | 'thin' | 'semithick' | 'thick' | 'very thick' | 'ultra thick';
  dashPattern: 'solid' | 'dashed' | 'dotted' | 'dash dot' | 'dash dot dot';
  opacity: number;
  lineCap: 'butt' | 'round' | 'rect';
  lineJoin: 'miter' | 'round' | 'bevel';
}

export interface FillStyle {
  color?: Color;
  opacity?: number;
  pattern?: { name: string; color?: Color };
}

export interface FontStyle {
  size: '\\tiny' | '\\scriptsize' | '\\footnotesize' | '\\small'
    | '\\normalsize' | '\\large' | '\\Large' | '\\LARGE'
    | '\\huge' | '\\Huge';
  bold: boolean;
  italic: boolean;
  family: 'rmfamily' | 'sffamily' | 'ttfamily';
  smallCaps: boolean;
}

export interface ArrowTip {
  kind: string;
  open: boolean;
  reversed: boolean;
  length?: number;
  width?: number;
}

export type ToolType =
  | 'select'
  | 'pan'
  | 'rectangle'
  | 'ellipse'
  | 'polygon'
  | 'line'
  | 'curve'
  | 'arc'
  | 'text'
  | 'plot'
  | 'freehand'
  | 'measure';

// --- Elements ---

export interface BaseElement {
  id: string;
  type: string;
  rotation?: number;
}

export interface NodeElement extends BaseElement {
  type: 'node';
  name?: string;
  shape: 'rectangle' | 'circle' | 'ellipse' | 'diamond' | 'regular polygon' | 'star' | 'coordinate';
  position: Point;
  anchor: string;
  label: string;
  minimumWidth: number;
  minimumHeight: number;
  innerSep: number;
  cornerRadius?: number;
  stroke?: StrokeStyle;
  fill?: FillStyle;
  font?: Partial<FontStyle>;
  textColor?: Color;
  shapeOptions?: Record<string, unknown>;
}

export interface PathSegment {
  kind: 'moveto' | 'lineto' | 'curveto' | 'arc';
  point: Point;
  control1?: Point;
  control2?: Point;
  startAngle?: number;
  endAngle?: number;
  radius?: number;
}

export interface PathElement extends BaseElement {
  type: 'path';
  command: 'draw' | 'fill' | 'filldraw' | 'path' | 'clip';
  segments: PathSegment[];
  stroke?: StrokeStyle;
  fill?: FillStyle;
  arrowStart?: ArrowTip;
  arrowEnd?: ArrowTip;
}

export interface GroupElement extends BaseElement {
  type: 'group';
  children: TikZElement[];
  transform?: { translate?: Point; rotate?: number; scale?: number };
}

export type TikZElement = NodeElement | PathElement | GroupElement;

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  elements: TikZElement[];
}

export interface TikZDocument {
  version: number;
  metadata: { title?: string; author?: string };
  settings: {
    defaultUnit: TikZUnit;
    gridSpacing: number;
    snapToGrid: boolean;
    snapIncrement: number;
  };
  namedStyles: Record<string, Record<string, unknown>>;
  customColors: Record<string, Color>;
  layers: Layer[];
}

// --- Defaults ---

export const DEFAULT_STROKE: StrokeStyle = {
  color: { type: 'named', name: 'black' },
  width: 'thin',
  dashPattern: 'solid',
  opacity: 1,
  lineCap: 'butt',
  lineJoin: 'miter',
};

export const DEFAULT_FILL: FillStyle = {
  color: { type: 'named', name: 'none' },
  opacity: 1,
};

export const DEFAULT_FONT: FontStyle = {
  size: '\\normalsize',
  bold: false,
  italic: false,
  family: 'rmfamily',
  smallCaps: false,
};

export function createDefaultDocument(): TikZDocument {
  return {
    version: 1,
    metadata: {},
    settings: {
      defaultUnit: 'cm',
      gridSpacing: 1,
      snapToGrid: true,
      snapIncrement: 0.25,
    },
    namedStyles: {},
    customColors: {},
    layers: [
      {
        id: 'main',
        name: 'Main',
        visible: true,
        locked: false,
        opacity: 1,
        elements: [],
      },
    ],
  };
}
