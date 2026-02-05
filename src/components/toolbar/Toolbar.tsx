import { useDocumentStore } from '../../store/documentStore';
import type { ToolType } from '../../models/document';

interface ToolButton {
  tool: ToolType;
  label: string;
  shortcut: string;
  icon: string;
}

const TOOLS: ToolButton[] = [
  { tool: 'select', label: 'Select', shortcut: 'V', icon: '⇲' },
  { tool: 'pan', label: 'Pan', shortcut: 'H', icon: '✋' },
  { tool: 'rectangle', label: 'Rectangle', shortcut: 'R', icon: '▭' },
  { tool: 'ellipse', label: 'Ellipse', shortcut: 'E', icon: '◯' },
  { tool: 'line', label: 'Line', shortcut: 'L', icon: '╱' },
  { tool: 'curve', label: 'Curve', shortcut: 'C', icon: '∿' },
  { tool: 'text', label: 'Text', shortcut: 'T', icon: 'T' },
  { tool: 'freehand', label: 'Freehand', shortcut: 'F', icon: '✎' },
];

export function Toolbar() {
  const { activeTool, setActiveTool } = useDocumentStore();

  return (
    <div className="w-10 bg-gray-50 border-r border-gray-300 flex flex-col items-center py-2 gap-1">
      {TOOLS.map((t) => (
        <button
          key={t.tool}
          title={`${t.label} (${t.shortcut})`}
          onClick={() => setActiveTool(t.tool)}
          className={`w-8 h-8 flex items-center justify-center rounded text-sm transition-colors
            ${
              activeTool === t.tool
                ? 'bg-blue-500 text-white'
                : 'text-gray-700 hover:bg-gray-200'
            }`}
        >
          {t.icon}
        </button>
      ))}
    </div>
  );
}
