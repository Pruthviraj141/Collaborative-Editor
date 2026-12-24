import type { Graph, GraphEdge, GraphNode, ShapeKind } from "./graph";

function baseSize(shape?: ShapeKind): { width: number; height: number } {
  switch (shape) {
    case "diamond":
      return { width: 126, height: 112 };
    case "ellipse":
      return { width: 150, height: 76 };
    case "text":
      return { width: 150, height: 42 };
    case "frame":
      return { width: 320, height: 220 };
    case "line":
      return { width: 180, height: 28 };
    default:
      return { width: 168, height: 68 };
  }
}

function sizeForNode(node: GraphNode): { width: number; height: number } {
  if (node.width && node.height) return { width: node.width, height: node.height };
  const defaults = baseSize(node.shape);
  const longestLine = Math.max(
    1,
    ...node.label.split("\n").map((line) => line.trim().length)
  );
  const extraW =
    node.shape === "diamond" || node.shape === "frame" || node.shape === "line"
      ? 0
      : Math.max(0, (longestLine - 16) * 5.2);
  const lineCount = node.label.split("\n").length;
  const extraH =
    node.shape === "diamond" || node.shape === "frame" || node.shape === "line"
      ? 0
      : Math.max(0, (lineCount - 1) * 18);
  return {
    width: Math.round(node.width ?? Math.min(260, defaults.width + extraW)),
    height: Math.round(node.height ?? Math.min(140, defaults.height + extraH))
  };
}

function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32) || "group"
  );
}

const FRAME_PALETTES = [
  { fill: "#f2f7f5", border: "#7ca298" },
  { fill: "#f1f6fb", border: "#7ea1bf" },
  { fill: "#faf6ee", border: "#c2a673" },
  { fill: "#f5f3fa", border: "#9a8fc2" },
  { fill: "#faf2f4", border: "#c28a99" }
] as const;

/**
 * Deterministic Sugiyama-style layered layout (0 external dependencies).
 * Handles branching, merging, feedback cycles, disconnected components,
 * barycenter crossing minimization, smart port routing, and group frames.
 */
export function layoutGraph(
  input: Graph,
  options?: { direction?: "LR" | "TB"; force?: boolean; createFrames?: boolean }
): Graph {
  const existingFrames = input.nodes.filter((n) => n.shape === "frame");
  const contentNodes = input.nodes.filter((n) => n.shape !== "frame" && n.shape !== "freehand");
  const freehandNodes = input.nodes.filter((n) => n.shape === "freehand");

  if (!contentNodes.length) return input;

  const direction = options?.direction ?? input.direction ?? "LR";
  const force = options?.force ?? false;
  const createFrames = options?.createFrames ?? true;

  // Respect explicit pre-authored positions unless forced (e.g. Auto Layout button)
  const hasAllPositions = !force && contentNodes.every((n) => n.x !== undefined && n.y !== undefined);
  if (hasAllPositions) return input;

  const nodeIds = contentNodes.map((n) => n.id);
  const nodeMap = new Map(contentNodes.map((n) => [n.id, n]));
  const sizes = new Map(contentNodes.map((n) => [n.id, sizeForNode(n)]));

  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  for (const id of nodeIds) {
    outgoing.set(id, []);
    incoming.set(id, []);
  }
  const validEdges = input.edges.filter((e) => nodeMap.has(e.source) && nodeMap.has(e.target));

  // Step 1: Cycle detection via DFS to classify forward vs feedback (back) edges
  const color = new Map<string, 0 | 1 | 2>(); // 0 unvisited, 1 visiting, 2 done
  const backEdgeIdx = new Set<number>();

  // Build adjacency with edge indexes
  const adjIdx = new Map<string, { to: string; idx: number }[]>();
  for (const id of nodeIds) adjIdx.set(id, []);
  validEdges.forEach((edge, idx) => {
    if (edge.source === edge.target) {
      backEdgeIdx.add(idx);
      return;
    }
    adjIdx.get(edge.source)!.push({ to: edge.target, idx });
  });

  const dfs = (u: string) => {
    color.set(u, 1);
    for (const { to, idx } of adjIdx.get(u)!) {
      const c = color.get(to) ?? 0;
      if (c === 1) {
        backEdgeIdx.add(idx);
      } else if (c === 0) {
        dfs(to);
      }
    }
    color.set(u, 2);
  };

  // Start DFS from root nodes (indegree 0) first for natural hierarchy
  const indeg = new Map(nodeIds.map((id) => [id, 0]));
  for (const e of validEdges) {
    if (e.source !== e.target) indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
  }
  const roots = nodeIds.filter((id) => (indeg.get(id) ?? 0) === 0);
  for (const id of [...roots, ...nodeIds]) {
    if ((color.get(id) ?? 0) === 0) dfs(id);
  }

  validEdges.forEach((edge, idx) => {
    if (backEdgeIdx.has(idx)) return;
    outgoing.get(edge.source)!.push(edge.target);
    incoming.get(edge.target)!.push(edge.source);
  });

  // Step 2: Longest-path layer assignment on DAG edges
  const layer = new Map<string, number>();
  for (const id of nodeIds) layer.set(id, 0);

  const maxPasses = Math.min(nodeIds.length, 24);
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;
    for (const id of nodeIds) {
      const next = layer.get(id)! + 1;
      for (const target of outgoing.get(id)!) {
        if ((layer.get(target) ?? 0) < next) {
          layer.set(target, next);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  // Group nodes into ordered layers
  const maxLayer = Math.max(0, ...layer.values());
  const layers: string[][] = Array.from({ length: maxLayer + 1 }, () => []);
  for (const id of nodeIds) layers[layer.get(id)!]!.push(id);

  // Step 3: Barycenter crossing minimization (4 forward/backward sweeps)
  const positionIndex = () => {
    const pos = new Map<string, number>();
    for (const list of layers) {
      list.forEach((id, i) => pos.set(id, i));
    }
    return pos;
  };

  for (let sweep = 0; sweep < 4; sweep++) {
    // Forward pass (sort by average parent index)
    for (let l = 1; l <= maxLayer; l++) {
      const pos = positionIndex();
      layers[l]!.sort((a, b) => {
        const pa = incoming.get(a)!;
        const pb = incoming.get(b)!;
        const avgA = pa.length
          ? pa.reduce((s, p) => s + (pos.get(p) ?? 0), 0) / pa.length
          : pos.get(a) ?? 0;
        const avgB = pb.length
          ? pb.reduce((s, p) => s + (pos.get(p) ?? 0), 0) / pb.length
          : pos.get(b) ?? 0;
        if (avgA !== avgB) return avgA - avgB;
        const ga = nodeMap.get(a)?.group ?? "";
        const gb = nodeMap.get(b)?.group ?? "";
        return ga.localeCompare(gb);
      });
    }
    // Backward pass (sort by average child index)
    for (let l = maxLayer - 1; l >= 0; l--) {
      const pos = positionIndex();
      layers[l]!.sort((a, b) => {
        const ca = outgoing.get(a)!;
        const cb = outgoing.get(b)!;
        const avgA = ca.length
          ? ca.reduce((s, c) => s + (pos.get(c) ?? 0), 0) / ca.length
          : pos.get(a) ?? 0;
        const avgB = cb.length
          ? cb.reduce((s, c) => s + (pos.get(c) ?? 0), 0) / cb.length
          : pos.get(b) ?? 0;
        if (avgA !== avgB) return avgA - avgB;
        const ga = nodeMap.get(a)?.group ?? "";
        const gb = nodeMap.get(b)?.group ?? "";
        return ga.localeCompare(gb);
      });
    }
  }

  // Step 4: Coordinate assignment centered symmetrically per layer
  const colGap = direction === "LR" ? 96 : 64;
  const rowGap = direction === "LR" ? 56 : 86;

  const layerPrimarySizes = layers.map((ids) =>
    Math.max(
      direction === "LR" ? 168 : 68,
      ...ids.map((id) => {
        const sz = sizes.get(id)!;
        return direction === "LR" ? sz.width : sz.height;
      })
    )
  );
  const layerCrossTotals = layers.map((ids) => {
    const gap = direction === "LR" ? rowGap : colGap;
    const sum = ids.reduce((s, id) => {
      const sz = sizes.get(id)!;
      return s + (direction === "LR" ? sz.height : sz.width);
    }, 0);
    return sum + Math.max(0, ids.length - 1) * gap;
  });
  const maxCrossTotal = Math.max(0, ...layerCrossTotals);

  const positions = new Map<string, { x: number; y: number }>();
  let primaryCursor = 60;

  for (let l = 0; l <= maxLayer; l++) {
    const ids = layers[l]!;
    const pSize = layerPrimarySizes[l]!;
    const crossStart = 60 + (maxCrossTotal - layerCrossTotals[l]!) / 2;
    let crossCursor = crossStart;

    for (const id of ids) {
      const sz = sizes.get(id)!;
      if (direction === "LR") {
        positions.set(id, {
          x: Math.round(primaryCursor + (pSize - sz.width) / 2),
          y: Math.round(crossCursor)
        });
        crossCursor += sz.height + rowGap;
      } else {
        positions.set(id, {
          x: Math.round(crossCursor),
          y: Math.round(primaryCursor + (pSize - sz.height) / 2)
        });
        crossCursor += sz.width + colGap;
      }
    }
    primaryCursor += pSize + (direction === "LR" ? colGap : rowGap);
  }

  const laidOutNodes: GraphNode[] = contentNodes.map((node) => {
    const pos = positions.get(node.id)!;
    const sz = sizes.get(node.id)!;
    return {
      ...node,
      x: pos.x,
      y: pos.y,
      width: sz.width,
      height: sz.height,
      layer: node.layer ?? 1
    };
  });

  // Step 5: Optional automatic boundary frames for nodes with `group`
  const synthesizedFrames: GraphNode[] = [];
  if (createFrames) {
    const groups = new Map<string, GraphNode[]>();
    for (const node of laidOutNodes) {
      if (!node.group?.trim()) continue;
      const key = node.group.trim();
      const list = groups.get(key) ?? [];
      list.push(node);
      groups.set(key, list);
    }
    let paletteIdx = 0;
    for (const [groupName, members] of groups) {
      if (!members.length) continue;
      const existing = existingFrames.find((f) => f.label === groupName);
      if (existing) continue;
      const padX = 28;
      const padTop = 40;
      const padBottom = 26;
      const minX = Math.min(...members.map((m) => m.x ?? 0)) - padX;
      const minY = Math.min(...members.map((m) => m.y ?? 0)) - padTop;
      const maxX = Math.max(...members.map((m) => (m.x ?? 0) + (m.width ?? 168))) + padX;
      const maxY = Math.max(...members.map((m) => (m.y ?? 0) + (m.height ?? 68))) + padBottom;
      const palette = FRAME_PALETTES[paletteIdx % FRAME_PALETTES.length]!;
      paletteIdx++;
      const frameId = `frame-${slug(groupName)}-${paletteIdx}`;
      if (!nodeMap.has(frameId)) {
        synthesizedFrames.push({
          id: frameId,
          label: groupName,
          shape: "frame",
          x: Math.round(minX),
          y: Math.round(minY),
          width: Math.round(maxX - minX),
          height: Math.round(maxY - minY),
          fill: palette.fill,
          border: palette.border,
          borderStyle: "dashed",
          borderWidth: 1.5,
          radius: 12,
          layer: -20
        });
      }
    }
  }

  // Step 6: Smart port assignment + feedback loop arc routing + parallel edge separation
  const forwardPairCounts = new Map<string, number>();
  const laidOutEdges: GraphEdge[] = input.edges.map((edge, idx) => {
    const src = positions.get(edge.source);
    const dst = positions.get(edge.target);
    const srcSize = sizes.get(edge.source);
    const dstSize = sizes.get(edge.target);
    if (!src || !dst || !srcSize || !dstSize) return edge;

    const srcLayer = layer.get(edge.source) ?? 0;
    const dstLayer = layer.get(edge.target) ?? 0;
    const isBackEdge = backEdgeIdx.has(idx);

    if (edge.source === edge.target) {
      return {
        ...edge,
        sourceHandle: edge.sourceHandle ?? "top",
        targetHandle: edge.targetHandle ?? "right-target",
        route: edge.route ?? "free"
      };
    }

    if (isBackEdge) {
      // Route feedback loops along the bottom or top perimeter to avoid cutting across nodes
      const bottomY =
        Math.max(src.y + srcSize.height, dst.y + dstSize.height) + 46;
      const rightX =
        Math.max(src.x + srcSize.width, dst.x + dstSize.width) + 48;
      if (direction === "LR") {
        return {
          ...edge,
          sourceHandle: edge.sourceHandle ?? "bottom",
          targetHandle: edge.targetHandle ?? "bottom-target",
          route: edge.route ?? "orthogonal",
          dashed: edge.dashed ?? true,
          waypoints: edge.waypoints?.length
            ? edge.waypoints
            : [
                { x: Math.round(src.x + srcSize.width / 2), y: Math.round(bottomY) },
                { x: Math.round(dst.x + dstSize.width / 2), y: Math.round(bottomY) }
              ]
        };
      }
      return {
        ...edge,
        sourceHandle: edge.sourceHandle ?? "right",
        targetHandle: edge.targetHandle ?? "right-target",
        route: edge.route ?? "orthogonal",
        dashed: edge.dashed ?? true,
        waypoints: edge.waypoints?.length
          ? edge.waypoints
          : [
              { x: Math.round(rightX), y: Math.round(src.y + srcSize.height / 2) },
              { x: Math.round(rightX), y: Math.round(dst.y + dstSize.height / 2) }
            ]
      };
    }

    const srcCx = src.x + srcSize.width / 2;
    const srcCy = src.y + srcSize.height / 2;
    const dstCx = dst.x + dstSize.width / 2;
    const dstCy = dst.y + dstSize.height / 2;
    const sameLayer = srcLayer === dstLayer;

    let sourceHandle = edge.sourceHandle;
    let targetHandle = edge.targetHandle;

    if (!sourceHandle || !targetHandle) {
      if (direction === "LR") {
        if (sameLayer) {
          sourceHandle = dstCy >= srcCy ? "bottom" : "top";
          targetHandle = dstCy >= srcCy ? "top-target" : "bottom-target";
        } else {
          sourceHandle = dstCx >= srcCx ? "right" : "left";
          targetHandle = dstCx >= srcCx ? "left-target" : "right-target";
        }
      } else {
        if (sameLayer) {
          sourceHandle = dstCx >= srcCx ? "right" : "left";
          targetHandle = dstCx >= srcCx ? "left-target" : "right-target";
        } else {
          sourceHandle = dstCy >= srcCy ? "bottom" : "top";
          targetHandle = dstCy >= srcCy ? "top-target" : "bottom-target";
        }
      }
    }

    const isSkipLayer = Math.abs(dstLayer - srcLayer) > 1;
    const defaultRoute = isSkipLayer || !sameLayer ? "orthogonal" : "straight";

    // Separate duplicate forward edges between the exact same node pair
    const pairKey = `${edge.source}->${edge.target}`;
    const seenIndex = forwardPairCounts.get(pairKey) ?? 0;
    forwardPairCounts.set(pairKey, seenIndex + 1);
    let waypoints = edge.waypoints;
    if (seenIndex > 0 && !waypoints?.length) {
      const sign = seenIndex % 2 === 1 ? 1 : -1;
      const shift = 28 * Math.ceil(seenIndex / 2) * sign;
      waypoints = [
        direction === "LR"
          ? { x: Math.round((srcCx + dstCx) / 2), y: Math.round((srcCy + dstCy) / 2 + shift) }
          : { x: Math.round((srcCx + dstCx) / 2 + shift), y: Math.round((srcCy + dstCy) / 2) }
      ];
    }

    return {
      ...edge,
      sourceHandle,
      targetHandle,
      route: edge.route ?? defaultRoute,
      ...(waypoints?.length ? { waypoints } : {})
    };
  });

  const preservedExistingFrames = force ? [] : existingFrames;

  return {
    ...input,
    direction,
    nodes: [...preservedExistingFrames, ...synthesizedFrames, ...laidOutNodes, ...freehandNodes],
    edges: laidOutEdges
  };
}

