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
  SHAPE_SWATCHES
} from "../src/features/diagrams/geometry";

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
