import { useEffect, useCallback } from 'react';
import { SvgCanvas } from './canvas/SvgCanvas';
import { Toolbar } from './components/toolbar/Toolbar';
import { PropertyPanel } from './components/panels/PropertyPanel';
import { CodePanel } from './components/panels/CodePanel';
import { useDocumentStore } from './store/documentStore';
import type { ToolType } from './models/document';

const TOOL_SHORTCUTS: Record<string, ToolType> = {
  v: 'select',
  h: 'pan',
  r: 'rectangle',
  e: 'ellipse',
  l: 'line',
  c: 'curve',
  t: 'text',
  f: 'freehand',
};

export default function App() {
  const {
    setActiveTool,
    deleteElements,
    selectedIds,
    undo,
    redo,
    toggleGrid,
    toggleCode,
    showCode,
  } = useDocumentStore();

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const tool = TOOL_SHORTCUTS[e.key.toLowerCase()];
        if (tool) {
          e.preventDefault();
          setActiveTool(tool);
          return;
        }

        if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
          e.preventDefault();
          deleteElements(selectedIds);
          return;
        }

        if (e.key === 'Escape') {
          e.preventDefault();
          setActiveTool('select');
          useDocumentStore.getState().clearSelection();
          return;
        }
      }

      if (e.ctrlKey || e.metaKey) {
        switch (e.key.toLowerCase()) {
          case 'z':
            e.preventDefault();
            if (e.shiftKey) {
              redo();
            } else {
              undo();
            }
            break;
          case "'":
            e.preventDefault();
            toggleGrid();
            break;
          case '`':
            e.preventDefault();
            toggleCode();
            break;
          case 'a': {
            e.preventDefault();
            const allIds = useDocumentStore
              .getState()
              .getAllElements()
              .map((el) => el.id);
            useDocumentStore.getState().select(allIds);
            break;
          }
        }
      }
    },
    [setActiveTool, deleteElements, selectedIds, undo, redo, toggleGrid, toggleCode]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return (
    <div className="w-full h-full flex flex-col bg-gray-100">
      {/* Menu bar */}
      <div className="h-8 bg-gray-800 flex items-center px-3 gap-4 text-xs text-gray-300 shrink-0">
        <span className="font-semibold text-white">TikZ Studio</span>
        <span className="text-gray-500">|</span>
        <button onClick={undo} className="hover:text-white transition-colors" title="Undo (Ctrl+Z)">
          Undo
        </button>
        <button onClick={redo} className="hover:text-white transition-colors" title="Redo (Ctrl+Shift+Z)">
          Redo
        </button>
        <span className="text-gray-500">|</span>
        <button onClick={toggleGrid} className="hover:text-white transition-colors" title="Toggle Grid">
          Grid
        </button>
        <button onClick={toggleCode} className="hover:text-white transition-colors" title="Toggle Code">
          Code
        </button>
      </div>

      {/* Main workspace */}
      <div className="flex-1 flex min-h-0">
        <Toolbar />
        <SvgCanvas />
        <PropertyPanel />
      </div>

      {/* Bottom code panel */}
      {showCode && <CodePanel />}
    </div>
  );
}
