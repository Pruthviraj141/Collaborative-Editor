import { DEFAULT_DIAGRAM_FONT_SIZE } from "./defaults";
import {
  BaseEdge,
  EdgeLabelRenderer,
  Position,
  useReactFlow,
  type Edge,
  type EdgeProps
} from "@xyflow/react";
import { Plus } from "lucide-react";
import {
  memo,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent
} from "react";
import type { GraphEdge } from "../../../shared/graph";
import { DEFAULT_DIAGRAM_SWATCH } from "../../../shared/diagramColors";
import { diagramPaint } from "./diagramPaint";
import { buildEdgeGeometry, type ConnectionSide } from "./geometry";

export type SmartEdgeData = GraphEdge & {
  editable?: boolean;
  onLabelChange?: (edgeId: string, label: string) => void;
  onWaypointsChange?: (edgeId: string, waypoints: { x: number; y: number }[]) => void;
};

export type ConnectedEdge = Edge<SmartEdgeData, "smart">;

function posToSide(pos: Position): ConnectionSide {
  switch (pos) {
    case Position.Top:
      return "top";
    case Position.Bottom:
      return "bottom";
    case Position.Left:
      return "left";
    case Position.Right:
      return "right";
  }
}

export default memo(function SmartEdge(props: EdgeProps<ConnectedEdge>) {
  const {
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    selected,
    style,
    data
  } = props;
  const reactFlow = useReactFlow();
  const [editingLabel, setEditingLabel] = useState(false);
  const [draftLabel, setDraftLabel] = useState(data?.label ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const [liveWaypoints, setLiveWaypoints] = useState<{ x: number; y: number }[] | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    index: number;
    points: { x: number; y: number }[];
  } | null>(null);

  useEffect(() => {
    if (editingLabel) {
      setDraftLabel(data?.label ?? "");
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [editingLabel, data?.label]);

  useEffect(() => {
    if (!selected || !data?.editable) return;
    const onEditRequest = () => setEditingLabel(true);
    window.addEventListener("writerflow-edit-edge-label", onEditRequest);
    return () => window.removeEventListener("writerflow-edit-edge-label", onEditRequest);
  }, [selected, data?.editable]);

  const activeWaypoints = liveWaypoints ?? data?.waypoints ?? [];
  const geom = buildEdgeGeometry({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourceSide: posToSide(sourcePosition),
    targetSide: posToSide(targetPosition),
    route: data?.route ?? "free",
    waypoints: activeWaypoints,
    labelPosition: data?.labelPosition ?? 0.5
  });

  const defaultStroke = `light-dark(${DEFAULT_DIAGRAM_SWATCH.border}, var(--diagram-stroke))`;
  const stroke =
    selected && !data?.stroke ? "var(--accent)" : data?.stroke ? diagramPaint("stroke", data.stroke) : defaultStroke;
  const strokeWidth = data?.width ?? 2;
  const arrow = data?.arrow ?? "single";
  const editable = Boolean(data?.editable);

  function startWaypointDrag(
    e: ReactPointerEvent<HTMLButtonElement>,
    index: number,
    initialPoints: { x: number; y: number }[]
  ) {
    if (!editable) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = { pointerId: e.pointerId, index, points: initialPoints };
    setLiveWaypoints(initialPoints);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function moveWaypointDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const pt = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const next = drag.points.map((item, idx) => (idx === drag.index ? pt : item));
    drag.points = next;
    setLiveWaypoints(next);
  }

  function endWaypointDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalPoints = drag.points;
    setLiveWaypoints(null);
    data?.onWaypointsChange?.(id, finalPoints);
  }

  const segmentPoints = [{ x: sourceX, y: sourceY }, ...activeWaypoints, { x: targetX, y: targetY }];
  const hasCenterLabel = Boolean(data?.label || editingLabel);
  const midHandles =
    selected && editable && activeWaypoints.length < 12
      ? segmentPoints.slice(0, -1).map((start, idx) => {
          const end = segmentPoints[idx + 1]!;
          const t = hasCenterLabel && activeWaypoints.length === 0 ? 0.25 : 0.5;
          return {
            insertAt: idx,
            x: start.x + (end.x - start.x) * t,
            y: start.y + (end.y - start.y) * t
          };
        })
      : [];

  return (
    <>
      <BaseEdge
        id={id}
        path={geom.path}
        style={{
          ...style,
          stroke,
          strokeWidth: selected ? Math.max(2.5, strokeWidth) : strokeWidth,
          strokeDasharray: data?.dashed ? "6 4" : undefined
        }}
      />
      <path
        d={geom.path}
        fill="none"
        stroke="transparent"
        strokeWidth={18}
        className="diagram-edge-hit"
        onDoubleClick={(e) => {
          if (!editable) return;
          e.stopPropagation();
          setEditingLabel(true);
        }}
      />
      {arrow !== "none" && (
        <polygon
          points="0,0 -9,-4.5 -9,4.5"
          transform={`translate(${targetX} ${targetY}) rotate(${geom.endAngle})`}
          fill={stroke}
          className="diagram-edge-arrow"
        />
      )}
      {arrow === "double" && (
        <polygon
          points="0,0 -9,-4.5 -9,4.5"
          transform={`translate(${sourceX} ${sourceY}) rotate(${geom.startAngle + 180})`}
          fill={stroke}
          className="diagram-edge-arrow"
        />
      )}
      {(data?.label || editingLabel) && (
        <EdgeLabelRenderer>
          <div
            className={`diagram-edge-label nodrag nopan ${selected ? "is-selected" : ""}`}
            style={{
              fontSize: DEFAULT_DIAGRAM_FONT_SIZE,
              transform: `translate(-50%, -50%) translate(${geom.labelX}px, ${geom.labelY}px)`
            }}
            onDoubleClick={(e) => {
              if (!editable) return;
              e.stopPropagation();
              setEditingLabel(true);
            }}
          >
            {editingLabel ? (
              <input
                ref={inputRef}
                className="diagram-edge-label-input nodrag nopan nowheel"
                aria-label="Edit connection label"
                value={draftLabel}
                maxLength={120}
                onChange={(e) => setDraftLabel(e.target.value)}
                onBlur={() => {
                  setEditingLabel(false);
                  data?.onLabelChange?.(id, draftLabel);
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Escape") {
                    setEditingLabel(false);
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    setEditingLabel(false);
                    data?.onLabelChange?.(id, draftLabel);
                  }
                }}
              />
            ) : (
              <span>{data?.label}</span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
      {selected && editable && (
        <EdgeLabelRenderer>
          {activeWaypoints.map((pt, index) => (
            <button
              key={`wp-${index}`}
              type="button"
              className="diagram-waypoint-handle nodrag nopan"
              title="Drag to move waypoint · Double-click to remove"
              aria-label={`Waypoint ${index + 1}`}
              style={{ transform: `translate(-50%, -50%) translate(${pt.x}px, ${pt.y}px)` }}
              onPointerDown={(e) => startWaypointDrag(e, index, [...activeWaypoints])}
              onPointerMove={moveWaypointDrag}
              onPointerUp={endWaypointDrag}
              onPointerCancel={endWaypointDrag}
              onDoubleClick={(e) => {
                e.stopPropagation();
                data?.onWaypointsChange?.(
                  id,
                  activeWaypoints.filter((_, i) => i !== index)
                );
              }}
            />
          ))}
          {midHandles.map((mid) => (
            <button
              key={`mid-${mid.insertAt}`}
              type="button"
              className="diagram-waypoint-add nodrag nopan"
              title="Drag to bend connection"
              aria-label="Insert waypoint"
              style={{ transform: `translate(-50%, -50%) translate(${mid.x}px, ${mid.y}px)` }}
              onPointerDown={(e) => {
                const inserted = [
                  ...activeWaypoints.slice(0, mid.insertAt),
                  { x: mid.x, y: mid.y },
                  ...activeWaypoints.slice(mid.insertAt)
                ];
                startWaypointDrag(e, mid.insertAt, inserted);
              }}
              onPointerMove={moveWaypointDrag}
              onPointerUp={endWaypointDrag}
              onPointerCancel={endWaypointDrag}
            >
              <Plus size={11} />
            </button>
          ))}
        </EdgeLabelRenderer>
      )}
    </>
  );
});
