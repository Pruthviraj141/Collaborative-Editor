import { memo } from "react";
import { DEFAULT_DIAGRAM_FONT_SIZE } from "./defaults";
import {
  AlignCenter,
  AlignHorizontalDistributeCenter,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignLeft,
  AlignRight,
  AlignVerticalDistributeCenter,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Layers,
  Trash2,
  X
} from "lucide-react";
import type { GraphEdge, GraphNode } from "../../../shared/graph";
import { DEFAULT_DIAGRAM_SWATCH } from "../../../shared/diagramColors";
import { EDGE_COLORS, SHAPE_SWATCHES, buildFlippedEdgePatch } from "./geometry";

export type AlignAxis = "left" | "centerX" | "right" | "top" | "centerY" | "bottom";
export type DistributeAxis = "horizontal" | "vertical";

export const DiagramInspector = memo(function DiagramInspector({
  selectedNodes,
  selectedEdge,
  onPatchNode,
  onPatchMultipleNodes,
  onPatchEdge,
  onDuplicateNodes,
  onDeleteSelection,
  onAlign,
  onDistribute,
  onReorderLayer,
  onClose
}: {
  selectedNodes: GraphNode[];
  selectedEdge?: GraphEdge;
  onPatchNode: (nodeId: string, patch: Partial<GraphNode>) => void;
  onPatchMultipleNodes: (nodeIds: string[], patch: Partial<GraphNode>) => void;
  onPatchEdge: (edgeId: string, patch: Partial<GraphEdge>) => void;
  onDuplicateNodes: (nodeIds: string[]) => void;
  onDeleteSelection: () => void;
  onAlign: (axis: AlignAxis) => void;
  onDistribute: (axis: DistributeAxis) => void;
  onReorderLayer: (nodeId: string, mode: "front" | "forward" | "backward" | "back") => void;
  onClose: () => void;
}) {
  if (!selectedNodes.length && !selectedEdge) return null;

  if (selectedNodes.length > 1) {
    const ids = selectedNodes.map((n) => n.id);
    return (
      <aside className="diagram-inspector" aria-label="Selection appearance">
        <div className="diagram-inspector-head">
          <strong>{selectedNodes.length} selected</strong>
          <button type="button" className="icon-btn" aria-label="Close inspector" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="diagram-inspector-section">
          <span className="diagram-field-label">Align</span>
          <div className="diagram-icon-grid">
            <button type="button" title="Align left" aria-label="Align left" onClick={() => onAlign("left")}>
              <AlignHorizontalJustifyStart size={15} />
            </button>
            <button type="button" title="Align center" aria-label="Align center" onClick={() => onAlign("centerX")}>
              <AlignHorizontalJustifyCenter size={15} />
            </button>
            <button type="button" title="Align right" aria-label="Align right" onClick={() => onAlign("right")}>
              <AlignHorizontalJustifyEnd size={15} />
            </button>
            <button type="button" title="Align top" aria-label="Align top" onClick={() => onAlign("top")}>
              <AlignVerticalJustifyStart size={15} />
            </button>
            <button type="button" title="Align middle" aria-label="Align middle" onClick={() => onAlign("centerY")}>
              <AlignVerticalJustifyCenter size={15} />
            </button>
            <button type="button" title="Align bottom" aria-label="Align bottom" onClick={() => onAlign("bottom")}>
              <AlignVerticalJustifyEnd size={15} />
            </button>
          </div>
          {selectedNodes.length >= 3 && (
            <div className="diagram-segmented" style={{ marginTop: 6 }}>
              <button type="button" onClick={() => onDistribute("horizontal")}>
                <AlignHorizontalDistributeCenter size={14} /> Distribute H
              </button>
              <button type="button" onClick={() => onDistribute("vertical")}>
                <AlignVerticalDistributeCenter size={14} /> Distribute V
              </button>
            </div>
          )}
        </div>

        <div className="diagram-inspector-section">
          <span className="diagram-field-label">Palette</span>
          <div className="diagram-swatch-grid">
            {SHAPE_SWATCHES.map((swatch) => (
              <button
                key={swatch.name}
                type="button"
                className="diagram-swatch-chip"
                title={swatch.name}
                aria-label={`${swatch.name} palette`}
                style={{ background: swatch.fill, borderColor: swatch.border }}
                onClick={() =>
                  onPatchMultipleNodes(ids, {
                    fill: swatch.fill,
                    border: swatch.border,
                    textColor: swatch.textColor
                  })
                }
              />
            ))}
          </div>
        </div>

        <div className="diagram-inspector-actions">
          <button type="button" onClick={() => onDuplicateNodes(ids)}>
            <Copy size={14} /> Duplicate
          </button>
          <button type="button" className="danger" onClick={onDeleteSelection}>
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </aside>
    );
  }

  if (selectedNodes.length === 1) {
    const node = selectedNodes[0]!;
    const shape = node.shape ?? "rectangle";
    const isText = shape === "text";
    const isFreehand = shape === "freehand";
    const isLine = shape === "line";
    const isImage = shape === "image";
    const showFill = !isText && !isFreehand && !isLine;
    const showBorder = !isText;
    const showRadius = !isText && !isFreehand && !isLine && shape !== "ellipse" && shape !== "diamond" && shape !== "triangle";
    const showTypography = !isFreehand && !isLine && !isImage;
    const showHandles = !isFreehand && !isLine;

    return (
      <aside className="diagram-inspector" aria-label="Shape properties">
        <div className="diagram-inspector-head">
          <strong>{shape.charAt(0).toUpperCase() + shape.slice(1)}</strong>
          <button type="button" className="icon-btn" aria-label="Close inspector" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {showTypography && (
          <div className="diagram-inspector-section">
            <label className="diagram-field-label">
              Text color
              <input
                type="color"
                aria-label="Text color"
                value={node.textColor ?? DEFAULT_DIAGRAM_SWATCH.textColor}
                onChange={(e) => onPatchNode(node.id, { textColor: e.target.value })}
              />
            </label>
            <label className="diagram-field-label">
              Label
              <input
                value={node.label}
                maxLength={400}
                onChange={(e) => onPatchNode(node.id, { label: e.target.value })}
              />
            </label>
          </div>
        )}

        {showFill && (
          <div className="diagram-inspector-section">
            <span className="diagram-field-label">Quick palette</span>
            <div className="diagram-swatch-grid">
              {SHAPE_SWATCHES.map((swatch) => (
                <button
                  key={swatch.name}
                  type="button"
                  className={`diagram-swatch-chip ${(node.fill ?? DEFAULT_DIAGRAM_SWATCH.fill) === swatch.fill ? "is-active" : ""}`}
                  title={swatch.name}
                  aria-label={`${swatch.name} palette`}
                  style={{ background: swatch.fill, borderColor: swatch.border }}
                  onClick={() =>
                    onPatchNode(node.id, {
                      fill: swatch.fill,
                      border: swatch.border,
                      textColor: swatch.textColor
                    })
                  }
                />
              ))}
            </div>
            <div className="diagram-color-pair">
              <label>
                Fill
                <input
                  type="color"
                  aria-label="Fill color"
                  value={node.fill && node.fill !== "transparent" ? node.fill : DEFAULT_DIAGRAM_SWATCH.fill}
                  onChange={(e) => onPatchNode(node.id, { fill: e.target.value })}
                />
              </label>
              <label>
                Border
                <input
                  type="color"
                  aria-label="Border color"
                  value={node.border && node.border !== "transparent" ? node.border : DEFAULT_DIAGRAM_SWATCH.border}
                  onChange={(e) => onPatchNode(node.id, { border: e.target.value })}
                />
              </label>
            </div>
          </div>
        )}

        {!showFill && showBorder && (
          <div className="diagram-inspector-section">
            <label className="diagram-field-label">
              Stroke color
              <input
                type="color"
                aria-label="Stroke color"
                value={node.border && node.border !== "transparent" ? node.border : DEFAULT_DIAGRAM_SWATCH.border}
                onChange={(e) => onPatchNode(node.id, { border: e.target.value })}
              />
            </label>
          </div>
        )}

        {showBorder && (
          <div className="diagram-inspector-section">
            <div className="diagram-row-between">
              <span className="diagram-field-label">Stroke</span>
              <div className="diagram-segmented">
                {(["solid", "dashed"] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    aria-pressed={(node.borderStyle ?? "solid") === style}
                    onClick={() => onPatchNode(node.id, { borderStyle: style })}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>
            <label className="diagram-range-field">
              <span>Stroke width ({node.borderWidth ?? 1.5}px)</span>
              <input
                type="range"
                min="0"
                max="8"
                step="0.5"
                value={node.borderWidth ?? 1.5}
                onChange={(e) => onPatchNode(node.id, { borderWidth: Number(e.target.value) })}
              />
            </label>
          </div>
        )}

        {isLine && (
          <div className="diagram-inspector-section">
            <span className="diagram-field-label">Arrowheads</span>
            <div className="diagram-segmented">
              {(["none", "single", "double"] as const).map((arrow) => (
                <button
                  key={arrow}
                  type="button"
                  aria-pressed={(node.lineArrow ?? "single") === arrow}
                  onClick={() => onPatchNode(node.id, { lineArrow: arrow })}
                >
                  {arrow}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="diagram-inspector-section">
          <label className="diagram-range-field">
            <span>Opacity ({Math.round((node.opacity ?? 1) * 100)}%)</span>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={node.opacity ?? 1}
              onChange={(e) => onPatchNode(node.id, { opacity: Number(e.target.value) })}
            />
          </label>
          {showRadius && (
            <label className="diagram-range-field">
              <span>Corner radius ({node.radius ?? (shape === "rounded" ? 14 : 6)}px)</span>
              <input
                type="range"
                min="0"
                max="36"
                step="1"
                value={node.radius ?? (shape === "rounded" ? 14 : 6)}
                onChange={(e) => onPatchNode(node.id, { radius: Number(e.target.value) })}
              />
            </label>
          )}
        </div>

        {showTypography && (
          <div className="diagram-inspector-section">
            <div className="diagram-row-between">
              <span className="diagram-field-label">Text</span>
              <div className="diagram-segmented">
                {(
                  [
                    ["left", AlignLeft],
                    ["center", AlignCenter],
                    ["right", AlignRight]
                  ] as const
                ).map(([align, Icon]) => (
                  <button
                    key={align}
                    type="button"
                    aria-label={`Align ${align}`}
                    aria-pressed={(node.align ?? "center") === align}
                    onClick={() => onPatchNode(node.id, { align })}
                  >
                    <Icon size={14} />
                  </button>
                ))}
              </div>
            </div>
            <label className="diagram-range-field">
              <span>Font size ({node.fontSize ?? DEFAULT_DIAGRAM_FONT_SIZE}px)</span>
              <input
                type="range"
                min="10"
                max="32"
                step="1"
                value={node.fontSize ?? DEFAULT_DIAGRAM_FONT_SIZE}
                onChange={(e) => onPatchNode(node.id, { fontSize: Number(e.target.value) })}
              />
            </label>
          </div>
        )}

        {showHandles && (
          <div className="diagram-inspector-section">
            <span className="diagram-field-label">Connection points</span>
            <div className="diagram-segmented">
              {([4, 8, 12, 16] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={(node.handles ?? 4) === count}
                  onClick={() => onPatchNode(node.id, { handles: count })}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="diagram-inspector-section">
          <span className="diagram-field-label">Layer order</span>
          <div className="diagram-icon-grid">
            <button type="button" title="Bring to front" aria-label="Bring to front" onClick={() => onReorderLayer(node.id, "front")}>
              <ArrowUpToLine size={15} />
            </button>
            <button type="button" title="Bring forward" aria-label="Bring forward" onClick={() => onReorderLayer(node.id, "forward")}>
              <ArrowUp size={15} />
            </button>
            <button type="button" title="Send backward" aria-label="Send backward" onClick={() => onReorderLayer(node.id, "backward")}>
              <ArrowDown size={15} />
            </button>
            <button type="button" title="Send to back" aria-label="Send to back" onClick={() => onReorderLayer(node.id, "back")}>
              <ArrowDownToLine size={15} />
            </button>
          </div>
        </div>

        <div className="diagram-inspector-actions">
          <button type="button" onClick={() => onDuplicateNodes([node.id])}>
            <Copy size={14} /> Duplicate
          </button>
          <button type="button" className="danger" onClick={onDeleteSelection}>
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </aside>
    );
  }

  if (selectedEdge) {
    return (
      <aside className="diagram-inspector" aria-label="Connector properties">
        <div className="diagram-inspector-head">
          <strong>Connector</strong>
          <button type="button" className="icon-btn" aria-label="Close inspector" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="diagram-inspector-section">
          <label className="diagram-field-label">
            Label
            <input
              value={selectedEdge.label ?? ""}
              placeholder="Double-click arrow to edit"
              maxLength={120}
              onChange={(e) => onPatchEdge(selectedEdge.id!, { label: e.target.value })}
            />
          </label>
        </div>

        <div className="diagram-inspector-section">
          <span className="diagram-field-label">Routing</span>
          <div className="diagram-segmented">
            {(
              [
                ["straight", "Straight"],
                ["free", "Curved"],
                ["orthogonal", "Elbow"]
              ] as const
            ).map(([route, label]) => (
              <button
                key={route}
                type="button"
                aria-pressed={(selectedEdge.route ?? "free") === route}
                onClick={() => onPatchEdge(selectedEdge.id!, { route })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="diagram-inspector-section">
          <span className="diagram-field-label">Arrowheads</span>
          <div className="diagram-segmented">
            {(["none", "single", "double"] as const).map((arrow) => (
              <button
                key={arrow}
                type="button"
                aria-pressed={(selectedEdge.arrow ?? "single") === arrow}
                onClick={() => onPatchEdge(selectedEdge.id!, { arrow })}
              >
                {arrow}
              </button>
            ))}
          </div>
        </div>

        <div className="diagram-inspector-section">
          <span className="diagram-field-label">Color</span>
          <div className="diagram-swatch-row">
            {EDGE_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={`diagram-color-dot ${(selectedEdge.stroke ?? DEFAULT_DIAGRAM_SWATCH.border) === color ? "is-active" : ""}`}
                style={{ background: color }}
                aria-label={`Connector color ${color}`}
                onClick={() => onPatchEdge(selectedEdge.id!, { stroke: color })}
              />
            ))}
          </div>
          <label className="diagram-field-label">
            Custom connector color
            <input type="color" aria-label="Connector color"
              value={selectedEdge.stroke ?? "#738da9"}
              onChange={(e) => onPatchEdge(selectedEdge.id!, { stroke: e.target.value })} />
          </label>
          <label className="diagram-range-field">
            <span>Thickness ({selectedEdge.width ?? 2}px)</span>
            <input
              type="range"
              min="1"
              max="8"
              step="0.5"
              value={selectedEdge.width ?? 2}
              onChange={(e) => onPatchEdge(selectedEdge.id!, { width: Number(e.target.value) })}
            />
          </label>
          <label className="diagram-checkbox-row">
            <input
              type="checkbox"
              checked={selectedEdge.dashed ?? false}
              onChange={(e) => onPatchEdge(selectedEdge.id!, { dashed: e.target.checked })}
            />
            <span>Dashed line</span>
          </label>
        </div>

        {(selectedEdge.waypoints?.length ?? 0) > 0 && (
          <div className="diagram-inspector-section">
            <button
              type="button"
              className="diagram-full-btn"
              onClick={() => onPatchEdge(selectedEdge.id!, { waypoints: [] })}
            >
              Reset {selectedEdge.waypoints!.length} waypoint(s)
            </button>
          </div>
        )}

        <div className="diagram-inspector-actions">
          <button
            type="button"
            title="Reverse source and target"
            onClick={() => onPatchEdge(selectedEdge.id!, buildFlippedEdgePatch(selectedEdge))}
          >
            <ArrowLeftRight size={14} /> Flip
          </button>
          <button type="button" className="danger" onClick={onDeleteSelection}>
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </aside>
    );
  }

  return null;
});

export function LayersPanel({
  nodes,
  selectedIds,
  editable,
  onSelect,
  onReorder,
  onClose
}: {
  nodes: GraphNode[];
  selectedIds: Set<string>;
  editable: boolean;
  onSelect: (id: string) => void;
  onReorder: (nodeId: string, mode: "forward" | "backward") => void;
  onClose: () => void;
}) {
  const ordered = [...nodes].sort((a, b) => (b.layer ?? 0) - (a.layer ?? 0));
  return (
    <aside className="diagram-layers-panel" aria-label="Layers">
      <div className="diagram-inspector-head">
        <strong>
          <Layers size={14} /> Layers ({nodes.length})
        </strong>
        <button type="button" className="icon-btn" aria-label="Close layers" onClick={onClose}>
          <X size={15} />
        </button>
      </div>
      {!ordered.length ? (
        <p className="diagram-empty-layers">No shapes yet. Pick a tool below to draw.</p>
      ) : (
        <ul className="diagram-layers-list">
          {ordered.map((node) => (
            <li key={node.id} className={selectedIds.has(node.id) ? "is-selected" : ""}>
              <button
                type="button"
                className="diagram-layer-pick"
                onClick={() => onSelect(node.id)}
              >
                <span className="diagram-layer-kind">{node.shape ?? "rect"}</span>
                <span className="diagram-layer-name">
                  {node.label || (node.shape === "freehand" ? "Freehand" : "Untitled")}
                </span>
              </button>
              {editable && (
                <div className="diagram-layer-btns">
                  <button
                    type="button"
                    aria-label="Move layer up"
                    onClick={() => onReorder(node.id, "forward")}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    aria-label="Move layer down"
                    onClick={() => onReorder(node.id, "backward")}
                  >
                    <ArrowDown size={13} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

