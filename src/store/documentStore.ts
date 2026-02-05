import { create } from 'zustand';
import { produce } from 'immer';
import { v4 as uuid } from 'uuid';
import type {
  TikZDocument,
  TikZElement,
  NodeElement,
  PathElement,
  Point,
  ToolType,
  Layer,
} from '../models/document';
import { createDefaultDocument, DEFAULT_STROKE } from '../models/document';

interface Viewport {
  panX: number;
  panY: number;
  zoom: number;
}

interface DocumentState {
  document: TikZDocument;
  viewport: Viewport;
  activeTool: ToolType;
  activeLayerId: string;
  selectedIds: string[];
  showGrid: boolean;
  showCode: boolean;

  // History
  history: TikZDocument[];
  historyIndex: number;

  // Actions
  setActiveTool: (tool: ToolType) => void;
  setViewport: (viewport: Partial<Viewport>) => void;
  zoomTo: (zoom: number, centerX?: number, centerY?: number) => void;
  toggleGrid: () => void;
  toggleCode: () => void;

  // Selection
  select: (ids: string[]) => void;
  addToSelection: (id: string) => void;
  clearSelection: () => void;

  // Element CRUD
  addElement: (element: TikZElement, layerId?: string) => void;
  updateElement: (id: string, updates: Partial<TikZElement>) => void;
  deleteElements: (ids: string[]) => void;
  moveElements: (ids: string[], delta: Point) => void;
  resizeElement: (id: string, width: number, height: number) => void;

  // Quick creators
  addRectangle: (position: Point, width: number, height: number) => void;
  addCircle: (position: Point, radius: number) => void;
  addEllipse: (position: Point, rx: number, ry: number) => void;
  addLine: (start: Point, end: Point) => void;
  addTextNode: (position: Point, label: string) => void;

  // History
  undo: () => void;
  redo: () => void;
  pushHistory: () => void;

  // Layer
  addLayer: (name: string) => void;
  setActiveLayer: (id: string) => void;

  // Helpers
  getActiveLayer: () => Layer;
  getAllElements: () => TikZElement[];
  getElementById: (id: string) => TikZElement | undefined;
}

function findElementInLayers(layers: Layer[], id: string): TikZElement | undefined {
  for (const layer of layers) {
    for (const el of layer.elements) {
      if (el.id === id) return el;
      if (el.type === 'group') {
        const found = el.children.find((c) => c.id === id);
        if (found) return found;
      }
    }
  }
  return undefined;
}

export const useDocumentStore = create<DocumentState>((set, get) => ({
  document: createDefaultDocument(),
  viewport: { panX: 0, panY: 0, zoom: 1 },
  activeTool: 'select',
  activeLayerId: 'main',
  selectedIds: [],
  showGrid: true,
  showCode: true,

  history: [createDefaultDocument()],
  historyIndex: 0,

  setActiveTool: (tool) => set({ activeTool: tool }),

  setViewport: (partial) =>
    set((s) => ({ viewport: { ...s.viewport, ...partial } })),

  zoomTo: (zoom, centerX, centerY) =>
    set((s) => {
      const clampedZoom = Math.max(0.1, Math.min(32, zoom));
      if (centerX !== undefined && centerY !== undefined) {
        const ratio = clampedZoom / s.viewport.zoom;
        return {
          viewport: {
            zoom: clampedZoom,
            panX: centerX - (centerX - s.viewport.panX) * ratio,
            panY: centerY - (centerY - s.viewport.panY) * ratio,
          },
        };
      }
      return { viewport: { ...s.viewport, zoom: clampedZoom } };
    }),

  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleCode: () => set((s) => ({ showCode: !s.showCode })),

  // Selection
  select: (ids) => set({ selectedIds: ids }),
  addToSelection: (id) =>
    set((s) => {
      if (s.selectedIds.includes(id)) {
        return { selectedIds: s.selectedIds.filter((i) => i !== id) };
      }
      return { selectedIds: [...s.selectedIds, id] };
    }),
  clearSelection: () => set({ selectedIds: [] }),

  // Element CRUD
  addElement: (element, layerId) =>
    set((s) => {
      const targetLayer = layerId || s.activeLayerId;
      const newDoc = produce(s.document, (draft) => {
        const layer = draft.layers.find((l) => l.id === targetLayer);
        if (layer) layer.elements.push(element as TikZElement);
      });
      const newHistory = [...s.history.slice(0, s.historyIndex + 1), newDoc];
      return {
        document: newDoc,
        history: newHistory,
        historyIndex: newHistory.length - 1,
      };
    }),

  updateElement: (id, updates) =>
    set((s) => {
      const newDoc = produce(s.document, (draft) => {
        for (const layer of draft.layers) {
          const idx = layer.elements.findIndex((e) => e.id === id);
          if (idx !== -1) {
            Object.assign(layer.elements[idx], updates);
            return;
          }
        }
      });
      return { document: newDoc };
    }),

  deleteElements: (ids) =>
    set((s) => {
      const newDoc = produce(s.document, (draft) => {
        for (const layer of draft.layers) {
          layer.elements = layer.elements.filter((e) => !ids.includes(e.id));
        }
      });
      const newHistory = [...s.history.slice(0, s.historyIndex + 1), newDoc];
      return {
        document: newDoc,
        selectedIds: [],
        history: newHistory,
        historyIndex: newHistory.length - 1,
      };
    }),

  moveElements: (ids, delta) =>
    set((s) => {
      const newDoc = produce(s.document, (draft) => {
        for (const layer of draft.layers) {
          for (const el of layer.elements) {
            if (!ids.includes(el.id)) continue;
            if (el.type === 'node') {
              el.position.x += delta.x;
              el.position.y += delta.y;
            } else if (el.type === 'path') {
              for (const seg of el.segments) {
                seg.point.x += delta.x;
                seg.point.y += delta.y;
                if (seg.control1) {
                  seg.control1.x += delta.x;
                  seg.control1.y += delta.y;
                }
                if (seg.control2) {
                  seg.control2.x += delta.x;
                  seg.control2.y += delta.y;
                }
              }
            }
          }
        }
      });
      return { document: newDoc };
    }),

  resizeElement: (id, width, height) =>
    set((s) => {
      const newDoc = produce(s.document, (draft) => {
        for (const layer of draft.layers) {
          const el = layer.elements.find((e) => e.id === id);
          if (el && el.type === 'node') {
            el.minimumWidth = width;
            el.minimumHeight = height;
          }
        }
      });
      return { document: newDoc };
    }),

  // Quick creators
  addRectangle: (position, width, height) => {
    const el: NodeElement = {
      id: uuid(),
      type: 'node',
      shape: 'rectangle',
      position,
      anchor: 'center',
      label: '',
      minimumWidth: width,
      minimumHeight: height,
      innerSep: 0,
      stroke: { ...DEFAULT_STROKE },
      fill: { color: { type: 'named', name: 'none' }, opacity: 1 },
    };
    get().addElement(el);
  },

  addCircle: (position, radius) => {
    const el: NodeElement = {
      id: uuid(),
      type: 'node',
      shape: 'circle',
      position,
      anchor: 'center',
      label: '',
      minimumWidth: radius * 2,
      minimumHeight: radius * 2,
      innerSep: 0,
      stroke: { ...DEFAULT_STROKE },
      fill: { color: { type: 'named', name: 'none' }, opacity: 1 },
    };
    get().addElement(el);
  },

  addEllipse: (position, rx, ry) => {
    const el: NodeElement = {
      id: uuid(),
      type: 'node',
      shape: 'ellipse',
      position,
      anchor: 'center',
      label: '',
      minimumWidth: rx * 2,
      minimumHeight: ry * 2,
      innerSep: 0,
      stroke: { ...DEFAULT_STROKE },
      fill: { color: { type: 'named', name: 'none' }, opacity: 1 },
    };
    get().addElement(el);
  },

  addLine: (start, end) => {
    const el: PathElement = {
      id: uuid(),
      type: 'path',
      command: 'draw',
      segments: [
        { kind: 'moveto', point: start },
        { kind: 'lineto', point: end },
      ],
      stroke: { ...DEFAULT_STROKE },
    };
    get().addElement(el);
  },

  addTextNode: (position, label) => {
    const el: NodeElement = {
      id: uuid(),
      type: 'node',
      shape: 'coordinate',
      position,
      anchor: 'center',
      label,
      minimumWidth: 0,
      minimumHeight: 0,
      innerSep: 0.33,
    };
    get().addElement(el);
  },

  // History
  undo: () =>
    set((s) => {
      if (s.historyIndex <= 0) return s;
      const newIndex = s.historyIndex - 1;
      return {
        document: s.history[newIndex],
        historyIndex: newIndex,
        selectedIds: [],
      };
    }),

  redo: () =>
    set((s) => {
      if (s.historyIndex >= s.history.length - 1) return s;
      const newIndex = s.historyIndex + 1;
      return {
        document: s.history[newIndex],
        historyIndex: newIndex,
        selectedIds: [],
      };
    }),

  pushHistory: () =>
    set((s) => {
      const newHistory = [...s.history.slice(0, s.historyIndex + 1), s.document];
      return {
        history: newHistory,
        historyIndex: newHistory.length - 1,
      };
    }),

  // Layers
  addLayer: (name) =>
    set((s) => ({
      document: produce(s.document, (draft) => {
        draft.layers.push({
          id: uuid(),
          name,
          visible: true,
          locked: false,
          opacity: 1,
          elements: [],
        });
      }),
    })),

  setActiveLayer: (id) => set({ activeLayerId: id }),

  // Helpers
  getActiveLayer: () => {
    const s = get();
    return s.document.layers.find((l) => l.id === s.activeLayerId) || s.document.layers[0];
  },

  getAllElements: () => {
    return get().document.layers.flatMap((l) => l.elements);
  },

  getElementById: (id) => {
    return findElementInLayers(get().document.layers, id);
  },
}));
