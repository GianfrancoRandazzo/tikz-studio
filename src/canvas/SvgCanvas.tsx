import { useRef, useState, useCallback, useEffect } from 'react';
import { useDocumentStore } from '../store/documentStore';
import { Grid } from './Grid';
import { NodeRenderer } from './renderers/NodeRenderer';
import { PathRenderer } from './renderers/PathRenderer';
import { svgToTikz, snapPointToGrid } from '../utils/geometry';
import type { Point } from '../models/document';

interface DragState {
  type: 'pan' | 'move' | 'draw-rect' | 'draw-ellipse' | 'draw-line' | 'marquee';
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  startPanX?: number;
  startPanY?: number;
  elementStartPositions?: Map<string, Point>;
}

export function SvgCanvas() {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [drag, setDrag] = useState<DragState | null>(null);

  const {
    document: doc,
    viewport,
    activeTool,
    selectedIds,
    showGrid,
    setViewport,
    zoomTo,
    select,
    addToSelection,
    clearSelection,
    moveElements,
    addRectangle,
    addCircle,
    addEllipse,
    addLine,
    pushHistory,
  } = useDocumentStore();

  // Resize observer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      setSize({ width, height });
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // Center viewport on mount
  useEffect(() => {
    setViewport({
      panX: size.width / 2,
      panY: size.height / 2,
    });
  }, [size.width, size.height, setViewport]);

  // Convert screen coords to TikZ coords
  const screenToTikz = useCallback(
    (screenX: number, screenY: number): Point => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const svgX = (screenX - rect.left - viewport.panX) / viewport.zoom;
      const svgY = (screenY - rect.top - viewport.panY) / viewport.zoom;
      return svgToTikz({ x: svgX, y: svgY });
    },
    [viewport]
  );

  // Hit test: find element at screen position
  const hitTest = useCallback(
    (screenX: number, screenY: number): string | null => {
      const tikzP = screenToTikz(screenX, screenY);
      // Simple AABB hit test - iterate in reverse (top elements first)
      for (const layer of [...doc.layers].reverse()) {
        if (!layer.visible) continue;
        for (const el of [...layer.elements].reverse()) {
          if (el.type === 'node') {
            const hw = el.minimumWidth / 2;
            const hh = el.minimumHeight / 2;
            if (
              tikzP.x >= el.position.x - hw &&
              tikzP.x <= el.position.x + hw &&
              tikzP.y >= el.position.y - hh &&
              tikzP.y <= el.position.y + hh
            ) {
              return el.id;
            }
          } else if (el.type === 'path') {
            // Simple distance-to-segment check
            for (let i = 1; i < el.segments.length; i++) {
              const a = el.segments[i - 1].point;
              const b = el.segments[i].point;
              const dist = pointToSegmentDist(tikzP, a, b);
              if (dist < 0.15) return el.id;
            }
          }
        }
      }
      return null;
    },
    [doc.layers, screenToTikz]
  );

  // Mouse down
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 1 || (e.button === 0 && (activeTool === 'pan' || e.shiftKey && e.altKey))) {
        // Pan
        setDrag({
          type: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          currentX: e.clientX,
          currentY: e.clientY,
          startPanX: viewport.panX,
          startPanY: viewport.panY,
        });
        return;
      }

      if (e.button !== 0) return;

      const tikzP = screenToTikz(e.clientX, e.clientY);
      const snapped = doc.settings.snapToGrid
        ? snapPointToGrid(tikzP, doc.settings.snapIncrement)
        : tikzP;

      switch (activeTool) {
        case 'select': {
          const hitId = hitTest(e.clientX, e.clientY);
          if (hitId) {
            if (e.shiftKey) {
              addToSelection(hitId);
            } else if (!selectedIds.includes(hitId)) {
              select([hitId]);
            }
            // Start move drag
            const positions = new Map<string, Point>();
            const ids = selectedIds.includes(hitId) ? selectedIds : [hitId];
            for (const id of ids) {
              const el = doc.layers.flatMap((l) => l.elements).find((e) => e.id === id);
              if (el && el.type === 'node') {
                positions.set(id, { ...el.position });
              }
            }
            setDrag({
              type: 'move',
              startX: e.clientX,
              startY: e.clientY,
              currentX: e.clientX,
              currentY: e.clientY,
              elementStartPositions: positions,
            });
          } else {
            clearSelection();
            setDrag({
              type: 'marquee',
              startX: e.clientX,
              startY: e.clientY,
              currentX: e.clientX,
              currentY: e.clientY,
            });
          }
          break;
        }

        case 'rectangle':
          setDrag({
            type: 'draw-rect',
            startX: snapped.x,
            startY: snapped.y,
            currentX: snapped.x,
            currentY: snapped.y,
          });
          break;

        case 'ellipse':
          setDrag({
            type: 'draw-ellipse',
            startX: snapped.x,
            startY: snapped.y,
            currentX: snapped.x,
            currentY: snapped.y,
          });
          break;

        case 'line':
          setDrag({
            type: 'draw-line',
            startX: snapped.x,
            startY: snapped.y,
            currentX: snapped.x,
            currentY: snapped.y,
          });
          break;
      }
    },
    [activeTool, viewport, screenToTikz, hitTest, selectedIds, doc, select, addToSelection, clearSelection]
  );

  // Mouse move
  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!drag) return;

      const tikzP = screenToTikz(e.clientX, e.clientY);
      const snapped = doc.settings.snapToGrid
        ? snapPointToGrid(tikzP, doc.settings.snapIncrement)
        : tikzP;

      switch (drag.type) {
        case 'pan':
          setViewport({
            panX: drag.startPanX! + (e.clientX - drag.startX),
            panY: drag.startPanY! + (e.clientY - drag.startY),
          });
          break;

        case 'move': {
          const deltaScreen = {
            x: (e.clientX - drag.startX) / viewport.zoom,
            y: (e.clientY - drag.startY) / viewport.zoom,
          };
          const deltaTikz = svgToTikz(deltaScreen);
          // Adjust: svgToTikz does coordinate flip, we need raw delta
          const rawDelta = {
            x: deltaTikz.x,
            y: -deltaTikz.y, // compensate double flip
          };
          moveElements(selectedIds, rawDelta);
          setDrag({ ...drag, startX: e.clientX, startY: e.clientY });
          break;
        }

        case 'draw-rect':
        case 'draw-ellipse':
        case 'draw-line':
          setDrag({ ...drag, currentX: snapped.x, currentY: snapped.y });
          break;

        case 'marquee':
          setDrag({ ...drag, currentX: e.clientX, currentY: e.clientY });
          break;
      }
    },
    [drag, screenToTikz, viewport, doc.settings, setViewport, moveElements, selectedIds]
  );

  // Mouse up
  const handleMouseUp = useCallback(() => {
    if (!drag) return;

    switch (drag.type) {
      case 'move':
        pushHistory();
        break;

      case 'draw-rect': {
        const w = Math.abs(drag.currentX - drag.startX);
        const h = Math.abs(drag.currentY - drag.startY);
        if (w > 0.05 || h > 0.05) {
          const cx = (drag.startX + drag.currentX) / 2;
          const cy = (drag.startY + drag.currentY) / 2;
          addRectangle({ x: cx, y: cy }, Math.max(w, 0.5), Math.max(h, 0.5));
        }
        break;
      }

      case 'draw-ellipse': {
        const rx = Math.abs(drag.currentX - drag.startX) / 2;
        const ry = Math.abs(drag.currentY - drag.startY) / 2;
        if (rx > 0.025 || ry > 0.025) {
          const cx = (drag.startX + drag.currentX) / 2;
          const cy = (drag.startY + drag.currentY) / 2;
          if (Math.abs(rx - ry) < 0.05) {
            addCircle({ x: cx, y: cy }, Math.max(rx, ry, 0.25));
          } else {
            addEllipse({ x: cx, y: cy }, Math.max(rx, 0.25), Math.max(ry, 0.25));
          }
        }
        break;
      }

      case 'draw-line': {
        const dx = Math.abs(drag.currentX - drag.startX);
        const dy = Math.abs(drag.currentY - drag.startY);
        if (dx > 0.05 || dy > 0.05) {
          addLine(
            { x: drag.startX, y: drag.startY },
            { x: drag.currentX, y: drag.currentY }
          );
        }
        break;
      }
    }

    setDrag(null);
  }, [drag, addRectangle, addCircle, addEllipse, addLine, pushHistory]);

  // Wheel zoom
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      zoomTo(viewport.zoom * delta, e.clientX - rect.left, e.clientY - rect.top);
    },
    [viewport.zoom, zoomTo]
  );

  // Element mouse down handler
  const handleElementMouseDown = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (activeTool !== 'select') return;

      if (e.shiftKey) {
        addToSelection(id);
      } else if (!selectedIds.includes(id)) {
        select([id]);
      }

      const positions = new Map<string, Point>();
      const ids = selectedIds.includes(id) ? selectedIds : [id];
      for (const layerId of doc.layers) {
        for (const el of layerId.elements) {
          if (ids.includes(el.id) && el.type === 'node') {
            positions.set(el.id, { ...el.position });
          }
        }
      }

      setDrag({
        type: 'move',
        startX: e.clientX,
        startY: e.clientY,
        currentX: e.clientX,
        currentY: e.clientY,
        elementStartPositions: positions,
      });
    },
    [activeTool, selectedIds, doc.layers, select, addToSelection]
  );

  // Draw preview ghost shape while dragging
  const renderGhost = () => {
    if (!drag) return null;

    switch (drag.type) {
      case 'draw-rect': {
        const x1 = Math.min(drag.startX, drag.currentX);
        const y1 = Math.min(drag.startY, drag.currentY);
        const w = Math.abs(drag.currentX - drag.startX);
        const h = Math.abs(drag.currentY - drag.startY);
        // Convert to SVG coords
        const svgX = x1 * 100;
        const svgY = -y1 * 100 - h * 100;
        return (
          <rect
            x={svgX}
            y={svgY}
            width={w * 100}
            height={h * 100}
            fill="rgba(59,130,246,0.1)"
            stroke="#3b82f6"
            strokeWidth={1}
            strokeDasharray="4 4"
            pointerEvents="none"
          />
        );
      }

      case 'draw-ellipse': {
        const cx = ((drag.startX + drag.currentX) / 2) * 100;
        const cy = -((drag.startY + drag.currentY) / 2) * 100;
        const rx = (Math.abs(drag.currentX - drag.startX) / 2) * 100;
        const ry = (Math.abs(drag.currentY - drag.startY) / 2) * 100;
        return (
          <ellipse
            cx={cx}
            cy={cy}
            rx={rx}
            ry={ry}
            fill="rgba(59,130,246,0.1)"
            stroke="#3b82f6"
            strokeWidth={1}
            strokeDasharray="4 4"
            pointerEvents="none"
          />
        );
      }

      case 'draw-line': {
        return (
          <line
            x1={drag.startX * 100}
            y1={-drag.startY * 100}
            x2={drag.currentX * 100}
            y2={-drag.currentY * 100}
            stroke="#3b82f6"
            strokeWidth={1}
            strokeDasharray="4 4"
            pointerEvents="none"
          />
        );
      }
    }

    return null;
  };

  // Get cursor for current tool
  const getCursor = () => {
    if (drag?.type === 'pan') return 'grabbing';
    switch (activeTool) {
      case 'pan': return 'grab';
      case 'select': return 'default';
      case 'text': return 'text';
      default: return 'crosshair';
    }
  };

  return (
    <div ref={containerRef} className="flex-1 bg-white overflow-hidden relative">
      <svg
        ref={svgRef}
        width={size.width}
        height={size.height}
        style={{ cursor: getCursor() }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        {/* Grid layer */}
        {showGrid && (
          <Grid
            zoom={viewport.zoom}
            panX={viewport.panX}
            panY={viewport.panY}
            width={size.width}
            height={size.height}
            gridSpacing={doc.settings.gridSpacing}
          />
        )}

        {/* Content layer - transform for pan/zoom */}
        <g transform={`translate(${viewport.panX}, ${viewport.panY}) scale(${viewport.zoom})`}>
          {/* Render elements */}
          {doc.layers
            .filter((l) => l.visible)
            .flatMap((layer) =>
              layer.elements.map((el) => {
                const isSelected = selectedIds.includes(el.id);
                switch (el.type) {
                  case 'node':
                    return (
                      <NodeRenderer
                        key={el.id}
                        element={el}
                        isSelected={isSelected}
                        onMouseDown={(e) => handleElementMouseDown(el.id, e)}
                      />
                    );
                  case 'path':
                    return (
                      <PathRenderer
                        key={el.id}
                        element={el}
                        isSelected={isSelected}
                        onMouseDown={(e) => handleElementMouseDown(el.id, e)}
                      />
                    );
                  default:
                    return null;
                }
              })
            )}

          {/* Ghost shape preview */}
          {renderGhost()}
        </g>
      </svg>

      {/* Status bar overlay */}
      <div className="absolute bottom-0 left-0 right-0 h-6 bg-gray-100 border-t border-gray-300 flex items-center px-3 text-xs text-gray-600 gap-4">
        <span>
          Zoom: {Math.round(viewport.zoom * 100)}%
        </span>
        <span>
          Grid: {showGrid ? 'On' : 'Off'}
        </span>
        <span>
          Snap: {doc.settings.snapToGrid ? `${doc.settings.snapIncrement}cm` : 'Off'}
        </span>
      </div>
    </div>
  );
}

// Utility: distance from point to line segment
function pointToSegmentDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.sqrt((p.x - a.x) ** 2 + (p.y - a.y) ** 2);

  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.sqrt((p.x - projX) ** 2 + (p.y - projY) ** 2);
}
