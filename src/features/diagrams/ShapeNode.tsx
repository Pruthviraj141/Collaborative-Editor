import { DEFAULT_DIAGRAM_FONT_SIZE } from "./defaults";
import {
  Handle,
  NodeResizer,
  Position,
  useKeyPress,
  useReactFlow,
  useUpdateNodeInternals,
  type Node,
  type NodeProps
} from "@xyflow/react";
import {
  Cloud,
  Database,
  Globe,
  HardDrive,
  ImagePlus,
  Layers,
  Lock,
  Server,
  User
} from "lucide-react";
import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent
} from "react";
import type { GraphNode, ShapeKind } from "../../../shared/graph";
import { DEFAULT_DIAGRAM_SWATCH } from "../../../shared/diagramColors";
import { BrandIcon } from "./BrandIcon";
import { diagramPaint } from "./diagramPaint";
import {
  connectionPointCount,
  connectionPointsFor,
  defaultNodeDimensions,
  smoothStrokeSvgPath,
  type ConnectionSide
} from "./geometry";

export type ShapeNodeData = GraphNode & {
  editable?: boolean;
  editing?: boolean;
  documentId?: string;
  getToken?: () => string;
  isConnectionTarget?: boolean;
  onStartEdit?: (id: string) => void;
  onCommitLabel?: (id: string, label: string) => void;
  onCancelEdit?: () => void;
  onResizeCommit?: (id: string, x: number, y: number, width: number, height: number) => void;
  onLinePointsCommit?: (
    id: string,
    x: number,
    y: number,
    width: number,
    lineAngle: number
  ) => void;
  onUploadImage?: (nodeId: string, file: File) => Promise<void>;
};

export type ShapeFlowNode = Node<ShapeNodeData, "shape">;

const SIDE_TO_POSITION: Record<ConnectionSide, Position> = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left
};

const ShapeResizer = memo(function ShapeResizer({
  nodeId,
  shape,
  onResizeCommit
}: {
  nodeId: string;
  shape: ShapeKind;
  onResizeCommit?: (id: string, x: number, y: number, width: number, height: number) => void;
}) {
  const shiftPressed = useKeyPress("Shift");
  const isResizingRef = useRef(false);
  const [appliedShift, setAppliedShift] = useState(shiftPressed);
  const commitRef = useRef(onResizeCommit);
  commitRef.current = onResizeCommit;

  useEffect(() => {
    // Wait until an active drag ends before toggling keepAspectRatio so ResizeControl does not destroy d3-drag mid-gesture.
    if (!isResizingRef.current) {
      setAppliedShift(shiftPressed);
    }
  }, [shiftPressed]);

  const handleResizeStart = useCallback(() => {
    isResizingRef.current = true;
  }, []);

  const handleResizeEnd = useCallback(
    (_event: unknown, params: { x: number; y: number; width: number; height: number }) => {
      isResizingRef.current = false;
      commitRef.current?.(nodeId, params.x, params.y, params.width, params.height);
    },
    [nodeId]
  );

  return (
    <NodeResizer
      isVisible
      minWidth={shape === "text" ? 48 : 56}
      minHeight={shape === "text" ? 28 : 36}
      keepAspectRatio={shape === "diamond" || appliedShift}
      lineClassName="diagram-resizer-line nokey"
      handleClassName="diagram-resizer-handle nokey"
      onResizeStart={handleResizeStart}
      onResizeEnd={handleResizeEnd}
    />
  );
});

function iconForShape(shape?: ShapeKind) {
  switch (shape) {
    case "service":
      return Server;
    case "database":
      return Database;
    case "cloud":
      return Cloud;
    case "api":
      return Globe;
    case "queue":
      return Layers;
    case "cache":
      return HardDrive;
    case "user":
      return User;
    case "lock":
      return Lock;
    default:
      return null;
  }
}

function InlineLabelEditor({
  value,
  onCommit,
  onCancel
}: {
  value: string;
  onCommit: (next: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const cancelledRef = useRef(false);

  const syncHeight = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    cancelledRef.current = false;
    const el = inputRef.current;
    if (el) {
      syncHeight(el);
      el.focus();
      el.select();
    }
  }, []);

  return (
    <textarea
      ref={inputRef}
      rows={1}
      className="diagram-inline-input nodrag nopan nowheel"
      aria-label="Edit shape label"
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        syncHeight(e.currentTarget);
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onBlur={() => {
        if (!cancelledRef.current) onCommit(draft);
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Escape") {
          cancelledRef.current = true;
          onCancel();
        } else if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          onCommit(draft);
        }
      }}
    />
  );
}

function AssetNodeImage({
  documentId,
  assetId,
  alt,
  getToken
}: {
  documentId?: string;
  assetId?: string;
  alt: string;
  getToken?: () => string;
}) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!documentId || !assetId || !getToken) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void fetch(`/api/documents/${documentId}/assets/${assetId}`, {
      headers: { Authorization: `Bearer ${getToken()}` },
      signal: controller.signal
    })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.blob();
      })
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [assetId, documentId, getToken]);

  if (!assetId) return null;
  if (failed) return <span className="diagram-image-placeholder">Image unavailable</span>;
  if (!url) return <span className="diagram-image-placeholder">Loading image…</span>;
  return <img src={url} alt={alt} draggable={false} className="diagram-node-img" />;
}

export const ShapeNode = memo(function ShapeNode({
  id,
  data,
  selected,
  width: propWidth,
  height: propHeight,
  positionAbsoluteX,
  positionAbsoluteY
}: NodeProps<ShapeFlowNode>) {
  const updateInternals = useUpdateNodeInternals();
  const reactFlow = useReactFlow<ShapeFlowNode>();
  const shape = data.shape ?? "rectangle";
  const count = connectionPointCount(data.handles);
  const defaults = defaultNodeDimensions(shape);
  const width = propWidth ?? data.width ?? defaults.width;
  const height = propHeight ?? data.height ?? defaults.height;
  const editable = Boolean(data.editable);
  const editing = Boolean(data.editing);
  const fileRef = useRef<HTMLInputElement>(null);

  const lineDragRef = useRef<{
    pointerId: number;
    control: "start" | "end" | "mid";
    startPt: { x: number; y: number };
    origStart: { x: number; y: number };
    origEnd: { x: number; y: number };
  } | null>(null);

  const prevLayoutRef = useRef(`${shape}:${count}`);
  useEffect(() => {
    const nextLayout = `${shape}:${count}`;
    if (prevLayoutRef.current === nextLayout) return;
    prevLayoutRef.current = nextLayout;
    updateInternals(id);
  }, [count, shape, id, updateInternals]);

  const Icon = iconForShape(shape);
  const handles = connectionPointsFor(shape, count);

  const fill =
    shape === "text" || shape === "freehand" || shape === "line"
      ? "transparent"
      : shape === "frame"
        ? diagramPaint("frame", data.fill ?? DEFAULT_DIAGRAM_SWATCH.fill)
        : diagramPaint("fill", data.fill ?? DEFAULT_DIAGRAM_SWATCH.fill);
  const border = diagramPaint("stroke", data.border ?? DEFAULT_DIAGRAM_SWATCH.border);
  const borderWidth = data.borderWidth ?? 1.5;
  const borderStyle = data.borderStyle === "dashed" || shape === "frame" ? "dashed" : "solid";
  const radius =
    shape === "ellipse"
      ? "50%"
      : shape === "rounded"
        ? `${data.radius ?? 14}px`
        : shape === "frame"
          ? `${data.radius ?? 10}px`
          : `${data.radius ?? 6}px`;
  const textColor =
    data.textColor || (shape !== "text" && (shape !== "frame" || data.fill !== "transparent"))
      ? diagramPaint("text", data.textColor ?? DEFAULT_DIAGRAM_SWATCH.textColor)
      : "var(--ink)";
  const fontSize = data.fontSize ?? DEFAULT_DIAGRAM_FONT_SIZE;
  const fontWeight = data.fontWeight ?? (shape === "frame" ? 600 : 500);
  const align = data.align ?? (shape === "frame" ? "left" : "center");

  function computeLineEndpoints() {
    const cx = positionAbsoluteX + width / 2;
    const cy = positionAbsoluteY + height / 2;
    const angleRad = ((data.lineAngle ?? 0) * Math.PI) / 180;
    const dx = Math.cos(angleRad) * (width / 2);
    const dy = Math.sin(angleRad) * (width / 2);
    return {
      start: { x: cx - dx, y: cy - dy },
      end: { x: cx + dx, y: cy + dy }
    };
  }

  function onLineHandleDown(
    e: ReactPointerEvent<HTMLButtonElement>,
    control: "start" | "end" | "mid"
  ) {
    if (!editable) return;
    e.preventDefault();
    e.stopPropagation();
    const endpoints = computeLineEndpoints();
    lineDragRef.current = {
      pointerId: e.pointerId,
      control,
      startPt: reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY }),
      origStart: endpoints.start,
      origEnd: endpoints.end
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onLineHandleMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = lineDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const pt = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const dx = pt.x - drag.startPt.x;
    const dy = pt.y - drag.startPt.y;
    const nextStart =
      drag.control === "start"
        ? pt
        : drag.control === "mid"
          ? { x: drag.origStart.x + dx, y: drag.origStart.y + dy }
          : drag.origStart;
    const nextEnd =
      drag.control === "end"
        ? pt
        : drag.control === "mid"
          ? { x: drag.origEnd.x + dx, y: drag.origEnd.y + dy }
          : drag.origEnd;
    const spanX = nextEnd.x - nextStart.x;
    const spanY = nextEnd.y - nextStart.y;
    const nextWidth = Math.max(24, Math.hypot(spanX, spanY));
    const nextAngle = (Math.atan2(spanY, spanX) * 180) / Math.PI;
    const cx = (nextStart.x + nextEnd.x) / 2;
    const cy = (nextStart.y + nextEnd.y) / 2;
    const nextX = cx - nextWidth / 2;
    const nextY = cy - height / 2;
    reactFlow.setNodes((items) =>
      items.map((n) =>
        n.id === id
          ? {
              ...n,
              position: { x: nextX, y: nextY },
              width: nextWidth,
              data: { ...n.data, x: nextX, y: nextY, width: nextWidth, lineAngle: nextAngle }
            }
          : n
      )
    );
  }

  function onLineHandleUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = lineDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    lineDragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const node = reactFlow.getNode(id);
    if (node) {
      data.onLinePointsCommit?.(
        id,
        node.position.x,
        node.position.y,
        Number(node.width ?? width),
        Number(node.data.lineAngle ?? 0)
      );
    }
  }

  const arrow = data.lineArrow ?? "single";
  const lineStartOffset = arrow === "double" ? 10 : 0;
  const lineEndOffset = arrow === "none" ? 0 : 10;

  return (
    <div
      className={`diagram-node-shell shape-${shape} ${selected ? "is-selected" : ""} ${
        editing ? "is-editing" : ""
      } ${data.isConnectionTarget ? "is-target-highlight" : ""}`}
      onDoubleClick={(e) => {
        if (!editable || shape === "freehand" || shape === "line") return;
        e.stopPropagation();
        data.onStartEdit?.(id);
      }}
    >
      {editable && selected && !editing && shape !== "line" && shape !== "freehand" && (
        <ShapeResizer nodeId={id} shape={shape} onResizeCommit={data.onResizeCommit} />
      )}

      {shape === "diamond" && (
        <svg
          className="diagram-shape-svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polygon
            points="50,1 99,50 50,99 1,50"
            fill={fill}
            fillOpacity={data.opacity ?? 1}
            stroke={border}
            strokeWidth={Math.max(1, borderWidth * 1.6)}
            strokeDasharray={borderStyle === "dashed" ? "6 4" : undefined}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}

      {shape === "triangle" && (
        <svg
          className="diagram-shape-svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polygon
            points="50,2 98,98 2,98"
            fill={fill}
            fillOpacity={data.opacity ?? 1}
            stroke={border}
            strokeWidth={Math.max(1, borderWidth * 1.6)}
            strokeDasharray={borderStyle === "dashed" ? "6 4" : undefined}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}

      {shape === "freehand" && data.points && (
        <svg
          className="diagram-freehand-svg"
          viewBox={`0 0 ${data.width ?? width} ${data.height ?? height}`}
          preserveAspectRatio="none"
          aria-label="Freehand stroke"
        >
          <path
            d={smoothStrokeSvgPath(data.points)}
            fill="none"
            stroke={border}
            strokeWidth={Math.max(1.5, borderWidth)}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            strokeDasharray={
              data.freehandStyle === "dashed"
                ? "7 5"
                : data.freehandStyle === "dotted"
                  ? "2 5"
                  : undefined
            }
            opacity={data.opacity ?? 1}
          />
        </svg>
      )}

      {shape === "line" && (
        <div
          className="diagram-line-face"
          style={{ transform: `rotate(${data.lineAngle ?? 0}deg)`, opacity: data.opacity ?? 1 }}
        >
          <span
            className="diagram-line-bar"
            style={{
              left: lineStartOffset,
              right: lineEndOffset,
              borderTopWidth: Math.max(1.5, borderWidth),
              borderTopStyle: borderStyle,
              borderTopColor: border
            }}
          />
          {arrow !== "none" && (
            <span className="diagram-line-arrow-end" style={{ borderLeftColor: border }} />
          )}
          {arrow === "double" && (
            <span className="diagram-line-arrow-start" style={{ borderRightColor: border }} />
          )}
          {editable && selected && (
            <>
              <button
                type="button"
                className="diagram-line-knob start nodrag nopan"
                aria-label="Move line start"
                onPointerDown={(e) => onLineHandleDown(e, "start")}
                onPointerMove={onLineHandleMove}
                onPointerUp={onLineHandleUp}
                onPointerCancel={onLineHandleUp}
              />
              <button
                type="button"
                className="diagram-line-knob mid nodrag nopan"
                aria-label="Move line"
                onPointerDown={(e) => onLineHandleDown(e, "mid")}
                onPointerMove={onLineHandleMove}
                onPointerUp={onLineHandleUp}
                onPointerCancel={onLineHandleUp}
              />
              <button
                type="button"
                className="diagram-line-knob end nodrag nopan"
                aria-label="Move line end"
                onPointerDown={(e) => onLineHandleDown(e, "end")}
                onPointerMove={onLineHandleMove}
                onPointerUp={onLineHandleUp}
                onPointerCancel={onLineHandleUp}
              />
            </>
          )}
        </div>
      )}

      {shape !== "freehand" && shape !== "line" && (
        <div
          className={`diagram-shape-body shape-${shape}`}
          style={{
            background: shape === "diamond" || shape === "triangle" ? "transparent" : fill,
            borderColor:
              shape === "diamond" || shape === "triangle" || shape === "text" ? "transparent" : border,
            borderWidth: shape === "diamond" || shape === "triangle" || shape === "text" ? 0 : borderWidth,
            borderStyle,
            borderRadius: radius,
            opacity: shape === "diamond" || shape === "triangle" ? 1 : (data.opacity ?? 1),
            paddingTop: shape === "triangle" ? "26%" : undefined,
            color: textColor,
            fontSize: `${fontSize}px`,
            fontWeight,
            textAlign: align,
            justifyContent:
              shape === "frame"
                ? "flex-start"
                : align === "left"
                  ? "flex-start"
                  : align === "right"
                    ? "flex-end"
                    : "center",
            alignItems: shape === "frame" ? "flex-start" : "center"
          }}
        >
          {shape === "image" ? (
            <div className="diagram-image-box">
              {data.assetId ? (
                <AssetNodeImage
                  documentId={data.documentId}
                  assetId={data.assetId}
                  alt={data.label || "Diagram image"}
                  getToken={data.getToken}
                />
              ) : (
                <button
                  type="button"
                  className="diagram-image-upload nodrag nopan"
                  disabled={!editable}
                  onClick={(e) => {
                    e.stopPropagation();
                    fileRef.current?.click();
                  }}
                >
                  <ImagePlus size={18} />
                  <span>{editable ? "Upload image" : "Empty image"}</span>
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                hidden
                onChange={(e) => {
                  const chosen = e.currentTarget.files?.[0];
                  e.currentTarget.value = "";
                  if (chosen) void data.onUploadImage?.(id, chosen);
                }}
              />
            </div>
          ) : (
            <div className="diagram-shape-content">
              {data.brandIcon ? (
                <span className="diagram-shape-icon is-brand" aria-hidden="true">
                  <BrandIcon slug={data.brandIcon} size={18} />
                </span>
              ) : (
                Icon && (
                  <span className="diagram-shape-icon" aria-hidden="true">
                    <Icon size={17} strokeWidth={1.9} />
                  </span>
                )
              )}
              {editing ? (
                <InlineLabelEditor
                  value={data.label}
                  onCommit={(next) => data.onCommitLabel?.(id, next)}
                  onCancel={() => data.onCancelEdit?.()}
                />
              ) : (
                <span className={`diagram-shape-text ${data.handwriting ? "is-handwriting" : ""}`}>
                  {data.label || (shape === "text" && editable ? "Double-click to type" : "")}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {handles.map((point) => (
        <Fragment key={point.id}>
          <Handle
            id={`${point.id}-target`}
            type="target"
            position={SIDE_TO_POSITION[point.side]}
            className="diagram-handle"
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
            isConnectable={editable}
          />
          <Handle
            id={point.id}
            type="source"
            position={SIDE_TO_POSITION[point.side]}
            className="diagram-handle"
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
            isConnectable={editable}
          />
        </Fragment>
      ))}
    </div>
  );
});
