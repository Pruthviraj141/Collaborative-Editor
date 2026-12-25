import { z } from "zod";
import { layoutGraph } from "./layout";

const identifier = z
  .string()
  .min(1)
  .max(72)
  .regex(/^[a-zA-Z0-9_-]+$/);
const coordinate = z.number().min(-100000).max(100000);
const color = z.union([z.string().regex(/^#[0-9a-f]{6}$/i), z.literal("transparent")]);

export const SHAPE_KINDS = [
  "rectangle",
  "rounded",
  "ellipse",
  "diamond",
  "triangle",
  "text",
  "frame",
  "freehand",
  "line",
  "image",
  "service",
  "database",
  "cloud",
  "api",
  "queue",
  "cache",
  "user",
  "lock"
] as const;

export const graph = z
  .object({
    direction: z.enum(["LR", "TB"]).optional(),
    title: z.string().max(120).optional(),
    nodes: z
      .array(
        z.object({
          id: identifier,
          label: z.string().max(400),
          shape: z.enum(SHAPE_KINDS).optional(),
          brandIcon: z
            .string()
            .min(1)
            .max(40)
            .regex(/^[a-z0-9-]+$/)
            .optional(),
          group: z.string().max(80).optional(),
          x: coordinate.optional(),
          y: coordinate.optional(),
          width: z.number().min(4).max(2400).optional(),
          height: z.number().min(4).max(2400).optional(),
          fill: color.optional(),
          border: color.optional(),
          textColor: z
            .string()
            .regex(/^#[0-9a-f]{6}$/i)
            .optional(),
          borderWidth: z.number().min(0).max(12).optional(),
          borderStyle: z.enum(["solid", "dashed"]).optional(),
          radius: z.number().min(0).max(64).optional(),
          fontSize: z.number().min(10).max(48).optional(),
          fontWeight: z
            .union([z.literal(400), z.literal(500), z.literal(600), z.literal(700)])
            .optional(),
          align: z.enum(["left", "center", "right"]).optional(),
          opacity: z.number().min(0.1).max(1).optional(),
          handles: z.union([z.literal(4), z.literal(8), z.literal(12), z.literal(16)]).optional(),
          layer: z.number().int().min(-1000).max(1000).optional(),
          parentId: identifier.optional(),
          assetId: identifier.optional(),
          points: z
            .array(z.object({ x: coordinate, y: coordinate }))
            .min(2)
            .max(350)
            .optional(),
          freehandStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
          handwriting: z.boolean().optional(),
          lineAngle: z.number().min(-360).max(360).optional(),
          lineArrow: z.enum(["none", "single", "double"]).optional()
        })
      )
      .max(150),
    edges: z
      .array(
        z.object({
          id: identifier.optional(),
          source: identifier,
          target: identifier,
          sourceHandle: identifier.nullable().optional(),
          targetHandle: identifier.nullable().optional(),
          label: z.string().max(120).optional(),
          route: z.enum(["straight", "orthogonal", "free"]).optional(),
          dashed: z.boolean().optional(),
          width: z.number().min(1).max(8).optional(),
          stroke: z
            .string()
            .regex(/^#[0-9a-f]{6}$/i)
            .optional(),
          arrow: z.enum(["none", "single", "double"]).optional(),
          waypoints: z
            .array(z.object({ x: coordinate, y: coordinate }))
            .max(12)
            .optional(),
          labelPosition: z.number().min(0).max(1).optional()
        })
      )
      .max(300)
  })
  .superRefine((value, context) => {
    const nodes = new Set(value.nodes.map((node) => node.id));
    const edges = value.edges.flatMap((edge) => (edge.id ? [edge.id] : []));
    if (
      nodes.size !== value.nodes.length ||
      new Set(edges).size !== edges.length ||
      value.edges.some((edge) => !nodes.has(edge.source) || !nodes.has(edge.target))
    ) {
      context.addIssue({
        code: "custom",
        message: "Diagram contains duplicate identifiers or broken connections."
      });
    }
  });
export type Graph = z.infer<typeof graph>;
export type GraphNode = Graph["nodes"][number];
export type GraphEdge = Graph["edges"][number];
export type ShapeKind = (typeof SHAPE_KINDS)[number];

export function layout(value: Graph): Graph {
  return layoutGraph(value);
}
