import { DEFAULT_DIAGRAM_FONT_SIZE } from "./defaults";
import type { Graph, GraphNode } from "../../../shared/graph";
import { SHAPE_SWATCHES } from "./geometry";

function paletteFor(node: GraphNode) {
  const name =
    node.shape === "database" || node.shape === "cache" || node.shape === "diamond"
      ? "Sand"
      : node.shape === "queue"
        ? "Lavender"
        : node.shape === "lock"
          ? "Rose"
          : node.shape === "cloud"
            ? "Teal"
            : node.shape === "user"
              ? "Slate"
              : node.shape === "rounded"
                ? "Sage"
                : "Sky";
  return SHAPE_SWATCHES.find((swatch) => swatch.name === name)!;
}

// Used only when creating templates or applying AI output, never when loading a saved diagram.
export function styleGeneratedGraph(value: Graph): Graph {
  const scale = 1.65;
  return {
    ...value,
    nodes: value.nodes.map((node) => {
      const swatch = paletteFor(node);
      const frame = node.shape === "frame";
      return {
        ...node,
        x: (node.x ?? 0) * scale,
        y: (node.y ?? 0) * scale,
        width: Math.min(2400, (node.width ?? 168) * scale),
        height: Math.min(2400, (node.height ?? 68) * scale),
        fontSize: node.fontSize ?? DEFAULT_DIAGRAM_FONT_SIZE,
        fill: frame ? "transparent" : (node.fill ?? swatch.fill),
        border: frame ? "#6e86a4" : (node.border ?? swatch.border),
        textColor: frame ? "#6e86a4" : (node.textColor ?? swatch.textColor)
      };
    }),
    edges: value.edges.map((edge) => ({
      ...edge,
      stroke: edge.stroke ?? "#738da9",
      waypoints: edge.waypoints?.map((point) => ({ x: point.x * scale, y: point.y * scale }))
    }))
  };
}
