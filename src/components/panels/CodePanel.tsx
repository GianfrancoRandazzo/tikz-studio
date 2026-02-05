import { useMemo, useCallback } from 'react';
import { useDocumentStore } from '../../store/documentStore';
import { generateTikZ } from '../../codegen/tikzGenerator';

export function CodePanel() {
  const { document: doc, showCode } = useDocumentStore();

  const tikzCode = useMemo(() => generateTikZ(doc), [doc]);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(tikzCode);
  }, [tikzCode]);

  const handleCopyStandalone = useCallback(() => {
    const standalone = `\\documentclass[border=5pt]{standalone}
\\usepackage{tikz}
${tikzCode.split('\n').filter(l => l.startsWith('%')).map(l => l.slice(2)).join('\n')}

\\begin{document}
${tikzCode.split('\n').filter(l => !l.startsWith('%')).join('\n')}
\\end{document}`;
    navigator.clipboard.writeText(standalone);
  }, [tikzCode]);

  if (!showCode) return null;

  return (
    <div className="h-48 bg-gray-900 border-t border-gray-700 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-1 bg-gray-800 border-b border-gray-700">
        <div className="flex gap-2">
          <span className="text-xs text-blue-400 font-medium">TikZ Output</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleCopy}
            className="px-2 py-0.5 text-xs text-gray-300 bg-gray-700 rounded hover:bg-gray-600 transition-colors"
          >
            Copy Code
          </button>
          <button
            onClick={handleCopyStandalone}
            className="px-2 py-0.5 text-xs text-gray-300 bg-gray-700 rounded hover:bg-gray-600 transition-colors"
          >
            Copy Standalone
          </button>
        </div>
      </div>

      {/* Code content */}
      <pre className="flex-1 overflow-auto p-3 text-xs font-mono text-green-400 leading-relaxed">
        {tikzCode}
      </pre>
    </div>
  );
}
