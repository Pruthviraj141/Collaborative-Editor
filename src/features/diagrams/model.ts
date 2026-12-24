import { useEffect, useState } from "react";
import type { Doc } from "yjs";
import {
  diagram,
  getDiagramTitle,
  randomId,
  setDiagramTitle,
  setEdge,
  setNode
} from "../../../shared/diagrams";
import { graph, type Graph } from "../../../shared/graph";

export function readGraph(doc: Doc, id: string): Graph {
  const { nodes, edges } = diagram(doc, id);
  const result = graph.safeParse({
    nodes: [...nodes].map(([id, row]) => ({ ...row.toJSON(), id })),
    edges: [...edges]
      .map(([id, row]) => ({ ...row.toJSON(), id }))
      .filter(
        (edge) =>
          nodes.has(String((edge as Record<string, unknown>).source)) &&
          nodes.has(String((edge as Record<string, unknown>).target))
      )
  });
  return result.success ? result.data : { nodes: [], edges: [] };
}

export function useGraph(doc: Doc, id: string) {
  const [value, setValue] = useState(() => readGraph(doc, id));
  useEffect(() => {
    const refresh = () => setValue(readGraph(doc, id));
    const { nodes, edges } = diagram(doc, id);
    nodes.observeDeep(refresh);
    edges.observeDeep(refresh);
    refresh();
    return () => {
      nodes.unobserveDeep(refresh);
      edges.unobserveDeep(refresh);
    };
  }, [doc, id]);
  return value;
}

export function useDiagramTitle(doc: Doc, id: string) {
  const [title, setTitle] = useState(() => getDiagramTitle(doc, id));
  useEffect(() => {
    const refresh = () => setTitle(getDiagramTitle(doc, id));
    const { meta } = diagram(doc, id);
    meta.observe(refresh);
    refresh();
    return () => meta.unobserve(refresh);
  }, [doc, id]);
  return title;
}

export function appendGraph(doc: Doc, id: string, value: Graph, origin?: unknown): string[] {
  const ids = new Map(value.nodes.map((node) => [node.id, randomId()]));
  const createdIds = [...ids.values()];
  doc.transact(() => {
    if (value.title && !diagram(doc, id).meta.get("title")) {
      setDiagramTitle(doc, id, value.title, origin);
    }
    for (const { id: previous, ...fields } of value.nodes)
      setNode(doc, id, ids.get(previous)!, fields);
    for (const { source, target, ...edge } of value.edges) {
      setEdge(doc, id, randomId(), {
        ...edge,
        source: ids.get(source),
        target: ids.get(target)
      });
    }
  }, origin);
  return createdIds;
}
