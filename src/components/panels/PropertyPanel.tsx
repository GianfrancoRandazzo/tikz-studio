import { useDocumentStore } from '../../store/documentStore';
import type { NodeElement, PathElement } from '../../models/document';
import { colorToCss, cssToColor } from '../../utils/colors';

export function PropertyPanel() {
  const { selectedIds, document: doc, updateElement, pushHistory } = useDocumentStore();

  if (selectedIds.length === 0) {
    return (
      <div className="w-56 bg-gray-50 border-l border-gray-300 p-3 text-sm text-gray-500 overflow-y-auto">
        <h3 className="font-semibold text-gray-700 mb-2">Properties</h3>
        <p className="text-xs">Select an element to edit its properties.</p>
        <div className="mt-4 border-t border-gray-200 pt-3">
          <h4 className="font-semibold text-gray-700 mb-1">Document</h4>
          <div className="text-xs space-y-1">
            <div>Grid: {doc.settings.gridSpacing}cm</div>
            <div>Snap: {doc.settings.snapIncrement}cm</div>
            <div>Layers: {doc.layers.length}</div>
            <div>Elements: {doc.layers.reduce((n, l) => n + l.elements.length, 0)}</div>
          </div>
        </div>
      </div>
    );
  }

  const element = doc.layers
    .flatMap((l) => l.elements)
    .find((e) => e.id === selectedIds[0]);

  if (!element) {
    return (
      <div className="w-56 bg-gray-50 border-l border-gray-300 p-3 text-sm text-gray-500">
        <p>Element not found</p>
      </div>
    );
  }

  const handleUpdate = (updates: Record<string, unknown>) => {
    updateElement(element.id, updates as Partial<typeof element>);
  };

  const handleCommit = () => {
    pushHistory();
  };

  return (
    <div className="w-56 bg-gray-50 border-l border-gray-300 p-3 text-sm overflow-y-auto">
      <h3 className="font-semibold text-gray-700 mb-2">Properties</h3>

      {/* Type badge */}
      <div className="mb-3">
        <span className="inline-block px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-xs font-medium">
          {element.type === 'node' ? (element as NodeElement).shape : element.type}
        </span>
      </div>

      {/* Position (nodes) */}
      {element.type === 'node' && (
        <Section title="Position">
          <Row label="X">
            <NumberInput
              value={(element as NodeElement).position.x}
              onChange={(v) =>
                handleUpdate({
                  position: { ...(element as NodeElement).position, x: v },
                })
              }
              onBlur={handleCommit}
              step={0.25}
            />
          </Row>
          <Row label="Y">
            <NumberInput
              value={(element as NodeElement).position.y}
              onChange={(v) =>
                handleUpdate({
                  position: { ...(element as NodeElement).position, y: v },
                })
              }
              onBlur={handleCommit}
              step={0.25}
            />
          </Row>
        </Section>
      )}

      {/* Size (nodes) */}
      {element.type === 'node' && (element as NodeElement).shape !== 'coordinate' && (
        <Section title="Size">
          <Row label="W">
            <NumberInput
              value={(element as NodeElement).minimumWidth}
              onChange={(v) => handleUpdate({ minimumWidth: v })}
              onBlur={handleCommit}
              step={0.25}
              min={0.1}
            />
          </Row>
          <Row label="H">
            <NumberInput
              value={(element as NodeElement).minimumHeight}
              onChange={(v) => handleUpdate({ minimumHeight: v })}
              onBlur={handleCommit}
              step={0.25}
              min={0.1}
            />
          </Row>
        </Section>
      )}

      {/* Label (nodes) */}
      {element.type === 'node' && (
        <Section title="Label">
          <input
            type="text"
            value={(element as NodeElement).label}
            onChange={(e) => handleUpdate({ label: e.target.value })}
            onBlur={handleCommit}
            placeholder="Enter text or $math$"
            className="w-full px-2 py-1 border border-gray-300 rounded text-xs"
          />
        </Section>
      )}

      {/* Stroke */}
      {(element.type === 'node' || element.type === 'path') && (
        <Section title="Stroke">
          <Row label="Color">
            <input
              type="color"
              value={colorToCss(
                (element as NodeElement | PathElement).stroke?.color || {
                  type: 'named',
                  name: 'black',
                }
              )}
              onChange={(e) => {
                const color = cssToColor(e.target.value);
                const current = (element as NodeElement | PathElement).stroke || {
                  color: { type: 'named' as const, name: 'black' },
                  width: 'thin' as const,
                  dashPattern: 'solid' as const,
                  opacity: 1,
                  lineCap: 'butt' as const,
                  lineJoin: 'miter' as const,
                };
                handleUpdate({ stroke: { ...current, color } });
              }}
              onBlur={handleCommit}
              className="w-8 h-6 border border-gray-300 rounded cursor-pointer"
            />
          </Row>
          <Row label="Width">
            <select
              value={
                typeof (element as NodeElement | PathElement).stroke?.width === 'string'
                  ? (element as NodeElement | PathElement).stroke?.width
                  : 'thin'
              }
              onChange={(e) => {
                const current = (element as NodeElement | PathElement).stroke;
                if (current) {
                  handleUpdate({ stroke: { ...current, width: e.target.value } });
                  handleCommit();
                }
              }}
              className="w-full px-1 py-0.5 border border-gray-300 rounded text-xs"
            >
              <option value="ultra thin">Ultra thin</option>
              <option value="very thin">Very thin</option>
              <option value="thin">Thin</option>
              <option value="semithick">Semithick</option>
              <option value="thick">Thick</option>
              <option value="very thick">Very thick</option>
              <option value="ultra thick">Ultra thick</option>
            </select>
          </Row>
          <Row label="Dash">
            <select
              value={(element as NodeElement | PathElement).stroke?.dashPattern || 'solid'}
              onChange={(e) => {
                const current = (element as NodeElement | PathElement).stroke;
                if (current) {
                  handleUpdate({ stroke: { ...current, dashPattern: e.target.value } });
                  handleCommit();
                }
              }}
              className="w-full px-1 py-0.5 border border-gray-300 rounded text-xs"
            >
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="dotted">Dotted</option>
              <option value="dash dot">Dash dot</option>
              <option value="dash dot dot">Dash dot dot</option>
            </select>
          </Row>
        </Section>
      )}

      {/* Fill (nodes) */}
      {element.type === 'node' && (element as NodeElement).shape !== 'coordinate' && (
        <Section title="Fill">
          <Row label="Color">
            <input
              type="color"
              value={colorToCss(
                (element as NodeElement).fill?.color || { type: 'named', name: 'white' }
              )}
              onChange={(e) => {
                const color = cssToColor(e.target.value);
                handleUpdate({
                  fill: { ...(element as NodeElement).fill, color },
                });
              }}
              onBlur={handleCommit}
              className="w-8 h-6 border border-gray-300 rounded cursor-pointer"
            />
          </Row>
          <Row label="Opacity">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={(element as NodeElement).fill?.opacity ?? 1}
              onChange={(e) => {
                handleUpdate({
                  fill: {
                    ...(element as NodeElement).fill,
                    opacity: parseFloat(e.target.value),
                  },
                });
              }}
              onMouseUp={handleCommit}
              className="w-full"
            />
          </Row>
        </Section>
      )}

      {/* Rotation */}
      <Section title="Transform">
        <Row label="Rot">
          <NumberInput
            value={element.rotation || 0}
            onChange={(v) => handleUpdate({ rotation: v })}
            onBlur={handleCommit}
            step={15}
            suffix="deg"
          />
        </Row>
      </Section>
    </div>
  );
}

// --- Sub-components ---

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3 border-t border-gray-200 pt-2">
      <h4 className="text-xs font-semibold text-gray-500 uppercase mb-1">{title}</h4>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 w-8 shrink-0">{label}</span>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function NumberInput({
  value,
  onChange,
  onBlur,
  step = 1,
  min,
  max,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  onBlur?: () => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        value={Math.round(value * 100) / 100}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        onBlur={onBlur}
        step={step}
        min={min}
        max={max}
        className="w-full px-1 py-0.5 border border-gray-300 rounded text-xs"
      />
      {suffix && <span className="text-xs text-gray-400">{suffix}</span>}
    </div>
  );
}
