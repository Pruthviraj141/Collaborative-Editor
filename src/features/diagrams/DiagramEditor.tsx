import { useDropdown } from "../../lib/useDropdown";
import { useFrameNodeChanges } from "./useFrameNodeChanges";
import { useCanvasWheel } from "./useCanvasWheel";
import { CANVAS_SCROLL_SPEED, CANVAS_MIN_ZOOM, CANVAS_MAX_ZOOM } from "./viewport";
import { DEFAULT_DIAGRAM_FONT_SIZE } from "./defaults";
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  applyEdgeChanges,
  applyNodeChanges,
  useNodesInitialized,
  useReactFlow,
  useViewport,
  SelectionMode,
  type NodeChange,
  type Connection,
  type ConnectionLineComponentProps,
  type ReactFlowInstance
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Download,
  Expand,
  FolderOpen,
  LayoutTemplate,
  Layers,
  Magnet,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Plus,
  Redo2,
  Sparkles,
  Sun,
  Undo2,
  Workflow,
  X
} from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode
} from "react";
import { UndoManager, type Doc } from "yjs";
import type { Awareness } from "y-protocols/awareness";
import { diagram, randomId, setDiagramTitle, setEdge, setNode } from "../../../shared/diagrams";
import {
  graph,
  SHAPE_KINDS,
  type GraphEdge,
  type GraphNode,
  type ShapeKind
} from "../../../shared/graph";
import { layoutGraph } from "../../../shared/layout";
import {
  DiagramInspector,
  LayersPanel,
  type AlignAxis,
  type DistributeAxis
} from "./DiagramInspector";
import {
  DiagramToolbar,
  TOOL_SHORTCUTS,
  type DiagramTool,
  type PencilSettings
} from "./DiagramToolbar";
import { diagramPaint } from "./diagramPaint";
import { downloadFile, exportFilename } from "../../lib/download";
import { readDocumentAsset } from "../../lib/api";
import { rasterizePng } from "../../lib/exportImage";
import { drawingBox, drawingLine } from "./drawingGeometry";
import { ShapeNode, type ShapeFlowNode, type ShapeNodeData } from "./ShapeNode";
import SmartEdge, { type ConnectedEdge } from "./SmartEdge";
import {
  buildEdgeGeometry,
  computeSmartSnap,
  connectionPointCount,
  defaultNodeDimensions,
  defaultNodeLabel,
  findConnectableNodeAtPoint,
  nodeBounds,
  pickBestHandlePair,
  pickNearestHandle,
  remapEdgeHandlesForNode,
  separateParallelEdge,
  smoothStrokeSvgPath,
  type SnapGuide
} from "./geometry";
import {
  recognizeSmartPenStrokes,
  terminateSmartPenWorker,
  warmSmartPenRecognizer,
  type SmartStroke
} from "./smartPen";
import { appendGraph, useDiagramTitle, useGraph } from "./model";

const DIAGRAM_THEME_STORAGE_KEY = "writerflow:diagram-theme";

const TemplateModal = lazy(() => import("./TemplateModal"));

const nodeTypes = { shape: ShapeNode };
const edgeTypes = { smart: SmartEdge };

function sameFields(a: object, b: object) {
  return Object.keys(a).length === Object.keys(b).length &&
    Object.entries(b).every(([key, value]) => Object.is((a as Record<string, unknown>)[key], value));
}

function retainArray<T>(previous: T[], next: T[]): T[] {
  return previous.length === next.length && next.every((item, index) => item === previous[index]) ? previous : next;
}


function LiveConnectionLine({
  fromX,
  fromY,
  toX,
  toY,
  fromPosition,
  toPosition,
  connectionStatus
}: ConnectionLineComponentProps) {
  const sideFrom =
    fromPosition === "top" || fromPosition === "bottom" || fromPosition === "left"
      ? fromPosition
      : "right";
  const sideTo =
    toPosition === "top" || toPosition === "bottom" || toPosition === "right"
      ? toPosition
      : "left";
  const geom = buildEdgeGeometry({
    sourceX: fromX,
    sourceY: fromY,
    targetX: toX,
    targetY: toY,
    sourceSide: sideFrom,
    targetSide: sideTo,
    route: "free"
  });
  const isValid = connectionStatus === "valid";
  return (
    <g>
      <path
        d={geom.path}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={isValid ? 2.5 : 2}
        strokeDasharray={isValid ? undefined : "6 4"}
      />
      <polygon
        points="0,0 -10,-5 -10,5"
        transform={`translate(${toX} ${toY}) rotate(${geom.endAngle})`}
        fill="var(--accent)"
      />
    </g>
  );
}

function InitialFit({ nodeCount }: { nodeCount: number }) {
  const initialized = useNodesInitialized();
  const flow = useReactFlow();
  const hadInitialNodes = useRef(nodeCount > 0);
  const fitted = useRef(false);
  useEffect(() => {
    if (!hadInitialNodes.current || !initialized || fitted.current || nodeCount === 0) return;
    fitted.current = true;
    void flow.fitView({ maxZoom: 1.05, padding: 0.22 });
  }, [flow, initialized, nodeCount]);
  return null;
}

function ZoomDisplay() {
  const { zoom } = useViewport();
  return <span>{Math.round(zoom * 100)}%</span>;
}

type DrawingGesture = {
  pointerId: number;
  tool: DiagramTool;
  flowStart: { x: number; y: number };
  flowEnd: { x: number; y: number };
  screenStart: { x: number; y: number };
  screenEnd: { x: number; y: number };
  constrain: boolean;
  flowPoints?: { x: number; y: number }[];
  screenPoints?: { x: number; y: number }[];
  sourceNodeId?: string;
  rawStart: { x: number; y: number };
  rawEnd: { x: number; y: number };
};

function DrawingPreview({ gesture, zoom }: { gesture: DrawingGesture; zoom: number }) {
  const toScreen = (point: { x: number; y: number }) => ({
    x: gesture.screenStart.x + (point.x - gesture.rawStart.x) * zoom,
    y: gesture.screenStart.y + (point.y - gesture.rawStart.y) * zoom
  });
  if (gesture.tool === "arrow" || gesture.tool === "line") {
    const start = toScreen(gesture.flowStart);
    const snapped = drawingLine(gesture.flowStart, gesture.flowEnd, gesture.constrain);
    const end = toScreen(gesture.tool === "arrow" && gesture.sourceNodeId ? gesture.rawEnd : snapped.end);
    const angle = Math.atan2(end.y - start.y, end.x - start.x) * 180 / Math.PI;
    return (
      <svg width="100%" height="100%">
        <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke="var(--accent)" strokeWidth={2} strokeDasharray="6 4" />
        {gesture.tool === "arrow" && (
          <path d="M 0 0 L -10 -5 L -10 5 Z" transform={`translate(${end.x} ${end.y}) rotate(${angle})`} fill="var(--accent)" />
        )}
      </svg>
    );
  }
  const box = drawingBox(gesture.flowStart, gesture.flowEnd, gesture.tool === "diamond" || gesture.constrain);
  const { x, y } = toScreen(box);
  return (
    <div
      className={`diagram-ghost-box shape-${gesture.tool}`}
      style={{ left: x, top: y, width: box.width * zoom, height: box.height * zoom }}
    >
      {box.width * zoom > 30 && box.height * zoom > 20 && (
        <span className="diagram-ghost-dims">{Math.round(box.width)} × {Math.round(box.height)}</span>
      )}
    </div>
  );
}

export default function DiagramEditor(props: {
  doc: Doc;
  id: string;
  editable: boolean;
  documentId?: string;
  getToken?: () => string;
  awareness?: Awareness | null;
  voiceSlot?: ReactNode;
  close: () => void;
}) {
  return (
    <ReactFlowProvider>
      <DiagramWorkspace {...props} />
    </ReactFlowProvider>
  );
}

function DiagramWorkspace({
  doc,
  id,
  editable,
  documentId,
  getToken,
  awareness,
  voiceSlot,
  close
}: {
  doc: Doc;
  id: string;
  editable: boolean;
  documentId?: string;
  getToken?: () => string;
  awareness?: Awareness | null;
  voiceSlot?: ReactNode;
  close: () => void;
}) {
  const value = useGraph(doc, id);
  const diagramTitle = useDiagramTitle(doc, id);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(diagramTitle);
  const titleCancelledRef = useRef(false);
  useEffect(() => {
    if (!editingTitle) setTitleDraft(diagramTitle);
  }, [diagramTitle, editingTitle]);
  const reactFlow = useReactFlow<ShapeFlowNode, ConnectedEdge>();
  const flowInstance = useRef<ReactFlowInstance<ShapeFlowNode, ConnectedEdge> | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  useCanvasWheel(stageRef);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    workspaceRef.current?.focus({ preventScroll: true });
  }, [id]);

  const [tool, setTool] = useState<DiagramTool>(editable ? "select" : "hand");
  const [spacePanning, setSpacePanning] = useState(false);
  const shiftTap = useRef(false);
  useEffect(() => {
    const release = () => {
      shiftTap.current = false;
      setSpacePanning(false);
    };
    const onKeyUp = (event: KeyboardEvent) => { if (event.code === "Space") release(); };
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", release);
    };
  }, []);
  const [snap, setSnap] = useState(true);
  const [layersOpen, setLayersOpen] = useState(false);
  const [inspectorDismissed, setInspectorDismissed] = useState(false);
  const [menuOpen, setMenuOpen] = useState<"templates" | "export" | null>(null);
  const exportMenu = useDropdown(menuOpen === "export", useCallback(() => setMenuOpen(null), []));
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [diagramTheme, setDiagramTheme] = useState<"light" | "dark">(() => {
    try {
      const saved = localStorage.getItem(DIAGRAM_THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch {
      // Ignore storage access errors
    }
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  });
  const toggleDiagramTheme = useCallback(() => {
    setDiagramTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(DIAGRAM_THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);
  const [pencilSettings, setPencilSettings] = useState<PencilSettings>({
    color: "#176451",
    thickness: 2.5,
    style: "solid",
    smart: false
  });
  const smartTimerRef = useRef<number | null>(null);
  const pendingSmartStrokesRef = useRef<SmartStroke[]>([]);
  const diagramThemeRef = useRef(diagramTheme);
  diagramThemeRef.current = diagramTheme;
  const [previewGesture, setPreviewGesture] = useState<DrawingGesture | null>(null);
  const [hoverTargetNodeId, setHoverTargetNodeId] = useState<string | null>(null);
  const [guides, setGuides] = useState<SnapGuide[]>([]);
  const [nodes, setNodes] = useState<ShapeFlowNode[]>([]);
  const [edges, setEdges] = useState<ConnectedEdge[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<
    { clientId: number; x: number; y: number; name: string; color: string }[]
  >([]);

  const gestureRef = useRef<DrawingGesture | null>(null);
  const previewFrame = useRef<number | null>(null);
  const cancelDrawing = useCallback((pointerId?: number) => {
    const gesture = gestureRef.current;
    if (!gesture || (pointerId !== undefined && gesture.pointerId !== pointerId)) return;
    gestureRef.current = null;
    if (previewFrame.current !== null) {
      cancelAnimationFrame(previewFrame.current);
      previewFrame.current = null;
    }
    const stage = stageRef.current;
    if (stage?.hasPointerCapture(gesture.pointerId)) stage.releasePointerCapture(gesture.pointerId);
    setPreviewGesture(null);
    setHoverTargetNodeId(null);
  }, []);

  useEffect(() => {
    const abort = () => cancelDrawing();
    window.addEventListener("blur", abort);
    return () => {
      window.removeEventListener("blur", abort);
      if (previewFrame.current !== null) cancelAnimationFrame(previewFrame.current);
    };
  }, [cancelDrawing]);

  const handleDragRef = useRef<{ nodeId: string; handleId: string | null } | null>(null);
  const didConnectRef = useRef(false);
  const movingIdsRef = useRef(new Set<string>());
  const originRef = useRef(Symbol("diagram-editor"));
  const undoRef = useRef<UndoManager | null>(null);
  const clipboardRef = useRef<{ nodes: GraphNode[]; edges: GraphEdge[] } | null>(null);
  const cursorThrottleRef = useRef(0);

  const tx = useCallback(
    (apply: () => void) => {
      if (!editable) return;
      doc.transact(apply, originRef.current);
    },
    [doc, editable]
  );

  const flushSmartPenQueue = useCallback(async () => {
    if (smartTimerRef.current !== null) {
      window.clearTimeout(smartTimerRef.current);
      smartTimerRef.current = null;
    }
    const batch = pendingSmartStrokesRef.current.splice(0);
    if (!batch.length || !editable) return;
    const actions = await recognizeSmartPenStrokes(batch);
    if (!actions.length) return;
    tx(() => {
      const maps = diagram(doc, id);
      const maxLayer = [...maps.nodes.values()].reduce((m, entry) => {
        const layer = entry instanceof Map ? Number(entry.get("layer") ?? 0) : 0;
        return Math.max(m, Number.isFinite(layer) ? layer : 0);
      }, 0);
      let layerOffset = 1;
      for (const action of actions) {
        if (!action.strokeIds.every((sid) => maps.nodes.has(sid))) continue;
        for (const sid of action.strokeIds) {
          maps.nodes.delete(sid);
        }
        const convertedId = randomId();
        if (action.type === "text") {
          const isDefaultInk = action.color === "#176451" && diagramThemeRef.current === "dark";
          setNode(doc, id, convertedId, {
            shape: "text",
            label: action.label,
            handwriting: true,
            x: action.x,
            y: action.y,
            width: Math.min(2400, Math.max(48, action.width)),
            height: Math.min(2400, Math.max(28, action.height)),
            fontSize: action.fontSize,
            fontWeight: 500,
            align: "left",
            ...(isDefaultInk ? {} : { textColor: action.color }),
            layer: maxLayer + layerOffset
          });
        } else if (action.shape.kind === "line") {
          setNode(doc, id, convertedId, {
            shape: "line",
            label: "",
            x: action.shape.x,
            y: action.shape.y,
            width: Math.min(2400, Math.max(24, action.shape.width)),
            height: action.shape.height,
            lineAngle: action.shape.angle,
            lineArrow: "none",
            border: action.color,
            borderWidth: Math.max(1.5, Math.min(12, action.thickness)),
            layer: maxLayer + layerOffset
          });
        } else {
          setNode(doc, id, convertedId, {
            shape: action.shape.kind,
            label: "",
            x: action.shape.x,
            y: action.shape.y,
            width: Math.min(2400, Math.max(32, action.shape.width)),
            height: Math.min(2400, Math.max(32, action.shape.height)),
            border: action.color,
            borderWidth: Math.max(1.5, Math.min(12, action.thickness)),
            layer: maxLayer + layerOffset
          });
        }
        layerOffset += 1;
      }
    });
  }, [doc, editable, id, tx]);

  useEffect(() => {
    if (pencilSettings.smart) warmSmartPenRecognizer();
  }, [pencilSettings.smart]);

  useEffect(() => {
    if (tool !== "pencil" && pendingSmartStrokesRef.current.length > 0) {
      void flushSmartPenQueue();
    }
  }, [flushSmartPenQueue, tool]);

  useEffect(() => {
    return () => {
      if (smartTimerRef.current !== null) window.clearTimeout(smartTimerRef.current);
      terminateSmartPenWorker();
    };
  }, []);

  useEffect(() => {
    const maps = diagram(doc, id);
    const manager = new UndoManager([maps.nodes, maps.edges, maps.meta], {
      trackedOrigins: new Set([originRef.current])
    });
    undoRef.current = manager;
    return () => manager.destroy();
  }, [doc, id]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Broadcast & subscribe to diagram awareness cursors
  useEffect(() => {
    if (!awareness) return;
    const refresh = (changes?: { added: number[]; updated: number[]; removed: number[] }) => {
      if (changes && [...changes.added, ...changes.updated, ...changes.removed].every((clientId) => clientId === awareness.clientID)) return;
      const cursors: { clientId: number; x: number; y: number; name: string; color: string }[] =
        [];
      for (const [clientId, state] of awareness.getStates()) {
        if (clientId === awareness.clientID) continue;
        const d = state.diagram as { id?: string; x?: number; y?: number } | undefined;
        const user = state.user as { name?: string; color?: string } | undefined;
        if (
          d?.id === id &&
          typeof d.x === "number" &&
          typeof d.y === "number" &&
          typeof user?.name === "string"
        ) {
          cursors.push({
            clientId,
            x: d.x,
            y: d.y,
            name: user.name,
            color: user.color ?? "#0f766e"
          });
        }
      }
      setRemoteCursors((previous) => previous.length === cursors.length && previous.every((cursor, index) => sameFields(cursor, cursors[index]!)) ? previous : cursors);
    };
    awareness.on("change", refresh);
    refresh();
    return () => {
      awareness.off("change", refresh);
      awareness.setLocalStateField("diagram", null);
    };
  }, [awareness, id]);

  const handleUploadImage = useCallback(
    async (nodeId: string, chosen: File) => {
      if (!editable || !documentId || !getToken) return;
      try {
        const res = await fetch(`/api/documents/${documentId}/assets`, {
          method: "POST",
          headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": chosen.type },
          body: chosen
        });
        const data = (await res.json()) as { id?: string; error?: string };
        if (!res.ok || !data.id) throw new Error(data.error ?? "Upload failed.");
        tx(() => setNode(doc, id, nodeId, { assetId: data.id, label: chosen.name }));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not upload image.");
      }
    },
    [doc, documentId, editable, getToken, id, tx]
  );

  const handleCommitLabel = useCallback(
    (nodeId: string, label: string) => {
      tx(() => setNode(doc, id, nodeId, { label }));
      setEditingNodeId(null);
    },
    [doc, id, tx]
  );

  const handleResizeCommit = useCallback(
    (nodeId: string, x: number, y: number, width: number, height: number) => {
      tx(() =>
        setNode(doc, id, nodeId, {
          x: Math.round(x),
          y: Math.round(y),
          width: Math.min(2400, Math.max(24, Math.round(width))),
          height: Math.min(2400, Math.max(24, Math.round(height)))
        })
      );
    },
    [doc, id, tx]
  );

  const handleLinePointsCommit = useCallback(
    (nodeId: string, x: number, y: number, width: number, lineAngle: number) => {
      tx(() =>
        setNode(doc, id, nodeId, {
          x: Math.round(x),
          y: Math.round(y),
          width: Math.round(width),
          lineAngle
        })
      );
    },
    [doc, id, tx]
  );

  const handleEdgeLabelChange = useCallback(
    (edgeId: string, label: string) => {
      tx(() => setEdge(doc, id, edgeId, { label }));
    },
    [doc, id, tx]
  );

  const handleEdgeWaypointsChange = useCallback(
    (edgeId: string, waypoints: { x: number; y: number }[]) => {
      tx(() => setEdge(doc, id, edgeId, { waypoints }));
    },
    [doc, id, tx]
  );

  const selectedNodeIdsRef = useRef<string[]>([]);
  selectedNodeIdsRef.current = selectedNodeIds;
  const selectedEdgeIdRef = useRef<string | null>(null);
  selectedEdgeIdRef.current = selectedEdgeId;

  const cancelNodeEdit = useCallback(() => setEditingNodeId(null), []);

  // Patch changed records and retain untouched render references during collaboration.
  useEffect(() => {
    const selectedSet = new Set(selectedNodeIdsRef.current);
    setNodes((previous) => {
      const lookup = new Map(previous.map((node) => [node.id, node]));
      const next = value.nodes.map<ShapeFlowNode>((node) => {
        const current = lookup.get(node.id);
        const box = nodeBounds(node);
        const data: ShapeNodeData = {
          ...node,
          width: box.width,
          height: box.height,
          editable,
          editing: editingNodeId === node.id,
          documentId,
          getToken,
          isConnectionTarget: hoverTargetNodeId === node.id,
          onStartEdit: setEditingNodeId,
          onCommitLabel: handleCommitLabel,
          onCancelEdit: cancelNodeEdit,
          onResizeCommit: handleResizeCommit,
          onLinePointsCommit: handleLinePointsCommit,
          onUploadImage: handleUploadImage
        };
        const position = movingIdsRef.current.has(node.id) && current
          ? current.position
          : current?.position.x === box.x && current.position.y === box.y
            ? current.position : { x: box.x, y: box.y };
        const zIndex = node.layer ?? (node.shape === "frame" ? -10 : 1);
        if (current && sameFields(current.data, data) && current.position === position &&
            current.width === box.width && current.height === box.height && current.zIndex === zIndex) return current;
        return {
          ...current,
          id: node.id,
          type: "shape",
          data,
          selected: current?.selected ?? selectedSet.has(node.id),
          zIndex,
          position,
          width: box.width,
          height: box.height
        };
      });
      return retainArray(previous, next);
    });
    setEdges((previous) => {
      const lookup = new Map(previous.map((edge) => [edge.id, edge]));
      const next = value.edges.map<ConnectedEdge>((item) => {
        const current = lookup.get(item.id!);
        const data = {
          ...item, editable, onLabelChange: handleEdgeLabelChange,
          onWaypointsChange: handleEdgeWaypointsChange
        };
        if (current?.data && sameFields(current.data, data) && current.reconnectable === editable) return current;
        return {
          ...current,
          id: item.id!,
          source: item.source,
          target: item.target,
          sourceHandle: item.sourceHandle ?? undefined,
          targetHandle: item.targetHandle ?? undefined,
          reconnectable: editable,
          selected: current?.selected ?? selectedEdgeIdRef.current === item.id,
          type: "smart",
          data
        };
      });
      return retainArray(previous, next);
    });
  }, [
    cancelNodeEdit,
    documentId,
    editable,
    editingNodeId,
    getToken,
    handleCommitLabel,
    handleEdgeLabelChange,
    handleEdgeWaypointsChange,
    handleLinePointsCommit,
    handleResizeCommit,
    handleUploadImage,
    hoverTargetNodeId,
    value
  ]);

  const selectSingleNode = useCallback((nodeId: string | null) => {
    setSelectedEdgeId(null);
    setSelectedNodeIds(nodeId ? [nodeId] : []);
    setInspectorDismissed(false);
    setNodes((items) => items.map((node) => {
      const selected = node.id === nodeId;
      return Boolean(node.selected) === selected ? node : { ...node, selected };
    }));
    setEdges((items) => items.map((e) => ({ ...e, selected: false })));
  }, []);

  const selectSingleEdge = useCallback((id: string) => {
    setSelectedNodeIds([]);
    setSelectedEdgeId(id);
    setInspectorDismissed(false);
    setNodes((items) => items.map((node) => node.selected ? { ...node, selected: false } : node));
    setEdges((items) => items.map((edge) => {
      const selected = edge.id === id;
      return Boolean(edge.selected) === selected ? edge : { ...edge, selected };
    }));
  }, []);

  const createShape = useCallback(
    (
      shape: ShapeKind,
      pos: { x: number; y: number },
      opts?: {
        width?: number;
        height?: number;
        lineAngle?: number;
        lineArrow?: "none" | "single" | "double";
        points?: { x: number; y: number }[];
        border?: string;
        borderWidth?: number;
        freehandStyle?: "solid" | "dashed" | "dotted";
        handwriting?: boolean;
        textColor?: string;
        fontSize?: number;
        brandIcon?: string;
        label?: string;
      }
    ) => {
      if (!editable) return null;
      if (value.nodes.length >= 150) {
        setError("Maximum of 150 shapes reached in this diagram.");
        return null;
      }
      const defaults = defaultNodeDimensions(shape);
      const width = Math.min(2400, Math.max(4, Math.round(opts?.width ?? defaults.width)));
      const height = Math.min(2400, Math.max(4, Math.round(opts?.height ?? defaults.height)));
      const newId = randomId();
      const maxLayer = value.nodes.reduce((m, n) => Math.max(m, n.layer ?? 0), 0);
      const fields: Record<string, unknown> = {
        label: opts?.label ?? defaultNodeLabel(shape),
        fontSize: opts?.fontSize ?? DEFAULT_DIAGRAM_FONT_SIZE,
        shape,
        x: Math.round(pos.x),
        y: Math.round(pos.y),
        width,
        height,
        layer: shape === "frame" ? -10 : maxLayer + 1
      };
      if (opts?.brandIcon !== undefined) fields.brandIcon = opts.brandIcon;
      if (opts?.lineAngle !== undefined) fields.lineAngle = opts.lineAngle;
      if (opts?.lineArrow !== undefined) fields.lineArrow = opts.lineArrow;
      if (opts?.points !== undefined) fields.points = opts.points;
      if (opts?.border !== undefined) fields.border = opts.border;
      if (opts?.borderWidth !== undefined) fields.borderWidth = opts.borderWidth;
      if (opts?.freehandStyle !== undefined) fields.freehandStyle = opts.freehandStyle;
      if (opts?.handwriting !== undefined) fields.handwriting = opts.handwriting;
      if (opts?.textColor !== undefined) fields.textColor = opts.textColor;

      tx(() => setNode(doc, id, newId, fields));
      if (shape !== "freehand") selectSingleNode(newId);
      return newId;
    },
    [doc, editable, id, selectSingleNode, tx, value.nodes]
  );

  const handleInsertBrandIcon = useCallback((icon: { slug: string; name: string }) => {
    const box = stageRef.current?.getBoundingClientRect();
    const center = box
      ? reactFlow.screenToFlowPosition({
          x: box.left + box.width / 2,
          y: box.top + box.height / 2
        })
      : { x: 160, y: 160 };
    const defaults = defaultNodeDimensions("rounded");
    createShape(
      "rounded",
      {
        x: center.x - defaults.width / 2,
        y: center.y - defaults.height / 2
      },
      { brandIcon: icon.slug, label: icon.name }
    );
    setTool("select");
  }, [createShape, reactFlow]);
  const handleSelectTool = useCallback((next: DiagramTool) => {
    cancelDrawing();
    setTool(next);
    setMenuOpen(null);
    workspaceRef.current?.focus({ preventScroll: true });
  }, [cancelDrawing]);
  const closeInspector = useCallback(() => setInspectorDismissed(true), []);

  const patchNode = useCallback(
    (nodeId: string, patch: Partial<GraphNode>) => {
      const target = value.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      tx(() => {
        setNode(doc, id, nodeId, patch as Record<string, unknown>);
        if (patch.handles !== undefined) {
          const prevCount = connectionPointCount(target.handles);
          const nextCount = connectionPointCount(patch.handles);
          if (prevCount !== nextCount) {
            const box = nodeBounds(target);
            const remapped = remapEdgeHandlesForNode(
              value.edges,
              nodeId,
              target.shape ?? "rectangle",
              prevCount,
              nextCount,
              box.width,
              box.height
            );
            for (const edge of remapped) {
              const prev = value.edges.find((e) => e.id === edge.id);
              if (
                prev &&
                (prev.sourceHandle !== edge.sourceHandle ||
                  prev.targetHandle !== edge.targetHandle)
              ) {
                setEdge(doc, id, edge.id!, {
                  sourceHandle: edge.sourceHandle ?? null,
                  targetHandle: edge.targetHandle ?? null
                });
              }
            }
          }
        }
      });
    },
    [doc, id, tx, value.edges, value.nodes]
  );

  const patchMultipleNodes = useCallback(
    (nodeIds: string[], patch: Partial<GraphNode>) => {
      tx(() => {
        for (const nodeId of nodeIds) {
          setNode(doc, id, nodeId, patch as Record<string, unknown>);
        }
      });
    },
    [doc, id, tx]
  );

  const patchEdge = useCallback(
    (edgeId: string, patch: Partial<GraphEdge>) => {
      tx(() => setEdge(doc, id, edgeId, patch as Record<string, unknown>));
    },
    [doc, id, tx]
  );

  const duplicateNodes = useCallback(
    (nodeIds: string[]) => {
      if (!editable || !nodeIds.length) return;
      const idSet = new Set(nodeIds);
      const copiedNodes = value.nodes.filter((n) => idSet.has(n.id));
      const copiedEdges = value.edges.filter(
        (e) => idSet.has(e.source) && idSet.has(e.target)
      );
      if (
        value.nodes.length + copiedNodes.length > 150 ||
        value.edges.length + copiedEdges.length > 300
      ) {
        setError("Duplicating would exceed diagram size limits.");
        return;
      }
      const created = appendGraph(
        doc,
        id,
        {
          nodes: copiedNodes.map((n) => ({
            ...n,
            x: (n.x ?? 0) + 28,
            y: (n.y ?? 0) + 28
          })),
          edges: copiedEdges
        },
        originRef.current
      );
      if (created.length) {
        const createdSet = new Set(created);
        setSelectedNodeIds(created);
        setSelectedEdgeId(null);
        setNodes((items) => items.map((n) => ({ ...n, selected: createdSet.has(n.id) })));
        setEdges((items) => items.map((e) => ({ ...e, selected: false })));
      }
    },
    [doc, editable, id, value.edges, value.nodes]
  );

  const runAutoLayout = useCallback(() => {
    if (!editable || !value.nodes.length) return;
    const next = layoutGraph(value, { force: true, createFrames: true });
    tx(() => {
      const maps = diagram(doc, id);
      const keepIds = new Set(next.nodes.map((n) => n.id));
      for (const existingId of [...maps.nodes.keys()]) {
        if (!keepIds.has(existingId)) maps.nodes.delete(existingId);
      }
      for (const { id: nodeId, ...fields } of next.nodes) {
        setNode(doc, id, nodeId, fields as Record<string, unknown>);
      }
      for (const edge of next.edges) {
        if (!edge.id) continue;
        setEdge(doc, id, edge.id, {
          sourceHandle: edge.sourceHandle ?? null,
          targetHandle: edge.targetHandle ?? null,
          route: edge.route,
          dashed: edge.dashed,
          waypoints: edge.waypoints ?? []
        });
      }
    });
    setTimeout(() => void reactFlow.fitView({ padding: 0.22, duration: 220 }), 50);
  }, [doc, editable, id, reactFlow, tx, value]);

  const deleteSelection = useCallback(() => {
    if (!editable) return;
    if (selectedNodeIds.length) {
      const idSet = new Set(selectedNodeIds);
      tx(() => {
        const maps = diagram(doc, id);
        for (const nodeId of idSet) maps.nodes.delete(nodeId);
        for (const edge of value.edges) {
          if (idSet.has(edge.source) || idSet.has(edge.target)) {
            maps.edges.delete(edge.id!);
          }
        }
      });
      setSelectedNodeIds([]);
    } else if (selectedEdgeId) {
      tx(() => diagram(doc, id).edges.delete(selectedEdgeId));
      setSelectedEdgeId(null);
    }
  }, [doc, editable, id, selectedEdgeId, selectedNodeIds, tx, value.edges]);

  const reorderLayer = useCallback(
    (nodeId: string, mode: "front" | "forward" | "backward" | "back") => {
      const node = value.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      const current = node.layer ?? 0;
      const layers = value.nodes.map((n) => n.layer ?? 0);
      const max = Math.max(0, ...layers);
      const min = Math.min(0, ...layers);
      const next =
        mode === "front"
          ? Math.min(1000, max + 1)
          : mode === "back"
            ? Math.max(-1000, min - 1)
            : mode === "forward"
              ? Math.min(1000, current + 1)
              : Math.max(-1000, current - 1);
      patchNode(nodeId, { layer: next });
    },
    [patchNode, value.nodes]
  );

  const alignSelected = useCallback(
    (axis: AlignAxis) => {
      const targets = value.nodes.filter((n) => selectedNodeIds.includes(n.id));
      if (targets.length < 2) return;
      const boxes = targets.map((n) => ({ node: n, box: nodeBounds(n) }));
      const left = Math.min(...boxes.map((b) => b.box.x));
      const right = Math.max(...boxes.map((b) => b.box.x + b.box.width));
      const top = Math.min(...boxes.map((b) => b.box.y));
      const bottom = Math.max(...boxes.map((b) => b.box.y + b.box.height));
      tx(() => {
        for (const item of boxes) {
          const x =
            axis === "left"
              ? left
              : axis === "right"
                ? right - item.box.width
                : axis === "centerX"
                  ? Math.round((left + right - item.box.width) / 2)
                  : item.box.x;
          const y =
            axis === "top"
              ? top
              : axis === "bottom"
                ? bottom - item.box.height
                : axis === "centerY"
                  ? Math.round((top + bottom - item.box.height) / 2)
                  : item.box.y;
          setNode(doc, id, item.node.id, { x, y });
        }
      });
    },
    [doc, id, selectedNodeIds, tx, value.nodes]
  );

  const distributeSelected = useCallback(
    (axis: DistributeAxis) => {
      const targets = value.nodes.filter((n) => selectedNodeIds.includes(n.id));
      if (targets.length < 3) return;
      const boxes = targets.map((n) => ({ node: n, box: nodeBounds(n) }));
      if (axis === "horizontal") {
        boxes.sort((a, b) => a.box.x - b.box.x);
        const first = boxes[0]!.box.x;
        const last = boxes.at(-1)!.box.x + boxes.at(-1)!.box.width;
        const totalW = boxes.reduce((s, b) => s + b.box.width, 0);
        const gap = (last - first - totalW) / (boxes.length - 1);
        let cursor = first;
        tx(() => {
          for (const item of boxes) {
            setNode(doc, id, item.node.id, { x: Math.round(cursor) });
            cursor += item.box.width + gap;
          }
        });
      } else {
        boxes.sort((a, b) => a.box.y - b.box.y);
        const first = boxes[0]!.box.y;
        const last = boxes.at(-1)!.box.y + boxes.at(-1)!.box.height;
        const totalH = boxes.reduce((s, b) => s + b.box.height, 0);
        const gap = (last - first - totalH) / (boxes.length - 1);
        let cursor = first;
        tx(() => {
          for (const item of boxes) {
            setNode(doc, id, item.node.id, { y: Math.round(cursor) });
            cursor += item.box.height + gap;
          }
        });
      }
    },
    [doc, id, selectedNodeIds, tx, value.nodes]
  );

  // Drawing canvas interactions (click-to-place OR drag-to-draw for shapes, arrow, line, pencil)
  const isDrawingTool = tool !== "select" && tool !== "hand" && !spacePanning;

  const snapFlow = useCallback(
    (pt: { x: number; y: number }) =>
      snap ? { x: Math.round(pt.x / 12) * 12, y: Math.round(pt.y / 12) * 12 } : pt,
    [snap]
  );

  const onStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    shiftTap.current = false;
    if (e.pointerType === "touch" && !e.isPrimary) cancelDrawing();
    if (!editable || !isDrawingTool || gestureRef.current || e.button !== 0 || !e.isPrimary) return;
    const target = e.target as HTMLElement | null;
    if (
      !target?.closest(".react-flow") ||
      target.closest(
        ".diagram-inspector, .diagram-layers-panel, .diagram-floating-toolbar, .diagram-pencil-popover, .diagram-arch-popover, .diagram-zoom-pill, .diagram-top-pills, input, textarea, select, button"
      )
    ) {
      return;
    }
    const stageBounds = stageRef.current?.getBoundingClientRect();
    if (!stageBounds) return;
    const rawFlow = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const flowPt = tool === "pencil" ? rawFlow : snapFlow(rawFlow);
    const screenPt = { x: e.clientX - stageBounds.left, y: e.clientY - stageBounds.top };
    if (tool === "pencil") {
      if (smartTimerRef.current !== null) {
        window.clearTimeout(smartTimerRef.current);
        smartTimerRef.current = null;
      }
      setSelectedNodeIds([]);
      setSelectedEdgeId(null);
    }
    const sourceNode =
      tool === "arrow" ? findConnectableNodeAtPoint(value.nodes, rawFlow) : undefined;

    const gesture: DrawingGesture = {
      pointerId: e.pointerId,
      tool,
      rawStart: rawFlow,
      rawEnd: rawFlow,
      flowStart: flowPt,
      flowEnd: flowPt,
      screenStart: screenPt,
      screenEnd: screenPt,
      constrain: e.shiftKey,
      sourceNodeId: sourceNode?.id,
      ...(tool === "pencil" ? { flowPoints: [flowPt], screenPoints: [screenPt] } : {})
    };
    e.preventDefault();
    e.stopPropagation();
    workspaceRef.current?.focus({ preventScroll: true });
    gestureRef.current = gesture;
    setPreviewGesture(gesture);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Avoid layout reads and remote-cursor renders for local pan/pointer traffic.
    const gesture = gestureRef.current;
    const panning = ((spacePanning || tool === "hand" || !editable) && e.buttons !== 0) || (e.buttons & 6) !== 0;
    const publishCursor = !panning && awareness && Date.now() - cursorThrottleRef.current > 45;
    if (!gesture && !publishCursor) return;
    const stageBounds = stageRef.current?.getBoundingClientRect();
    if (publishCursor && stageBounds) {
      cursorThrottleRef.current = Date.now();
      const flowPt = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      awareness.setLocalStateField("diagram", {
        id,
        x: Math.round(flowPt.x),
        y: Math.round(flowPt.y)
      });
    }

    if (!gesture || gesture.pointerId !== e.pointerId || !stageBounds) return;
    e.preventDefault();
    e.stopPropagation();
    sampleGesture(gesture, e, stageBounds);
    if (previewFrame.current === null) {
      previewFrame.current = requestAnimationFrame(() => {
        previewFrame.current = null;
        const current = gestureRef.current;
        if (!current) return;
        if (current.tool === "arrow" && current.sourceNodeId) {
          const hovered = findConnectableNodeAtPoint(value.nodes, current.rawEnd, current.sourceNodeId);
          setHoverTargetNodeId(hovered?.id ?? null);
        }
        setPreviewGesture({ ...current, screenPoints: current.screenPoints?.slice() });
      });
    }
  };

  function sampleGesture(gesture: DrawingGesture, e: ReactPointerEvent<HTMLDivElement>, bounds: DOMRect) {
    const raw = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const screenPoint = { x: e.clientX - bounds.left, y: e.clientY - bounds.top };
    gesture.rawEnd = raw;
    gesture.flowEnd = gesture.tool === "pencil" ? raw : snapFlow(raw);
    gesture.screenEnd = screenPoint;
    gesture.constrain = e.shiftKey;
    const last = gesture.screenPoints?.at(-1);
    if (last && Math.hypot(screenPoint.x - last.x, screenPoint.y - last.y) >= 2) {
      gesture.flowPoints?.push(raw);
      gesture.screenPoints?.push(screenPoint);
    }
  }

  const onStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const stageBounds = stageRef.current?.getBoundingClientRect();
    if (stageBounds) sampleGesture(gesture, e, stageBounds);
    cancelDrawing(e.pointerId);
    if (!editable) return;

    const dist = Math.hypot(
      gesture.screenEnd.x - gesture.screenStart.x,
      gesture.screenEnd.y - gesture.screenStart.y
    );

    if (gesture.tool === "pencil") {
      const rawPts = gesture.flowPoints ?? [gesture.flowStart];
      if (rawPts.length >= 2 && value.nodes.length < 150) {
        const pts =
          rawPts.length <= 350
            ? rawPts
            : Array.from(
                { length: 350 },
                (_, i) => rawPts[Math.min(rawPts.length - 1, Math.round((i * (rawPts.length - 1)) / 349))]!
              );
        const minX = Math.min(...pts.map((p) => p.x)) - 6;
        const minY = Math.min(...pts.map((p) => p.y)) - 6;
        const width = Math.max(16, Math.max(...pts.map((p) => p.x)) - minX + 6);
        const height = Math.max(16, Math.max(...pts.map((p) => p.y)) - minY + 6);
        if (width <= 2400 && height <= 2400) {
          const relPoints = pts.map((p) => ({ x: p.x - minX, y: p.y - minY }));
          const createdId = createShape(
            "freehand",
            { x: minX, y: minY },
            {
              width,
              height,
              border: pencilSettings.color,
              borderWidth: pencilSettings.thickness,
              freehandStyle: pencilSettings.style,
              points: relPoints
            }
          );
          if (createdId && pencilSettings.smart) {
            pendingSmartStrokesRef.current.push({
              id: createdId,
              x: Math.round(minX),
              y: Math.round(minY),
              width: Math.round(width),
              height: Math.round(height),
              color: pencilSettings.color,
              thickness: pencilSettings.thickness,
              points: relPoints
            });
            if (smartTimerRef.current !== null) window.clearTimeout(smartTimerRef.current);
            smartTimerRef.current = window.setTimeout(() => void flushSmartPenQueue(), 750);
          }
        }
      }
      return;
    }

    if (gesture.tool === "arrow") {
      const sourceNode = gesture.sourceNodeId
        ? value.nodes.find((n) => n.id === gesture.sourceNodeId)
        : undefined;
      const targetNode = findConnectableNodeAtPoint(value.nodes, gesture.rawEnd, gesture.sourceNodeId);
      if (sourceNode && targetNode && value.edges.length < 300) {
        const sourceHandle = pickNearestHandle(sourceNode, gesture.rawStart, false);
        const targetHandle = pickNearestHandle(targetNode, gesture.rawEnd, true);
        const separated = separateParallelEdge(sourceNode, targetNode, value.edges);
        const newEdgeId = randomId();
        tx(() =>
          setEdge(doc, id, newEdgeId, {
            source: sourceNode.id,
            target: targetNode.id,
            sourceHandle,
            targetHandle,
            route: "free",
            arrow: "single",
            ...(separated.waypoints ? { waypoints: separated.waypoints } : {})
          })
        );
        selectSingleEdge(newEdgeId);
        setTool("select");
        return;
      }
    }

    if (gesture.tool === "arrow" || gesture.tool === "line") {
      const arrowType = gesture.tool === "arrow" ? "single" : "none";
      if (dist < 8) {
        const defaults = defaultNodeDimensions("line");
        createShape(
          "line",
          { x: gesture.flowStart.x - defaults.width / 2, y: gesture.flowStart.y - defaults.height / 2 },
          { width: defaults.width, height: defaults.height, lineAngle: 0, lineArrow: arrowType }
        );
      } else {
        const start = gesture.flowStart;
        const { length, angle, end } = drawingLine(start, gesture.flowEnd, gesture.constrain);
        createShape(
          "line",
          { x: (start.x + end.x - length) / 2, y: (start.y + end.y) / 2 - 14 },
          { width: length, height: 28, lineAngle: angle * 180 / Math.PI, lineArrow: arrowType }
        );
      }
      setTool("select");
      return;
    }

    const shape = gesture.tool as ShapeKind;
    const defaults = defaultNodeDimensions(shape);
    if (dist < 8) {
      createShape(shape, {
        x: gesture.flowStart.x - defaults.width / 2,
        y: gesture.flowStart.y - defaults.height / 2
      });
    } else {
      const box = drawingBox(gesture.flowStart, gesture.flowEnd, shape === "diamond" || gesture.constrain);
      createShape(shape, box, box);
    }
    setTool("select");
  };

  const onDragOverCanvas = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!editable) return;
    if (
      e.dataTransfer.types.includes("application/writerflow-shape") ||
      e.dataTransfer.types.includes("application/writerflow-brand-icon")
    ) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    }
  };

  const onDropCanvas = (e: ReactDragEvent<HTMLDivElement>) => {
    if (!editable) return;
    const brandRaw = e.dataTransfer.getData("application/writerflow-brand-icon");
    if (brandRaw) {
      e.preventDefault();
      try {
        const icon = JSON.parse(brandRaw) as { slug: string; name: string };
        const raw = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
        const pt = snapFlow(raw);
        const defaults = defaultNodeDimensions("rounded");
        createShape(
          "rounded",
          { x: pt.x - defaults.width / 2, y: pt.y - defaults.height / 2 },
          { brandIcon: icon.slug, label: icon.name }
        );
        setTool("select");
      } catch {
        // Ignore malformed drag data
      }
      return;
    }
    const shape = e.dataTransfer.getData("application/writerflow-shape") as ShapeKind;
    if (!SHAPE_KINDS.includes(shape)) return;
    e.preventDefault();
    const raw = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const pt = snapFlow(raw);
    const defaults = defaultNodeDimensions(shape);
    createShape(shape, { x: pt.x - defaults.width / 2, y: pt.y - defaults.height / 2 });
    setTool("select");
  };

  const exportImage = async (format: "svg" | "png" | "clipboard") => {
    setError("");
    const svg = import("./exportDiagram").then(({ exportDiagramSvg }) =>
      exportDiagramSvg(value, documentId && getToken
        ? (assetId) => readDocumentAsset(documentId, assetId, getToken())
        : undefined)
    );
    try {
      if (format === "svg") {
        downloadFile(await svg, exportFilename(diagramTitle, "svg"));
      } else {
        const png = svg.then((source) => rasterizePng(source, 4096, 2));
        if (format === "clipboard") {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
        } else {
          downloadFile(await png, exportFilename(diagramTitle, "png"));
        }
      }
    } catch {
      setError(format === "clipboard"
        ? "Could not copy the diagram. Try downloading it as PNG."
        : "Could not export the diagram. Check that its images have loaded and try again.");
    }
  };

  const handleSelectionChange = useCallback(
    (sel: { nodes: ShapeFlowNode[]; edges: ConnectedEdge[] }) => {
      const nextNodes = sel.nodes.map((n) => n.id);
      const nextEdge = sel.edges[0]?.id ?? null;
      setSelectedNodeIds((prev) =>
        prev.length === nextNodes.length && prev.every((v, i) => v === nextNodes[i])
          ? prev
          : nextNodes
      );
      setSelectedEdgeId((prev) => (prev === nextEdge ? prev : nextEdge));
      if (nextNodes.length || nextEdge) setInspectorDismissed(false);
    },
    []
  );

  const snapBounds = useMemo(() => value.nodes.map((node) => ({ id: node.id, ...nodeBounds(node) })), [value.nodes]);
  const applyFrameNodeChanges = useFrameNodeChanges((changes: NodeChange<ShapeFlowNode>[]) => {
    const isResizing = changes.some((c) => c.type === "dimensions");
    const moves = !isResizing
      ? changes.filter((change) => change.type === "position" && change.dragging && change.position)
      : [];
    const move = moves[0];
    if (editable && snap && moves.length === 1 && move.type === "position" && move.position) {
      const box = snapBounds.find((node) => node.id === move.id);
      if (box) {
        const snapped = computeSmartSnap({ ...box, ...move.position }, snapBounds.filter((node) => node.id !== move.id), 7 / reactFlow.getZoom());
        setGuides((previous) => previous.length === snapped.guides.length && previous.every((guide, index) => sameFields(guide, snapped.guides[index]!)) ? previous : snapped.guides);
        changes = changes.map((change) => change === move ? { ...move, position: { x: snapped.x, y: snapped.y } } : change);
      }
    }
    setNodes((current) => applyNodeChanges(changes, current));
    if (!editable) return;
    const finalChanges = changes.filter((change) => change.type === "remove" || (change.type === "position" && change.dragging === false && change.position));
    if (!finalChanges.length) return;
    setGuides((previous) => previous.length ? [] : previous);
    tx(() => {
      const maps = diagram(doc, id);
      for (const change of finalChanges) {
        if (change.type === "position" && change.position) {
          movingIdsRef.current.delete(change.id);
          setNode(doc, id, change.id, { x: Math.round(change.position.x), y: Math.round(change.position.y) });
        } else if (change.type === "remove") {
          maps.nodes.delete(change.id);
          for (const edge of value.edges) {
            if (edge.source === change.id || edge.target === change.id) maps.edges.delete(edge.id!);
          }
        }
      }
    });
  });

  const selectedNodes = useMemo(
    () => value.nodes.filter((n) => selectedNodeIds.includes(n.id)),
    [selectedNodeIds, value.nodes]
  );
  const selectedEdge = useMemo(
    () => value.edges.find((e) => e.id === selectedEdgeId),
    [selectedEdgeId, value.edges]
  );
  const showInspector =
    editable && !inspectorDismissed && (selectedNodes.length > 0 || Boolean(selectedEdge));

  return (
    <div
      ref={workspaceRef}
      className="diagram-workspace"
      data-diagram-theme={diagramTheme}
      role="dialog"
      aria-label="Diagram workspace"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key !== "Shift") shiftTap.current = false;
        const target = e.target as HTMLElement;
        if (e.nativeEvent.isComposing || target.isContentEditable || target.closest("input, select, textarea, [role='textbox']")) return;

        if (e.code === "Space" && !e.ctrlKey && !e.metaKey && !e.altKey &&
            !target.closest("button, a[href], [role=button]")) {
          e.preventDefault();
          if (!e.repeat && !gestureRef.current) setSpacePanning(true);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          if (gestureRef.current) cancelDrawing();
          else if (editingNodeId) setEditingNodeId(null);
          else if (menuOpen) setMenuOpen(null);
          else if (tool !== "select") setTool("select");
          else if (selectedNodeIds.length || selectedEdgeId) {
            selectSingleNode(null);
          } else {
            close();
          }
          return;
        }
        if (e.key === "Enter" && target.closest("button, a[href], [role=button]")) return;
        if (e.key === "Enter" && editable && selectedNodeIds.length === 1 && !editingNodeId) {
          e.preventDefault();
          setEditingNodeId(selectedNodeIds[0]!);
          return;
        }
        if (e.key === "Enter" && editable && selectedEdgeId) {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent("writerflow-edit-edge-label"));
          return;
        }

        const mod = e.metaKey || e.ctrlKey;
        const key = e.key.toLowerCase();

        if (!mod && !e.altKey) {
          if (e.key === "Shift") {
            const drawing = gestureRef.current;
            if (drawing) {
              drawing.constrain = true;
              setPreviewGesture({ ...drawing });
              return;
            }
            shiftTap.current = !e.repeat && !gestureRef.current && !selectedNodeIds.length &&
              !selectedEdgeId && (tool === "select" || tool === "hand");
            return;
          }
          const shortcutTool = !e.shiftKey ? TOOL_SHORTCUTS.get(key) : undefined;
          if (shortcutTool && (editable || shortcutTool === "hand" || shortcutTool === "select")) {
            e.preventDefault();
            handleSelectTool(shortcutTool);
            return;
          }
        }
        if (!mod) return;

        if (key === "z" && editable) {
          e.preventDefault();
          if (e.shiftKey) undoRef.current?.redo();
          else undoRef.current?.undo();
        } else if (key === "y" && editable) {
          e.preventDefault();
          undoRef.current?.redo();
        } else if (key === "d" && editable && selectedNodeIds.length) {
          e.preventDefault();
          duplicateNodes(selectedNodeIds);
        } else if (key === "a") {
          e.preventDefault();
          const allIds = value.nodes.map((n) => n.id);
          setSelectedNodeIds(allIds);
          setSelectedEdgeId(null);
          setNodes((items) => items.map((n) => n.selected ? n : { ...n, selected: true }));
          setEdges((items) => items.map((edge) => edge.selected ? { ...edge, selected: false } : edge));
        } else if (key === "c" && selectedNodeIds.length) {
          e.preventDefault();
          const idSet = new Set(selectedNodeIds);
          clipboardRef.current = {
            nodes: value.nodes.filter((n) => idSet.has(n.id)),
            edges: value.edges.filter((edge) => idSet.has(edge.source) && idSet.has(edge.target))
          };
        } else if (key === "v" && editable && clipboardRef.current) {
          e.preventDefault();
          const copied = clipboardRef.current;
          if (
            copied.nodes.length + value.nodes.length > 150 ||
            copied.edges.length + value.edges.length > 300
          ) {
            setError("Pasting would exceed diagram limits.");
            return;
          }
          const created = appendGraph(
            doc,
            id,
            {
              nodes: copied.nodes.map((n) => ({ ...n, x: (n.x ?? 0) + 32, y: (n.y ?? 0) + 32 })),
              edges: copied.edges
            },
            originRef.current
          );
          if (created.length) {
            const createdSet = new Set(created);
            setSelectedNodeIds(created);
            setSelectedEdgeId(null);
            setNodes((items) => items.map((n) => ({ ...n, selected: createdSet.has(n.id) })));
            setEdges((items) => items.map((e) => ({ ...e, selected: false })));
          }
        } else if (key === "0") {
          e.preventDefault();
          void reactFlow.fitView({ padding: 0.2, duration: 200 });
        }
      }}
      onKeyUp={(e) => {
        if (e.key === "Shift" && gestureRef.current) {
          gestureRef.current.constrain = false;
          setPreviewGesture({ ...gestureRef.current });
        }
        if (e.key === "Shift" && shiftTap.current) {
          shiftTap.current = false;
          handleSelectTool(tool === "hand" ? "select" : "hand");
        }
        if (e.code === "Space") setSpacePanning(false);
      }}
    >
      <header className="diagram-topbar">
        <div className="diagram-topbar-left">
          <button type="button" className="diagram-back-btn" aria-label="Back to document" onClick={close}>
            <X size={16} /> <span className="diagram-btn-text-full">Back to document</span>
            <span className="diagram-btn-text-short">Back</span>
          </button>
          {editingTitle && editable ? (
            <input
              className="diagram-topbar-title-input"
              aria-label="Diagram title"
              value={titleDraft}
              maxLength={120}
              autoFocus
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => {
                if (!titleCancelledRef.current) {
                  setDiagramTitle(doc, id, titleDraft, originRef.current);
                }
                titleCancelledRef.current = false;
                setEditingTitle(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  titleCancelledRef.current = true;
                  setTitleDraft(diagramTitle);
                  setEditingTitle(false);
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="diagram-topbar-title-btn"
              disabled={!editable}
              title={editable ? "Click to rename diagram" : diagramTitle}
              onClick={() => {
                titleCancelledRef.current = false;
                setTitleDraft(diagramTitle);
                setEditingTitle(true);
              }}
            >
              {diagramTitle}
            </button>
          )}
          <span className="diagram-stats">
            {value.nodes.length} {value.nodes.length === 1 ? "shape" : "shapes"}
            {value.edges.length > 0 ? ` · ${value.edges.length} links` : ""}
            {!editable && " · Read only"}
          </span>
        </div>

        <div className="diagram-topbar-right">
          {voiceSlot}
          {editable && (
            <div className="diagram-pill-group">
              <button
                type="button"
                title="Undo (Ctrl/Cmd+Z)"
                aria-label="Undo"
                onClick={() => undoRef.current?.undo()}
              >
                <Undo2 size={16} />
              </button>
              <button
                type="button"
                title="Redo (Ctrl/Cmd+Shift+Z)"
                aria-label="Redo"
                onClick={() => undoRef.current?.redo()}
              >
                <Redo2 size={16} />
              </button>
            </div>
          )}

          {editable && (
            <>
              <button
                type="button"
                title="Auto layout diagram"
                aria-label="Auto layout"
                disabled={value.nodes.length < 2}
                onClick={runAutoLayout}
              >
                <Workflow size={15} /> <span className="diagram-btn-label">Auto layout</span>
              </button>
              <button
                type="button"
                aria-label="Templates"
                aria-expanded={menuOpen === "templates"}
                onClick={() => setMenuOpen(menuOpen === "templates" ? null : "templates")}
              >
                <LayoutTemplate size={15} /> <span className="diagram-btn-label">Templates</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={async (e) => {
                  const input = e.currentTarget;
                  const chosen = input.files?.[0];
                  input.value = "";
                  if (!chosen) return;
                  try {
                    if (chosen.size > 500000) throw new Error();
                    const imported = graph.parse(JSON.parse(await chosen.text()));
                    if (
                      value.nodes.length + imported.nodes.length > 150 ||
                      value.edges.length + imported.edges.length > 300
                    )
                      throw new Error();
                    appendGraph(doc, id, imported, originRef.current);
                  } catch {
                    setError("The JSON file is invalid or exceeds diagram limits.");
                  }
                }}
              />
            </>
          )}

          <div className="diagram-popover-wrap" {...exportMenu}>
            <button
              type="button"
              aria-label="Export"
              aria-haspopup="menu"
              title="Export diagram"
              aria-expanded={menuOpen === "export"}
              onClick={() => setMenuOpen(menuOpen === "export" ? null : "export")}
            >
              <Download size={15} /> <span className="diagram-btn-label">Export</span>
            </button>
            {menuOpen === "export" && (
              <div className="diagram-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(null);
                    void exportImage("png");
                  }}
                >
                  PNG image
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(null);
                    void exportImage("svg");
                  }}
                >
                  SVG vector
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(null);
                    void exportImage("clipboard");
                  }}
                >
                  Copy PNG to clipboard
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(null);
                    downloadFile(
                      new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
                      exportFilename(diagramTitle, "json")
                    );
                  }}
                >
                  JSON data
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label={diagramTheme === "dark" ? "Switch canvas to light theme" : "Switch canvas to dark theme"}
            title={diagramTheme === "dark" ? "Light canvas" : "Dark canvas"}
            onClick={toggleDiagramTheme}
          >
            {diagramTheme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <button
            type="button"
            aria-pressed={layersOpen}
            aria-label="Toggle layers panel"
            onClick={() => setLayersOpen((v) => !v)}
          >
            <Layers size={15} /> <span className="diagram-btn-label">Layers</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="diagram-error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      )}

      <div
        ref={stageRef}
        className={`diagram-stage tool-${spacePanning ? "hand" : tool}`}
        onPointerDownCapture={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUpCapture={onStagePointerUp}
        onPointerCancelCapture={(e) => cancelDrawing(e.pointerId)}
        onLostPointerCapture={(e) => cancelDrawing(e.pointerId)}
        onDragOver={onDragOverCanvas}
        onDrop={onDropCanvas}
      >
        <ReactFlow
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          nodes={nodes}
          edges={edges}
          onInit={(instance) => {
            flowInstance.current = instance;
          }}
          panOnDrag={tool === "hand" || spacePanning || !editable ? true : [1, 2]}
          selectionKeyCode={null}
          multiSelectionKeyCode={["Shift", "Control", "Meta"]}
          selectionOnDrag={editable && tool === "select" && !spacePanning}
          panOnScroll
          panOnScrollSpeed={CANVAS_SCROLL_SPEED}
          zoomOnScroll={false}
          zoomOnPinch
          zoomActivationKeyCode={["Control", "Meta"]}
          panActivationKeyCode={null}
          selectionMode={SelectionMode.Partial}
          nodeDragThreshold={1}
          connectionDragThreshold={1}
          paneClickDistance={1}
          zoomOnDoubleClick={false}
          minZoom={CANVAS_MIN_ZOOM}
          maxZoom={CANVAS_MAX_ZOOM}
          nodesDraggable={editable && tool === "select" && !spacePanning}
          nodesConnectable={editable && tool === "select" && !spacePanning}
          elementsSelectable={tool === "select" && !spacePanning}
          deleteKeyCode={editable && tool === "select" && !spacePanning && !editingNodeId
            ? ["Backspace", "Delete"] : null}
          snapToGrid={false}
          connectionMode={ConnectionMode.Loose}
          connectionRadius={24}
          reconnectRadius={20}
          connectionLineComponent={LiveConnectionLine}
          onSelectionChange={handleSelectionChange}
          onPaneClick={() => {
            setMenuOpen(null);
            setEditingNodeId(null);
            if (tool === "select" && !spacePanning) selectSingleNode(null);
          }}
          onConnectStart={(_event, params) => {
            didConnectRef.current = false;
            if (params.nodeId) {
              handleDragRef.current = {
                nodeId: params.nodeId,
                handleId: params.handleId ?? null
              };
            }
          }}
          onConnect={(connection: Connection) => {
            if (!editable || value.edges.length >= 300) return;
            didConnectRef.current = true;
            const sourceNode = value.nodes.find((n) => n.id === connection.source);
            const targetNode = value.nodes.find((n) => n.id === connection.target);
            const fallback =
              sourceNode && targetNode ? pickBestHandlePair(sourceNode, targetNode) : null;
            const separated =
              sourceNode && targetNode
                ? separateParallelEdge(sourceNode, targetNode, value.edges)
                : {};
            const newId = randomId();
            tx(() =>
              setEdge(doc, id, newId, {
                source: connection.source,
                target: connection.target,
                sourceHandle: connection.sourceHandle ?? fallback?.sourceHandle ?? "right",
                targetHandle: connection.targetHandle ?? fallback?.targetHandle ?? "left-target",
                route: "free",
                arrow: "single",
                ...(separated.waypoints ? { waypoints: separated.waypoints } : {})
              })
            );
            selectSingleEdge(newId);
          }}
          onConnectEnd={(event) => {
            const drag = handleDragRef.current;
            handleDragRef.current = null;
            if (!editable || didConnectRef.current || !drag || value.edges.length >= 300) return;
            const clientPt =
              "changedTouches" in event && event.changedTouches[0]
                ? { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY }
                : "clientX" in event
                  ? { x: event.clientX, y: event.clientY }
                  : null;
            if (!clientPt) return;
            const flowPt = reactFlow.screenToFlowPosition(clientPt);
            const sourceNode = value.nodes.find((n) => n.id === drag.nodeId);
            const targetNode = findConnectableNodeAtPoint(value.nodes, flowPt, drag.nodeId, 16);
            if (!sourceNode || !targetNode) return;
            const sourceHandle = drag.handleId
              ? drag.handleId.replace(/-target$/, "")
              : pickNearestHandle(sourceNode, flowPt, false);
            const targetHandle = pickNearestHandle(targetNode, flowPt, true);
            const separated = separateParallelEdge(sourceNode, targetNode, value.edges);
            const newId = randomId();
            tx(() =>
              setEdge(doc, id, newId, {
                source: sourceNode.id,
                target: targetNode.id,
                sourceHandle,
                targetHandle,
                route: "free",
                arrow: "single",
                ...(separated.waypoints ? { waypoints: separated.waypoints } : {})
              })
            );
            selectSingleEdge(newId);
          }}
          onReconnect={(oldEdge, connection) => {
            if (!editable) return;
            const endpointChanged =
              oldEdge.source !== connection.source || oldEdge.target !== connection.target;
            tx(() =>
              setEdge(doc, id, oldEdge.id, {
                source: connection.source,
                target: connection.target,
                sourceHandle: connection.sourceHandle ?? null,
                targetHandle: connection.targetHandle ?? null,
                ...(endpointChanged ? { waypoints: [] } : {})
              })
            );
          }}
          onEdgesDelete={(deleted) => {
            if (!editable) return;
            tx(() => {
              const { edges: edgeMap } = diagram(doc, id);
              for (const item of deleted) edgeMap.delete(item.id);
            });
            setSelectedEdgeId(null);
          }}
          onNodesChange={(changes) => {
            for (const change of changes) {
              if (change.type === "position" && change.dragging) movingIdsRef.current.add(change.id);
            }
            applyFrameNodeChanges(changes);
          }}
          onEdgesChange={(changes) => {
            setEdges((current) => applyEdgeChanges(changes, current));
          }}
        >
          <InitialFit nodeCount={value.nodes.length} />
          <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} />

          {/* Empty canvas helpful prompt */}
          {value.nodes.length === 0 && (
            <Panel position="top-center" className="diagram-empty-hint">
              <span>
                {editable
                  ? "Choose a shape, then click to place it or drag to size it."
                  : "This diagram has no shapes yet"}
              </span>
              {editable && (
                <button
                  type="button"
                  onClick={() => setMenuOpen("templates")}
                >
                  <FolderOpen size={14} /> Browse 40+ templates
                </button>
              )}
            </Panel>
          )}
        </ReactFlow>

        {/* Alignment snap guides */}
        {guides.length > 0 && flowInstance.current && (
          <svg className="diagram-guides-overlay" aria-hidden="true">
            {guides.map((g, i) => {
              const p1 = flowInstance.current!.flowToScreenPosition(
                g.axis === "x" ? { x: g.pos, y: g.from } : { x: g.from, y: g.pos }
              );
              const p2 = flowInstance.current!.flowToScreenPosition(
                g.axis === "x" ? { x: g.pos, y: g.to } : { x: g.to, y: g.pos }
              );
              const box = stageRef.current?.getBoundingClientRect();
              if (!box) return null;
              return (
                <line
                  key={i}
                  x1={p1.x - box.left}
                  y1={p1.y - box.top}
                  x2={p2.x - box.left}
                  y2={p2.y - box.top}
                  stroke="var(--accent)"
                  strokeWidth={1.25}
                  strokeDasharray="4 3"
                />
              );
            })}
          </svg>
        )}

        {/* Remote collaborator diagram cursors */}
        {remoteCursors.length > 0 && flowInstance.current && stageRef.current && (
          <div className="diagram-remote-cursors" aria-hidden="true">
            {remoteCursors.map((cursor) => {
              const box = stageRef.current!.getBoundingClientRect();
              const screen = flowInstance.current!.flowToScreenPosition({
                x: cursor.x,
                y: cursor.y
              });
              const x = screen.x - box.left;
              const y = screen.y - box.top;
              if (x < 0 || y < 0 || x > box.width || y > box.height) return null;
              return (
                <div
                  key={cursor.clientId}
                  className="diagram-remote-cursor"
                  style={{ transform: `translate(${x}px, ${y}px)`, color: cursor.color }}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16">
                    <path d="M1 1 L6 14 L8.5 8.5 L14 6 Z" fill="currentColor" stroke="#fff" />
                  </svg>
                  <span style={{ background: cursor.color }}>{cursor.name}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Compact pen mode toggle while Pencil is active */}
        {editable && tool === "pencil" && (
          <div className="diagram-pen-mode-pill" role="group" aria-label="Pen recognition mode">
            <button
              type="button"
              aria-pressed={!pencilSettings.smart}
              onClick={() => {
                if (pendingSmartStrokesRef.current.length > 0) void flushSmartPenQueue();
                setPencilSettings((prev) => ({ ...prev, smart: false }));
              }}
            >
              Normal Pen
            </button>
            <button
              type="button"
              aria-pressed={pencilSettings.smart}
              onClick={() => setPencilSettings((prev) => ({ ...prev, smart: true }))}
            >
              <Sparkles size={13} /> Smart Pen
            </button>
          </div>
        )}

        {/* Live shape/arrow/pencil drag preview */}
        {previewGesture && (
          <div className="diagram-draw-preview-layer" aria-hidden="true">
            {previewGesture.tool === "pencil" && previewGesture.screenPoints ? (
              <svg width="100%" height="100%">
                <path
                  d={smoothStrokeSvgPath(previewGesture.screenPoints)}
                  fill="none"
                  stroke={diagramPaint("stroke", pencilSettings.color)}
                  strokeWidth={pencilSettings.thickness}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={
                    pencilSettings.style === "dashed"
                      ? "7 5"
                      : pencilSettings.style === "dotted"
                        ? "2 5"
                        : undefined
                  }
                />
              </svg>
            ) : (
              <DrawingPreview gesture={previewGesture} zoom={reactFlow.getZoom()} />
            )}
          </div>
        )}

        {/* Bottom-left zoom & canvas controls */}
        <div className="diagram-zoom-pill" role="group" aria-label="Canvas view controls">
          <button
            type="button"
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => void reactFlow.zoomOut({ duration: 0 })}
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            title="Reset zoom to 100%"
            className="diagram-zoom-readout"
            onClick={() => void reactFlow.zoomTo(1, { duration: 0 })}
          >
            <ZoomDisplay />
          </button>
          <button
            type="button"
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => void reactFlow.zoomIn({ duration: 0 })}
          >
            <Plus size={15} />
          </button>
          <span className="diagram-tool-sep" aria-hidden="true" />
          <button
            type="button"
            title="Fit diagram to screen (Ctrl/Cmd+0)"
            aria-label="Fit view"
            onClick={() => void reactFlow.fitView({ padding: 0.2, duration: 200 })}
          >
            <Maximize2 size={14} />
          </button>
          <button
            type="button"
            title={snap ? "Snap to grid & guides: On" : "Snap: Off"}
            aria-label="Toggle snapping"
            aria-pressed={snap}
            onClick={() => setSnap((v) => !v)}
          >
            <Magnet size={14} />
          </button>
          <button
            type="button"
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            aria-label="Toggle fullscreen"
            aria-pressed={isFullscreen}
            onClick={() => {
              if (!document.fullscreenElement) {
                void workspaceRef.current?.requestFullscreen?.().catch(() => undefined);
              } else {
                void document.exitFullscreen?.().catch(() => undefined);
              }
            }}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Expand size={14} />}
          </button>
        </div>

        {/* Bottom-center floating shape toolbar */}
        {editable && (
          <DiagramToolbar
            activeTool={spacePanning ? "hand" : tool}
            onSelectTool={handleSelectTool}
            onInsertBrandIcon={handleInsertBrandIcon}
            pencilSettings={pencilSettings}
            onPencilSettingsChange={setPencilSettings}
          />
        )}

        {/* Collapsible right panels */}
        <div className="diagram-side-panels">
          {showInspector && (
            <DiagramInspector
              selectedNodes={selectedNodes}
              selectedEdge={selectedEdge}
              onPatchNode={patchNode}
              onPatchMultipleNodes={patchMultipleNodes}
              onPatchEdge={patchEdge}
              onDuplicateNodes={duplicateNodes}
              onDeleteSelection={deleteSelection}
              onAlign={alignSelected}
              onDistribute={distributeSelected}
              onReorderLayer={reorderLayer}
              onClose={closeInspector}
            />
          )}
          {layersOpen && (
            <LayersPanel
              nodes={value.nodes}
              selectedIds={new Set(selectedNodeIds)}
              editable={editable}
              onSelect={(nodeId) => {
                selectSingleNode(nodeId);
                const found = value.nodes.find((n) => n.id === nodeId);
                if (found) {
                  const b = nodeBounds(found);
                  void reactFlow.setCenter(b.x + b.width / 2, b.y + b.height / 2, {
                    zoom: Math.max(0.8, reactFlow.getZoom()),
                    duration: 200
                  });
                }
              }}
              onReorder={(nodeId, mode) => reorderLayer(nodeId, mode)}
              onClose={() => setLayersOpen(false)}
            />
          )}
        </div>
      </div>

      {menuOpen === "templates" && editable && (
        <Suspense fallback={<p className="loading">Loading templates…</p>}>
          <TemplateModal
            onClose={() => setMenuOpen(null)}
            onImportJson={() => fileRef.current?.click()}
            onInsert={(tplGraph, tplTitle) => {
              setMenuOpen(null);
              if (value.nodes.length + tplGraph.nodes.length > 150) {
                setError("Template exceeds 150-shape limit.");
                return;
              }
              const offset = value.nodes.length
                ? Math.max(...value.nodes.map((n) => (n.x ?? 0) + (n.width ?? 168))) + 120
                : 0;
              const shiftedNodes = tplGraph.nodes.map((n) => ({
                ...n,
                x: (n.x ?? 0) + offset
              }));
              appendGraph(
                doc,
                id,
                { ...tplGraph, title: tplGraph.title ?? tplTitle, nodes: shiftedNodes },
                originRef.current
              );
              setTimeout(() => void reactFlow.fitView({ padding: 0.22, duration: 220 }), 60);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
