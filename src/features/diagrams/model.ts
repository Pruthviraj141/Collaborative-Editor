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
import { graph, type Graph, type GraphNode, type GraphEdge } from "../../../shared/graph";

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
    const maps = diagram(doc, id);
    let current = readGraph(doc, id);
    const nodes = new Map(current.nodes.map((node) => [node.id, node]));
    const edges = new Map(current.edges.map((edge) => [edge.id!, edge]));
    const dirtyNodes = new Set<string>();
    const dirtyEdges = new Set<string>();
    type Change = { path: (string | number)[]; changes: { keys: Map<string, unknown> } };
    const collect = (events: Change[], dirty: Set<string>) => {
      for (const event of events) {
        if (typeof event.path[0] === "string") dirty.add(event.path[0]);
        else for (const key of event.changes.keys.keys()) dirty.add(key);
      }
    };
    const onNodes = (events: Change[]) => collect(events, dirtyNodes);
    const onEdges = (events: Change[]) => collect(events, dirtyEdges);
    const flush = () => {
      if (!dirtyNodes.size && !dirtyEdges.size) return;
      let membershipChanged = false;
      const nodesChanged = dirtyNodes.size > 0;
      const edgesChanged = dirtyEdges.size > 0;
      for (const nodeId of dirtyNodes) {
        const row = maps.nodes.get(nodeId);
        const parsed = row && graph.shape.nodes.element.safeParse({ ...row.toJSON(), id: nodeId });
        const node = parsed && parsed.success ? parsed.data : undefined;
        if (nodes.has(nodeId) !== Boolean(node)) membershipChanged = true;
        if (node) nodes.set(nodeId, node as GraphNode);
        else nodes.delete(nodeId);
      }
      for (const edgeId of dirtyEdges) {
        const row = maps.edges.get(edgeId);
        const parsed = row && graph.shape.edges.element.safeParse({ ...row.toJSON(), id: edgeId });
        if (parsed && parsed.success) edges.set(edgeId, parsed.data as GraphEdge);
        else edges.delete(edgeId);
      }
      current = {
        nodes: nodesChanged ? [...nodes.values()] : current.nodes,
        edges:
          edgesChanged || membershipChanged
            ? [...edges.values()].filter((edge) => nodes.has(edge.source) && nodes.has(edge.target))
            : current.edges
      };
      dirtyNodes.clear();
      dirtyEdges.clear();
      setValue(current);
    };
    maps.nodes.observeDeep(onNodes);
    maps.edges.observeDeep(onEdges);
    // One publication after both maps have finished the same Yjs transaction.
    doc.on("afterTransaction", flush);
    setValue(current);
    return () => {
      maps.nodes.unobserveDeep(onNodes);
      maps.edges.unobserveDeep(onEdges);
      doc.off("afterTransaction", flush);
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
