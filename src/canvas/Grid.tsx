import type { ReactElement } from 'react';
import { TIKZ_SCALE } from '../utils/geometry';

interface GridProps {
  zoom: number;
  panX: number;
  panY: number;
  width: number;
  height: number;
  gridSpacing: number;
}

export function Grid({ zoom, panX, panY, width, height, gridSpacing }: GridProps) {
  const step = gridSpacing * TIKZ_SCALE * zoom;

  // Don't render grid if too dense or too sparse
  if (step < 10 || step > 1000) return null;

  const offsetX = panX % step;
  const offsetY = panY % step;

  const minorStep = step / 4;
  const showMinor = minorStep >= 8;

  const lines: ReactElement[] = [];

  // Minor grid lines
  if (showMinor) {
    const minorOffsetX = panX % minorStep;
    const minorOffsetY = panY % minorStep;
    for (let x = minorOffsetX; x < width; x += minorStep) {
      lines.push(
        <line
          key={`mv-${x}`}
          x1={x} y1={0} x2={x} y2={height}
          stroke="#e5e7eb" strokeWidth={0.5}
        />
      );
    }
    for (let y = minorOffsetY; y < height; y += minorStep) {
      lines.push(
        <line
          key={`mh-${y}`}
          x1={0} y1={y} x2={width} y2={y}
          stroke="#e5e7eb" strokeWidth={0.5}
        />
      );
    }
  }

  // Major grid lines
  for (let x = offsetX; x < width; x += step) {
    lines.push(
      <line
        key={`v-${x}`}
        x1={x} y1={0} x2={x} y2={height}
        stroke="#d1d5db" strokeWidth={1}
      />
    );
  }
  for (let y = offsetY; y < height; y += step) {
    lines.push(
      <line
        key={`h-${y}`}
        x1={0} y1={y} x2={width} y2={y}
        stroke="#d1d5db" strokeWidth={1}
      />
    );
  }

  // Origin axes
  const originX = panX;
  const originY = panY;
  if (originX >= 0 && originX <= width) {
    lines.push(
      <line
        key="origin-v"
        x1={originX} y1={0} x2={originX} y2={height}
        stroke="#9ca3af" strokeWidth={1.5}
      />
    );
  }
  if (originY >= 0 && originY <= height) {
    lines.push(
      <line
        key="origin-h"
        x1={0} y1={originY} x2={width} y2={originY}
        stroke="#9ca3af" strokeWidth={1.5}
      />
    );
  }

  return <g className="grid">{lines}</g>;
}
