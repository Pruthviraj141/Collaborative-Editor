import { expect, test } from "vitest";
import { wheelPixels, zoomAtPointer } from "../src/features/diagrams/viewport";
import { DEFAULT_DIAGRAM_FONT_SIZE } from "../src/features/diagrams/defaults";
import { styleGeneratedGraph } from "../src/features/diagrams/generatedStyle";
import { DIAGRAM_TEMPLATES, getLaidOutTemplate } from "../src/features/diagrams/templates";

test("wheel units retain small trackpad deltas and normalize Linux line/page events", () => {
  expect(wheelPixels(0.25, 0, 800)).toBe(0.25);
  expect(wheelPixels(3, 1, 800)).toBe(60);
  expect(wheelPixels(-1, 2, 800)).toBe(-800);
});

test("zoom keeps the canvas point under the cursor, bounds coarse steps and respects zoom limits", () => {
  const viewport = { x: 72, y: -14, zoom: 0.8 };
  const point = { x: 400, y: 250 };
  const next = zoomAtPointer(viewport, point, -5);
  expect((point.x - next.x) / next.zoom).toBeCloseTo((point.x - viewport.x) / viewport.zoom);
  expect((point.y - next.y) / next.zoom).toBeCloseTo((point.y - viewport.y) / viewport.zoom);
  expect(next.zoom).toBeGreaterThan(viewport.zoom);
  expect(zoomAtPointer(viewport, point, -100000).zoom).toBeLessThan(viewport.zoom * 1.2);
  expect(zoomAtPointer({ ...viewport, zoom: 3 }, point, -50).zoom).toBe(3);
  expect(zoomAtPointer({ ...viewport, zoom: 0.15 }, point, 50).zoom).toBe(0.15);
});

test("new generated labels use 15px while authored sizes and template colors survive", () => {
  expect(DEFAULT_DIAGRAM_FONT_SIZE).toBe(15);
  const styled = styleGeneratedGraph({
    nodes: [
      { id: "default", label: "New label" },
      { id: "authored", label: "Custom label", fontSize: 26, fill: "#ffe4ea" }
    ],
    edges: []
  });
  expect(styled.nodes[0]!.fontSize).toBe(15);
  expect(styled.nodes[1]).toMatchObject({ fontSize: 26, fill: "#ffe4ea" });
  for (const template of DIAGRAM_TEMPLATES) {
    expect(getLaidOutTemplate(template).nodes.every((node) => node.fontSize === 15)).toBe(true);
  }
});
