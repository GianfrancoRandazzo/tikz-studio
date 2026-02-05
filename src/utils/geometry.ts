import type { Point } from '../models/document';

// 1 TikZ cm = 100 SVG units
export const TIKZ_SCALE = 100;

export function tikzToSvg(p: Point): Point {
  return { x: p.x * TIKZ_SCALE, y: -p.y * TIKZ_SCALE }; // y is inverted (SVG y-down, TikZ y-up)
}

export function svgToTikz(p: Point): Point {
  return { x: p.x / TIKZ_SCALE, y: -p.y / TIKZ_SCALE };
}

export function distance(a: Point, b: Point): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function snapToGrid(value: number, increment: number): number {
  return Math.round(value / increment) * increment;
}

export function snapPointToGrid(p: Point, increment: number): Point {
  return {
    x: snapToGrid(p.x, increment),
    y: snapToGrid(p.y, increment),
  };
}

export function pointInRect(
  p: Point,
  rect: { x: number; y: number; width: number; height: number }
): boolean {
  return (
    p.x >= rect.x &&
    p.x <= rect.x + rect.width &&
    p.y >= rect.y &&
    p.y <= rect.y + rect.height
  );
}
