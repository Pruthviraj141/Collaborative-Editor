import { expect, test } from "vitest";
import * as Y from "yjs";
import { diagram, getDiagramTitle, setDiagramTitle, setNode } from "../shared/diagrams";
import { DEFAULT_DIAGRAM_SWATCH } from "../shared/diagramColors";
import { graph } from "../shared/graph";
import { layoutGraph } from "../shared/layout";
import { normalizeAiGraph } from "../worker/ai";
import { DIAGRAM_TEMPLATES, getLaidOutTemplate } from "../src/features/diagrams/templates";
import { ARCHITECTURE_ICONS } from "../src/features/diagrams/iconCatalog";
import {
  buildEdgeGeometry,
  buildFlippedEdgePatch,
  computeSmartSnap,
  connectionPointsFor,
  findConnectableNodeAtPoint,
  remapEdgeHandlesForNode,
  separateParallelEdge,
  SHAPE_SWATCHES,
  smoothStrokeSvgPath
} from "../src/features/diagrams/geometry";
import {
  classifyGeometricShape,
  clusterHandwritingStrokes,
  rasterizeClusterTo28x28,
  type SmartStroke
} from "../src/features/diagrams/smartPenGeometry";

test("Sky is the diagram default and generated frames use it", () => {
  expect(SHAPE_SWATCHES[1]).toEqual(DEFAULT_DIAGRAM_SWATCH);
  const result = layoutGraph({
    nodes: [
      { id: "service", label: "Service", group: "Core" },
      { id: "database", label: "Database", group: "Data", fill: "#ffe4ea" }
    ],
    edges: [{ source: "service", target: "database" }]
  });
  const frames = result.nodes.filter((node) => node.shape === "frame");
  expect(frames).toHaveLength(2);
  expect(frames.every((frame) =>
    frame.fill === DEFAULT_DIAGRAM_SWATCH.fill && frame.border === DEFAULT_DIAGRAM_SWATCH.border
  )).toBe(true);
  expect(result.nodes.find((node) => node.id === "database")?.fill).toBe("#ffe4ea");
});

test("independent diagram fields merge without scene replacement", () => {
  const a = new Y.Doc(),
    b = new Y.Doc();
  setNode(a, "d", "n", { x: 0, label: "original" });
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
  setNode(a, "d", "n", { x: 42 });
  setNode(b, "d", "n", { label: "updated" });
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
  expect(diagram(a, "d").nodes.get("n")!.toJSON()).toEqual({ x: 42, label: "updated" });
  expect(diagram(a, "d").nodes.toJSON()).toEqual(diagram(b, "d").nodes.toJSON());
});

test("handle geometry, remapping, smart snap, and edge routing behave accurately", () => {
  const diamondPts = connectionPointsFor("diamond", 8);
  expect(diamondPts.length).toBe(8);
  expect(diamondPts[0]).toMatchObject({ id: "top", x: 50, y: 0 });

  const remapped = remapEdgeHandlesForNode(
    [{ id: "e1", source: "n1", target: "n2", sourceHandle: "top", targetHandle: "left-target" }],
    "n1",
    "rectangle",
    4,
    8,
    160,
    80
  );
  expect(remapped[0]!.sourceHandle).toMatch(/^top-/);

  const snapped = computeSmartSnap(
    { x: 104, y: 53, width: 100, height: 60 },
    [{ x: 100, y: 200, width: 100, height: 60 }],
    7
  );
  expect(snapped.x).toBe(100);
  expect(snapped.guides.some((g) => g.axis === "x" && g.pos === 100)).toBe(true);

  const ortho = buildEdgeGeometry({
    sourceX: 0,
    sourceY: 50,
    targetX: 200,
    targetY: 150,
    sourceSide: "right",
    targetSide: "left",
    route: "orthogonal"
  });
  expect(ortho.path).toContain("L 100 50 L 100 150");

  expect(
    graph.parse({
      nodes: [{ id: "a", label: "API", shape: "api", radius: 12, fontSize: 15 }],
      edges: [{ source: "a", target: "a", route: "orthogonal", stroke: "#176451" }]
    }).nodes
  ).toHaveLength(1);
});

test("diagram titles default cleanly and synchronize via Yjs meta map", () => {
  const a = new Y.Doc();
  const b = new Y.Doc();
  expect(getDiagramTitle(a, "diag1")).toBe("Diagram");
  setDiagramTitle(a, "diag1", "System Architecture");
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
  expect(getDiagramTitle(b, "diag1")).toBe("System Architecture");
  setDiagramTitle(b, "diag1", "   ");
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
  expect(getDiagramTitle(a, "diag1")).toBe("Diagram");
});

test("layoutGraph handles branching, feedback cycles, group frames, and 50 nodes / 100 edges quickly", () => {
  const layered = layoutGraph({
    direction: "LR",
    nodes: [
      { id: "user", label: "User", shape: "user" },
      { id: "gw", label: "Gateway", shape: "api", group: "Edge" },
      { id: "check", label: "Valid?", shape: "diamond", group: "Edge" },
      { id: "svc", label: "Service", shape: "service", group: "Core" },
      { id: "db", label: "Database", shape: "database", group: "Core" }
    ],
    edges: [
      { source: "user", target: "gw", label: "HTTPS" },
      { source: "gw", target: "check" },
      { source: "check", target: "svc", label: "Yes" },
      { source: "svc", target: "db", label: "SQL" },
      { source: "check", target: "user", label: "Retry" }
    ]
  });
  const frames = layered.nodes.filter((n) => n.shape === "frame");
  expect(frames.map((f) => f.label).sort()).toEqual(["Core", "Edge"]);
  const backEdge = layered.edges.find((e) => e.source === "check" && e.target === "user");
  expect(backEdge?.dashed).toBe(true);
  expect(backEdge?.waypoints?.length).toBeGreaterThanOrEqual(2);
  expect(backEdge?.sourceHandle).toBe("bottom");

  // 50-node / 100-edge stress benchmark
  const nodes = Array.from({ length: 50 }, (_, i) => ({
    id: `n${i}`,
    label: `Node ${i}`,
    shape: "service" as const,
    group: i < 20 ? "Layer A" : i < 35 ? "Layer B" : "Layer C"
  }));
  const edges = [];
  for (let i = 0; i < 49; i++) edges.push({ source: `n${i}`, target: `n${i + 1}` });
  for (let i = 0; i < 51; i++) {
    edges.push({ source: `n${i % 40}`, target: `n${(i % 40) + 9}` });
  }
  const t0 = performance.now();
  const res = layoutGraph({ direction: "LR", nodes, edges }, { force: true });
  const elapsed = performance.now() - t0;
  expect(res.nodes.filter((n) => n.shape !== "frame")).toHaveLength(50);
  expect(res.edges).toHaveLength(100);
  expect(elapsed).toBeLessThan(100);
});

test("all registered templates validate against graph schema and known icon slugs", () => {
  const iconSlugs = new Set(ARCHITECTURE_ICONS.map((i) => i.slug));
  expect(DIAGRAM_TEMPLATES.length).toBeGreaterThanOrEqual(40);
  for (const tpl of DIAGRAM_TEMPLATES) {
    const parsed = graph.parse(tpl.graph);
    const laidOut = getLaidOutTemplate(tpl);
    expect(laidOut.nodes.length).toBeGreaterThanOrEqual(parsed.nodes.length);
    for (const node of parsed.nodes) {
      if (node.brandIcon) {
        expect(iconSlugs.has(node.brandIcon), `${tpl.id}:${node.brandIcon}`).toBe(true);
      }
    }
  }
});

test("connection geometry routes backward elbows cleanly, respects frame interiors, flips edges, and separates parallel links", () => {
  // Backward orthogonal route (right -> left where target is to the left of source) steps out with stubs instead of slicing straight back
  const backward = buildEdgeGeometry({
    sourceX: 300,
    sourceY: 100,
    targetX: 100,
    targetY: 100,
    sourceSide: "right",
    targetSide: "left",
    route: "orthogonal"
  });
  expect(backward.routePoints.length).toBeGreaterThanOrEqual(5);
  expect(backward.routePoints[1]!.x).toBeGreaterThan(300);

  // Same-side feedback orthogonal route (bottom -> bottom) routes below outermost stub
  const feedback = buildEdgeGeometry({
    sourceX: 400,
    sourceY: 120,
    targetX: 100,
    targetY: 140,
    sourceSide: "bottom",
    targetSide: "bottom",
    route: "orthogonal"
  });
  expect(Math.min(...feedback.routePoints.slice(1, -1).map((p) => p.y))).toBeGreaterThanOrEqual(164);

  // Frame interior ignored vs child node hit vs frame border hit
  const nodes = [
    { id: "frame1", label: "Boundary", shape: "frame" as const, x: 0, y: 0, width: 400, height: 300, layer: -20 },
    { id: "svc1", label: "API", shape: "service" as const, x: 100, y: 100, width: 160, height: 68, layer: 1 }
  ];
  expect(findConnectableNodeAtPoint(nodes, { x: 50, y: 50 })).toBeUndefined();
  expect(findConnectableNodeAtPoint(nodes, { x: 150, y: 130 })?.id).toBe("svc1");
  expect(findConnectableNodeAtPoint(nodes, { x: 4, y: 150 })?.id).toBe("frame1");

  // Flip direction swaps handles & reverses waypoints
  const flipped = buildFlippedEdgePatch({
    id: "e1",
    source: "a",
    target: "b",
    sourceHandle: "right",
    targetHandle: "left-target",
    waypoints: [
      { x: 10, y: 20 },
      { x: 30, y: 40 }
    ]
  });
  expect(flipped).toEqual({
    source: "b",
    target: "a",
    sourceHandle: "left",
    targetHandle: "right-target",
    waypoints: [
      { x: 30, y: 40 },
      { x: 10, y: 20 }
    ]
  });

  // Parallel/reverse edge gets perpendicular separation waypoint
  const sep = separateParallelEdge(
    { id: "b", label: "B", x: 300, y: 100, width: 160, height: 68 },
    { id: "a", label: "A", x: 50, y: 100, width: 160, height: 68 },
    [{ id: "e1", source: "a", target: "b" }]
  );
  expect(sep.waypoints).toHaveLength(1);
});

test("normalizeAiGraph repairs real LLM synonyms, nulls, bad IDs, icons, and dangling edges", () => {
  const repaired = normalizeAiGraph({
    title: "Login System",
    direction: "TD",
    nodes: [
      { id: "api gateway", label: "API Gateway", shape: "gateway", brandIcon: "unknown-slug", group: null },
      { id: "auth check", label: "Valid Token?", shape: "decision", brandIcon: "lock", group: "Security" },
      { id: "user db", label: "Users DB", shape: "db", brandIcon: "postgres", group: "Data" }
    ],
    edges: [
      { from: "api gateway", to: "Valid Token?", label: "Verify", dashed: null },
      { source: "auth check", target: "user db", label: "Lookup" },
      { source: "user db", target: "nonexistent_node", label: "Dropped" }
    ]
  });
  expect(repaired.direction).toBe("TB");
  expect(repaired.nodes[0]).toMatchObject({ id: "api_gateway", shape: "api" });
  expect(repaired.nodes[0]!.brandIcon).toBeUndefined();
  expect(repaired.nodes[1]!.shape).toBe("diamond");
  expect(repaired.nodes[2]).toMatchObject({ shape: "database", brandIcon: "postgresql" });
  expect(repaired.edges).toHaveLength(2);
});

test("smooth freehand path, triangle geometry and Smart Pen classification", () => {
  const path = smoothStrokeSvgPath([
    { x: 0, y: 0 },
    { x: 10, y: 12 },
    { x: 24, y: 6 },
    { x: 40, y: 10 }
  ]);
  expect(path).toContain("M 0 0");
  expect(path).toContain(" Q ");
  expect(connectionPointsFor("triangle")).toHaveLength(4);
  expect(() =>
    graph.parse({
      nodes: [
        { id: "tri", label: "Warning", shape: "triangle", x: 10, y: 20, width: 120, height: 100 },
        { id: "hw", label: "Hello", shape: "text", handwriting: true, x: 180, y: 20 }
      ],
      edges: []
    })
  ).not.toThrow();

  const makeStroke = (id: string, pts: Array<{ x: number; y: number }>): SmartStroke => {
    const minX = Math.min(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxX = Math.max(...pts.map((p) => p.x));
    const maxY = Math.max(...pts.map((p) => p.y));
    return {
      id,
      x: minX,
      y: minY,
      width: Math.max(4, maxX - minX),
      height: Math.max(4, maxY - minY),
      color: "#176451",
      thickness: 2.5,
      points: pts.map((p) => ({ x: p.x - minX, y: p.y - minY }))
    };
  };

  // Triangle
  const triStroke = makeStroke("s-tri", [
    { x: 100, y: 20 },
    { x: 145, y: 80 },
    { x: 180, y: 130 },
    { x: 95, y: 132 },
    { x: 22, y: 130 },
    { x: 60, y: 72 },
    { x: 101, y: 22 }
  ]);
  expect(classifyGeometricShape(triStroke, [triStroke])?.kind).toBe("triangle");

  // Rectangle
  const rectStroke = makeStroke("s-rect", [
    { x: 20, y: 20 },
    { x: 120, y: 21 },
    { x: 180, y: 20 },
    { x: 179, y: 110 },
    { x: 90, y: 112 },
    { x: 21, y: 110 },
    { x: 20, y: 22 }
  ]);
  expect(classifyGeometricShape(rectStroke, [rectStroke])?.kind).toBe("rectangle");

  // Large solo circle -> ellipse; small handwritten 'O' or inline 'O' -> handwriting (null)
  const circlePts = (cx: number, cy: number, r: number) =>
    Array.from({ length: 28 }, (_, i) => {
      const a = (i / 27) * Math.PI * 2;
      return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    });
  const bigCircle = makeStroke("s-big-o", circlePts(200, 200, 56));
  const smallHandO = makeStroke("s-small-o", circlePts(200, 200, 22));
  const neighborI = makeStroke("s-neighbor", [
    { x: 250, y: 180 },
    { x: 250, y: 222 }
  ]);
  expect(classifyGeometricShape(bigCircle, [bigCircle])?.kind).toBe("ellipse");
  expect(classifyGeometricShape(smallHandO, [smallHandO])).toBeNull();
  expect(classifyGeometricShape(bigCircle, [bigCircle, neighborI])).toBeNull();

  // Straight solo line vs crossbar near letter
  const longLine = makeStroke("s-line", [
    { x: 10, y: 50 },
    { x: 80, y: 51 },
    { x: 160, y: 50 }
  ]);
  expect(classifyGeometricShape(longLine, [longLine])?.kind).toBe("line");

  // Multi-stroke letter H clustering + word gap + 28x28 rasterization
  const hLeft = makeStroke("h1", [
    { x: 10, y: 10 },
    { x: 10, y: 60 }
  ]);
  const hRight = makeStroke("h2", [
    { x: 34, y: 10 },
    { x: 34, y: 60 }
  ]);
  const hBar = makeStroke("h3", [
    { x: 10, y: 35 },
    { x: 34, y: 35 }
  ]);
  const iNext = makeStroke("i1", [
    { x: 52, y: 12 },
    { x: 52, y: 60 }
  ]);
  const groups = clusterHandwritingStrokes([hLeft, hRight, hBar, iNext]);
  expect(groups).toHaveLength(1);
  expect(groups[0]!.clusters).toHaveLength(2);
  expect(groups[0]!.clusters[0]!.strokeIds).toHaveLength(3);
  const vec = rasterizeClusterTo28x28(groups[0]!.clusters[0]!);
  expect(vec).toHaveLength(784);
  expect(Math.max(...vec)).toBeGreaterThan(0.9);
});
