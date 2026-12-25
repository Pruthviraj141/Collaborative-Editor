import type { GraphEdge, GraphNode, ShapeKind } from "../../../shared/graph";
import { DEFAULT_DIAGRAM_SWATCH } from "../../../shared/diagramColors";

export type ConnectionPointCount = 4 | 8 | 12 | 16;
export type ConnectionSide = "top" | "right" | "bottom" | "left";
export type ConnectionPoint = {
  id: string;
  side: ConnectionSide;
  x: number;
  y: number;
};

export type SnapGuide = {
  axis: "x" | "y";
  pos: number;
  from: number;
  to: number;
};

export type Swatch = {
  name: string;
  fill: string;
  border: string;
  textColor: string;
};

export const SHAPE_SWATCHES: readonly Swatch[] = [
  { name: "Sage", fill: "#e3f0eb", border: "#527578", textColor: "#18332d" },
  DEFAULT_DIAGRAM_SWATCH,
  { name: "Sand", fill: "#fff3d9", border: "#b8873d", textColor: "#4b3515" },
  { name: "Lavender", fill: "#eceaff", border: "#7d77c2", textColor: "#282552" },
  { name: "Rose", fill: "#ffe4ea", border: "#c26c82", textColor: "#4f1e2b" },
  { name: "Slate", fill: "#eef2f5", border: "#7c8b99", textColor: "#1f2933" },
  { name: "Teal", fill: "#d7efec", border: "#488c87", textColor: "#163c3a" },
  { name: "Deep Teal", fill: "#176451", border: "#0f4739", textColor: "#ffffff" },
  { name: "Ink", fill: "#202927", border: "#101615", textColor: "#ffffff" },
  { name: "Paper", fill: "#ffffff", border: "#4e5d5a", textColor: "#18232e" }
];

export const EDGE_COLORS = [
  DEFAULT_DIAGRAM_SWATCH.border,
  "#527578",
  "#176451",
  "#0369a1",
  "#9183bd",
  "#b48a4f",
  "#b86f79",
  "#8190a2"
] as const;

export function defaultNodeDimensions(shape: ShapeKind = "rectangle"): {
  width: number;
  height: number;
} {
  switch (shape) {
    case "frame":
      return { width: 500, height: 340 };
    case "diamond":
      return { width: 210, height: 210 };
    case "triangle":
      return { width: 200, height: 176 };
    case "ellipse":
      return { width: 240, height: 130 };
    case "text":
      return { width: 250, height: 64 };
    case "line":
      return { width: 180, height: 28 };
    case "image":
      return { width: 220, height: 150 };
    default:
      return { width: 260, height: 108 };
  }
}

export function defaultNodeLabel(shape: ShapeKind = "rectangle"): string {
  switch (shape) {
    case "text":
      return "Text";
    case "frame":
      return "Frame";
    case "line":
    case "freehand":
    case "image":
      return "";
    case "service":
      return "Service";
    case "database":
      return "Database";
    case "cloud":
      return "Cloud";
    case "api":
      return "API Gateway";
    case "queue":
      return "Queue";
    case "cache":
      return "Cache";
    case "user":
      return "Client";
    case "lock":
      return "Auth";
    case "diamond":
      return "Decision";
    case "triangle":
      return "Triangle";
    default:
      return "Component";
  }
}

export function connectionPointCount(value?: number): ConnectionPointCount {
  if (value === 8 || value === 12 || value === 16) return value;
  return 4;
}

// Adapted from Archboard (MIT) handle geometry
function rectangleConnectionPoints(count: ConnectionPointCount): ConnectionPoint[] {
  const perSide = count / 4;
  const sides: { side: ConnectionSide; point: (ratio: number) => { x: number; y: number } }[] = [
    { side: "top", point: (ratio) => ({ x: ratio * 100, y: 0 }) },
    { side: "right", point: (ratio) => ({ x: 100, y: ratio * 100 }) },
    { side: "bottom", point: (ratio) => ({ x: 100 - ratio * 100, y: 100 }) },
    { side: "left", point: (ratio) => ({ x: 0, y: 100 - ratio * 100 }) }
  ];
  return sides.flatMap(({ side, point }) =>
    Array.from({ length: perSide }, (_, index) => {
      const ratio = (index + 0.5) / perSide;
      const isCenter = perSide % 2 === 1 && index === (perSide - 1) / 2;
      return { id: isCenter ? side : `${side}-${index}`, side, ...point(ratio) };
    })
  );
}

function ellipseConnectionPoints(count: ConnectionPointCount): ConnectionPoint[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / count;
    const degrees = ((angle * 180) / Math.PI + 360) % 360;
    const side: ConnectionSide =
      degrees >= 315 || degrees < 45
        ? "right"
        : degrees < 135
          ? "bottom"
          : degrees < 225
            ? "left"
            : "top";
    const cardinal =
      index === 0
        ? "top"
        : index === count / 4
          ? "right"
          : index === count / 2
            ? "bottom"
            : index === (count * 3) / 4
              ? "left"
              : "";
    return {
      id: cardinal || `e${index}`,
      side,
      x: 50 + 50 * Math.cos(angle),
      y: 50 + 50 * Math.sin(angle)
    };
  });
}

function diamondConnectionPoints(count: ConnectionPointCount): ConnectionPoint[] {
  return Array.from({ length: count }, (_, index) => {
    const fraction = index / count;
    const segment = Math.min(3, Math.floor(fraction * 4));
    const ratio = fraction * 4 - segment;
    const coordinates =
      segment === 0
        ? { x: 50 + 50 * ratio, y: 50 * ratio }
        : segment === 1
          ? { x: 100 - 50 * ratio, y: 50 + 50 * ratio }
          : segment === 2
            ? { x: 50 - 50 * ratio, y: 100 - 50 * ratio }
            : { x: 50 * ratio, y: 50 - 50 * ratio };
    const side: ConnectionSide =
      segment === 0
        ? ratio < 0.5
          ? "top"
          : "right"
        : segment === 1
          ? ratio < 0.5
            ? "right"
            : "bottom"
          : segment === 2
            ? ratio < 0.5
              ? "bottom"
              : "left"
            : ratio < 0.5
              ? "left"
              : "top";
    const cardinal =
      index === 0
        ? "top"
        : index === count / 4
          ? "right"
          : index === count / 2
            ? "bottom"
            : index === (count * 3) / 4
              ? "left"
              : "";
    return { id: cardinal || `d${index}`, side, ...coordinates };
  });
}

function triangleConnectionPoints(count: ConnectionPointCount): ConnectionPoint[] {
  if (count === 4) {
    return [
      { id: "top", side: "top", x: 50, y: 2 },
      { id: "right", side: "right", x: 75, y: 50 },
      { id: "bottom", side: "bottom", x: 50, y: 98 },
      { id: "left", side: "left", x: 25, y: 50 }
    ];
  }
  const verts = [
    { x: 50, y: 2 },
    { x: 98, y: 98 },
    { x: 2, y: 98 }
  ];
  return Array.from({ length: count }, (_, index) => {
    const t3 = (index / count) * 3;
    const seg = Math.min(2, Math.floor(t3));
    const ratio = t3 - seg;
    const a = verts[seg]!;
    const b = verts[(seg + 1) % 3]!;
    const x = a.x + (b.x - a.x) * ratio;
    const y = a.y + (b.y - a.y) * ratio;
    const side: ConnectionSide = seg === 0 ? (ratio < 0.2 ? "top" : "right") : seg === 1 ? "bottom" : ratio > 0.8 ? "top" : "left";
    const cardinal = index === 0 ? "top" : "";
    return { id: cardinal || `t${index}`, side, x, y };
  });
}

export function connectionPointsFor(kind: ShapeKind = "rectangle", value?: number): ConnectionPoint[] {
  if (kind === "line" || kind === "freehand") return [];
  const count = connectionPointCount(value);
  if (kind === "ellipse") return ellipseConnectionPoints(count);
  if (kind === "diamond") return diamondConnectionPoints(count);
  if (kind === "triangle") return triangleConnectionPoints(count);
  return rectangleConnectionPoints(count);
}

export function nearestConnectionPoint(
  from: ConnectionPoint,
  points: ConnectionPoint[],
  width: number,
  height: number
): ConnectionPoint {
  const distance = (point: ConnectionPoint) => {
    const dx = ((point.x - from.x) / 100) * width;
    const dy = ((point.y - from.y) / 100) * height;
    return dx * dx + dy * dy;
  };
  return points.reduce((nearest, point) => (distance(point) < distance(nearest) ? point : nearest));
}

export function remapEdgeHandlesForNode(
  edges: GraphEdge[],
  nodeId: string,
  kind: ShapeKind,
  previousCount: ConnectionPointCount,
  nextCount: ConnectionPointCount,
  width: number,
  height: number
): GraphEdge[] {
  if (previousCount === nextCount) return edges;
  const previousPoints = connectionPointsFor(kind, previousCount);
  const nextPoints = connectionPointsFor(kind, nextCount);
  const [firstPrevious] = previousPoints;
  if (!firstPrevious || !nextPoints.length) return edges;
  return edges.map((edge) => {
    let updated = edge;
    if (edge.source === nodeId) {
      const clean = (edge.sourceHandle ?? firstPrevious.id).replace(/-target$/, "");
      const previous = previousPoints.find((point) => point.id === clean) ?? firstPrevious;
      updated = {
        ...updated,
        sourceHandle: nearestConnectionPoint(previous, nextPoints, width, height).id
      };
    }
    if (edge.target === nodeId) {
      const clean = (edge.targetHandle ?? firstPrevious.id).replace(/-target$/, "");
      const previous = previousPoints.find((point) => point.id === clean) ?? firstPrevious;
      updated = {
        ...updated,
        targetHandle: `${nearestConnectionPoint(previous, nextPoints, width, height).id}-target`
      };
    }
    return updated;
  });
}

export function nodeBounds(node: GraphNode) {
  const defaults = defaultNodeDimensions(node.shape);
  return {
    x: node.x ?? 0,
    y: node.y ?? 0,
    width: node.width ?? defaults.width,
    height: node.height ?? defaults.height
  };
}

export function computeHandleAnchor(
  node: GraphNode,
  handleId?: string | null,
  fallbackSide: ConnectionSide = "right"
): { x: number; y: number; side: ConnectionSide } {
  const box = nodeBounds(node);
  const points = connectionPointsFor(node.shape ?? "rectangle", node.handles);
  const clean = handleId?.replace(/-target$/, "");
  const matched =
    (clean ? points.find((p) => p.id === clean) : undefined) ??
    points.find((p) => p.side === fallbackSide) ??
    points[0];
  if (!matched) {
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, side: fallbackSide };
  }
  return {
    x: box.x + (matched.x / 100) * box.width,
    y: box.y + (matched.y / 100) * box.height,
    side: matched.side
  };
}

export function pickBestHandlePair(source: GraphNode, target: GraphNode): {
  sourceHandle: string;
  targetHandle: string;
} {
  const a = nodeBounds(source);
  const b = nodeBounds(target);
  const dx = b.x + b.width / 2 - (a.x + a.width / 2);
  const dy = b.y + b.height / 2 - (a.y + a.height / 2);
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: "right", targetHandle: "left-target" }
      : { sourceHandle: "left", targetHandle: "right-target" };
  }
  return dy >= 0
    ? { sourceHandle: "bottom", targetHandle: "top-target" }
    : { sourceHandle: "top", targetHandle: "bottom-target" };
}

export function pickNearestHandle(
  node: GraphNode,
  flowPoint: { x: number; y: number },
  asTarget: boolean
): string {
  const box = nodeBounds(node);
  const points = connectionPointsFor(node.shape ?? "rectangle", node.handles);
  if (!points.length) return asTarget ? "left-target" : "right";
  let best = points[0]!;
  let bestDist = Infinity;
  for (const pt of points) {
    const px = box.x + (pt.x / 100) * box.width;
    const py = box.y + (pt.y / 100) * box.height;
    const d = (px - flowPoint.x) ** 2 + (py - flowPoint.y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = pt;
    }
  }
  return asTarget ? `${best.id}-target` : best.id;
}

function outwardVector(side: ConnectionSide) {
  switch (side) {
    case "top":
      return { x: 0, y: -1 };
    case "bottom":
      return { x: 0, y: 1 };
    case "left":
      return { x: -1, y: 0 };
    case "right":
      return { x: 1, y: 0 };
  }
}

export function findConnectableNodeAtPoint(
  nodes: GraphNode[],
  pt: { x: number; y: number },
  excludeId?: string,
  padding = 12
): GraphNode | undefined {
  const sorted = [...nodes].sort((a, b) => (b.layer ?? 0) - (a.layer ?? 0));
  return sorted.find((node) => {
    if (node.id === excludeId || node.shape === "line" || node.shape === "freehand") return false;
    const box = nodeBounds(node);
    const inOuter =
      pt.x >= box.x - padding &&
      pt.x <= box.x + box.width + padding &&
      pt.y >= box.y - padding &&
      pt.y <= box.y + box.height + padding;
    if (!inOuter) return false;
    // Frames act as background containers: only treat perimeter border as a connection target
    if (node.shape === "frame") {
      const innerPad = 14;
      const inInterior =
        pt.x > box.x + innerPad &&
        pt.x < box.x + box.width - innerPad &&
        pt.y > box.y + innerPad &&
        pt.y < box.y + box.height - innerPad;
      return !inInterior;
    }
    return true;
  });
}

export function buildFlippedEdgePatch(edge: GraphEdge): Partial<GraphEdge> {
  const srcHandle = edge.targetHandle ? edge.targetHandle.replace(/-target$/, "") : null;
  const tgtHandle = edge.sourceHandle
    ? `${edge.sourceHandle.replace(/-target$/, "")}-target`
    : null;
  return {
    source: edge.target,
    target: edge.source,
    sourceHandle: srcHandle,
    targetHandle: tgtHandle,
    waypoints: edge.waypoints?.length ? [...edge.waypoints].reverse() : undefined
  };
}

export function separateParallelEdge(
  source: GraphNode,
  target: GraphNode,
  existingEdges: GraphEdge[],
  waypoints?: { x: number; y: number }[]
): { waypoints?: { x: number; y: number }[] } {
  if (waypoints?.length || source.id === target.id) return { waypoints };
  const siblingCount = existingEdges.filter(
    (e) =>
      (e.source === source.id && e.target === target.id) ||
      (e.source === target.id && e.target === source.id)
  ).length;
  if (siblingCount === 0) return {};

  const a = nodeBounds(source);
  const b = nodeBounds(target);
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;
  const bx = b.x + b.width / 2;
  const by = b.y + b.height / 2;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  // Normal perpendicular to source->target chord; alternates sides so 2nd/3rd parallel edges fan out cleanly
  const nx = -dy / len;
  const ny = dx / len;
  const side = siblingCount % 2 === 1 ? 1 : -1;
  const magnitude = 34 * Math.ceil(siblingCount / 2);
  return {
    waypoints: [
      {
        x: Math.round((ax + bx) / 2 + nx * magnitude * side),
        y: Math.round((ay + by) / 2 + ny * magnitude * side)
      }
    ]
  };
}

function buildOrthogonalPoints(
  lineSource: { x: number; y: number },
  lineTarget: { x: number; y: number },
  sourceSide: ConnectionSide,
  targetSide: ConnectionSide
): { x: number; y: number }[] {
  const sourceOut = outwardVector(sourceSide);
  const targetOut = outwardVector(targetSide);
  const verticalSource = sourceSide === "top" || sourceSide === "bottom";
  const verticalTarget = targetSide === "top" || targetSide === "bottom";
  const stub = 24;
  const p1 = { x: lineSource.x + sourceOut.x * stub, y: lineSource.y + sourceOut.y * stub };
  const p2 = { x: lineTarget.x + targetOut.x * stub, y: lineTarget.y + targetOut.y * stub };
  const midX = (lineSource.x + lineTarget.x) / 2;
  const midY = (lineSource.y + lineTarget.y) / 2;

  // Same axis (horizontal->horizontal or vertical->vertical)
  if (verticalSource === verticalTarget) {
    // Same side (e.g. bottom->bottom or right->right): route cleanly outside outermost stub
    if (sourceSide === targetSide) {
      if (sourceSide === "right") {
        const edgeX = Math.max(p1.x, p2.x);
        return [lineSource, { x: edgeX, y: lineSource.y }, { x: edgeX, y: lineTarget.y }, lineTarget];
      }
      if (sourceSide === "left") {
        const edgeX = Math.min(p1.x, p2.x);
        return [lineSource, { x: edgeX, y: lineSource.y }, { x: edgeX, y: lineTarget.y }, lineTarget];
      }
      if (sourceSide === "bottom") {
        const edgeY = Math.max(p1.y, p2.y);
        return [lineSource, { x: lineSource.x, y: edgeY }, { x: lineTarget.x, y: edgeY }, lineTarget];
      }
      const edgeY = Math.min(p1.y, p2.y);
      return [lineSource, { x: lineSource.x, y: edgeY }, { x: lineTarget.x, y: edgeY }, lineTarget];
    }

    // Opposing sides (right->left, bottom->top, etc.)
    const forward = verticalSource
      ? (lineTarget.y - lineSource.y) * sourceOut.y >= 24
      : (lineTarget.x - lineSource.x) * sourceOut.x >= 24;
    if (forward) {
      return verticalSource
        ? [lineSource, { x: lineSource.x, y: midY }, { x: lineTarget.x, y: midY }, lineTarget]
        : [lineSource, { x: midX, y: lineSource.y }, { x: midX, y: lineTarget.y }, lineTarget];
    }

    // Target is behind source's exit direction: step out by stub and detour cleanly around
    if (verticalSource) {
      const detourX = Math.abs(p1.x - p2.x) < 40 ? p1.x + 64 : (p1.x + p2.x) / 2;
      return [
        lineSource,
        p1,
        { x: detourX, y: p1.y },
        { x: detourX, y: p2.y },
        p2,
        lineTarget
      ];
    }
    const detourY = Math.abs(p1.y - p2.y) < 40 ? p1.y + 64 : (p1.y + p2.y) / 2;
    return [
      lineSource,
      p1,
      { x: p1.x, y: detourY },
      { x: p2.x, y: detourY },
      p2,
      lineTarget
    ];
  }

  // Perpendicular sides: check if single-corner L bend obeys both outward normals cleanly
  const corner = verticalSource
    ? { x: lineSource.x, y: lineTarget.y }
    : { x: lineTarget.x, y: lineSource.y };
  const sDot =
    (corner.x - lineSource.x) * sourceOut.x + (corner.y - lineSource.y) * sourceOut.y;
  const tDot =
    (corner.x - lineTarget.x) * targetOut.x + (corner.y - lineTarget.y) * targetOut.y;
  if (sDot >= 12 && tDot >= 12) {
    return [lineSource, corner, lineTarget];
  }

  return verticalSource
    ? [lineSource, p1, { x: p2.x, y: p1.y }, p2, lineTarget]
    : [lineSource, p1, { x: p1.x, y: p2.y }, p2, lineTarget];
}

export function buildEdgeGeometry({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourceSide,
  targetSide,
  route = "free",
  waypoints,
  labelPosition = 0.5
}: {
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  sourceSide: ConnectionSide;
  targetSide: ConnectionSide;
  route?: "straight" | "orthogonal" | "free";
  waypoints?: { x: number; y: number }[];
  labelPosition?: number;
}) {
  const lineSource = { x: sourceX, y: sourceY };
  const lineTarget = { x: targetX, y: targetY };
  const sourceOut = outwardVector(sourceSide);
  const targetOut = outwardVector(targetSide);
  const dist = Math.hypot(lineTarget.x - lineSource.x, lineTarget.y - lineSource.y);
  const sameSideLoop = dist < 12 && sourceSide === targetSide;
  const curveDistance = sameSideLoop ? 64 : Math.max(48, Math.min(140, dist * 0.36));
  const controlOne = sameSideLoop
    ? {
        x: lineSource.x + sourceOut.x * curveDistance + (sourceOut.y === 0 ? 0 : -36),
        y: lineSource.y + sourceOut.y * curveDistance + (sourceOut.x === 0 ? 0 : -36)
      }
    : {
        x: lineSource.x + sourceOut.x * curveDistance,
        y: lineSource.y + sourceOut.y * curveDistance
      };
  const controlTwo = sameSideLoop
    ? {
        x: lineTarget.x + targetOut.x * curveDistance + (targetOut.y === 0 ? 0 : 36),
        y: lineTarget.y + targetOut.y * curveDistance + (targetOut.x === 0 ? 0 : 36)
      }
    : {
        x: lineTarget.x + targetOut.x * curveDistance,
        y: lineTarget.y + targetOut.y * curveDistance
      };

  const orthogonalPoints = buildOrthogonalPoints(lineSource, lineTarget, sourceSide, targetSide);

  const explicitWaypoints = waypoints?.length ? waypoints : undefined;
  const routePoints = explicitWaypoints
    ? [lineSource, ...explicitWaypoints, lineTarget]
    : route === "orthogonal"
      ? orthogonalPoints
      : route === "free"
        ? Array.from({ length: 25 }, (_, index) => {
            const t = index / 24;
            const inv = 1 - t;
            return {
              x:
                inv ** 3 * lineSource.x +
                3 * inv ** 2 * t * controlOne.x +
                3 * inv * t ** 2 * controlTwo.x +
                t ** 3 * lineTarget.x,
              y:
                inv ** 3 * lineSource.y +
                3 * inv ** 2 * t * controlOne.y +
                3 * inv * t ** 2 * controlTwo.y +
                t ** 3 * lineTarget.y
            };
          })
        : [lineSource, lineTarget];

  const path =
    explicitWaypoints || route === "orthogonal"
      ? routePoints.map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x} ${pt.y}`).join(" ")
      : route === "free"
        ? `M ${lineSource.x} ${lineSource.y} C ${controlOne.x} ${controlOne.y}, ${controlTwo.x} ${controlTwo.y}, ${lineTarget.x} ${lineTarget.y}`
        : `M ${lineSource.x} ${lineSource.y} L ${lineTarget.x} ${lineTarget.y}`;

  const segments = routePoints.slice(1).map((end, index) => {
    const start = routePoints[index] ?? lineSource;
    return { start, end, length: Math.hypot(end.x - start.x, end.y - start.y) };
  });
  const totalLength = segments.reduce((acc, seg) => acc + seg.length, 0);
  let remaining = totalLength * Math.max(0, Math.min(1, labelPosition));
  let labelSegment = segments.at(-1);
  for (const seg of segments) {
    labelSegment = seg;
    if (remaining <= seg.length || seg === segments.at(-1)) break;
    remaining -= seg.length;
  }
  const segLen = labelSegment?.length || 1;
  const segStart = labelSegment?.start ?? lineSource;
  const segEnd = labelSegment?.end ?? lineTarget;
  const fraction = remaining / segLen;
  const labelX = segStart.x + (segEnd.x - segStart.x) * fraction;
  const labelY = segStart.y + (segEnd.y - segStart.y) * fraction;

  const firstPoint = routePoints[1] ?? lineTarget;
  const lastPoint = routePoints.at(-2) ?? lineSource;
  const endAngle =
    (Math.atan2(lineTarget.y - lastPoint.y, lineTarget.x - lastPoint.x) * 180) / Math.PI;
  const startAngle =
    (Math.atan2(firstPoint.y - lineSource.y, firstPoint.x - lineSource.x) * 180) / Math.PI;

  return {
    path,
    routePoints,
    labelX,
    labelY,
    startAngle,
    endAngle
  };
}

export function computeSmartSnap(
  moving: { x: number; y: number; width: number; height: number },
  others: { x: number; y: number; width: number; height: number }[],
  threshold = 7
): { x: number; y: number; guides: SnapGuide[] } {
  let snappedX = moving.x;
  let snappedY = moving.y;
  let bestDx = threshold + 1;
  let bestDy = threshold + 1;
  let guideX: SnapGuide | null = null;
  let guideY: SnapGuide | null = null;

  const mLeft = moving.x;
  const mCenterX = moving.x + moving.width / 2;
  const mRight = moving.x + moving.width;
  const mTop = moving.y;
  const mCenterY = moving.y + moving.height / 2;
  const mBottom = moving.y + moving.height;

  for (const box of others) {
    const oLeft = box.x;
    const oCenterX = box.x + box.width / 2;
    const oRight = box.x + box.width;
    const oTop = box.y;
    const oCenterY = box.y + box.height / 2;
    const oBottom = box.y + box.height;

    const xCandidates = [
      { target: oLeft, offset: 0, movingVal: mLeft },
      { target: oCenterX, offset: -moving.width / 2, movingVal: mCenterX },
      { target: oRight, offset: -moving.width, movingVal: mRight },
      { target: oLeft, offset: -moving.width, movingVal: mRight },
      { target: oRight, offset: 0, movingVal: mLeft }
    ];
    for (const c of xCandidates) {
      const diff = Math.abs(c.movingVal - c.target);
      if (diff < bestDx) {
        bestDx = diff;
        snappedX = c.target + c.offset;
        guideX = {
          axis: "x",
          pos: c.target,
          from: Math.min(mTop, oTop) - 18,
          to: Math.max(mBottom, oBottom) + 18
        };
      }
    }

    const yCandidates = [
      { target: oTop, offset: 0, movingVal: mTop },
      { target: oCenterY, offset: -moving.height / 2, movingVal: mCenterY },
      { target: oBottom, offset: -moving.height, movingVal: mBottom },
      { target: oTop, offset: -moving.height, movingVal: mBottom },
      { target: oBottom, offset: 0, movingVal: mTop }
    ];
    for (const c of yCandidates) {
      const diff = Math.abs(c.movingVal - c.target);
      if (diff < bestDy) {
        bestDy = diff;
        snappedY = c.target + c.offset;
        guideY = {
          axis: "y",
          pos: c.target,
          from: Math.min(mLeft, oLeft) - 18,
          to: Math.max(mRight, oRight) + 18
        };
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (guideX && bestDx <= threshold) guides.push(guideX);
  if (guideY && bestDy <= threshold) guides.push(guideY);
  return {
    x: bestDx <= threshold ? snappedX : moving.x,
    y: bestDy <= threshold ? snappedY : moving.y,
    guides
  };
}

export function smoothStrokeSvgPath(points: ReadonlyArray<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  const fmt = (n: number) => Math.round(n * 10) / 10;
  const p0 = points[0]!;
  if (points.length === 1) {
    return `M ${fmt(p0.x)} ${fmt(p0.y)} L ${fmt(p0.x + 0.1)} ${fmt(p0.y + 0.1)}`;
  }
  if (points.length === 2) {
    const p1 = points[1]!;
    return `M ${fmt(p0.x)} ${fmt(p0.y)} L ${fmt(p1.x)} ${fmt(p1.y)}`;
  }
  let d = `M ${fmt(p0.x)} ${fmt(p0.y)}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const cur = points[i]!;
    const next = points[i + 1]!;
    const midX = (cur.x + next.x) * 0.5;
    const midY = (cur.y + next.y) * 0.5;
    d += ` Q ${fmt(cur.x)} ${fmt(cur.y)} ${fmt(midX)} ${fmt(midY)}`;
  }
  const last = points[points.length - 1]!;
  d += ` L ${fmt(last.x)} ${fmt(last.y)}`;
  return d;
}

