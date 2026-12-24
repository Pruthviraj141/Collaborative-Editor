import { expect, test } from "vitest";
import * as Y from "yjs";
import { setNode, diagram } from "../shared/diagrams";
import { graph } from "../shared/graph";
import {
  buildEdgeGeometry,
  computeSmartSnap,
  connectionPointsFor,
  remapEdgeHandlesForNode
} from "../src/features/diagrams/geometry";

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
