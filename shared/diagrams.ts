import * as Y from "yjs";

export function randomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function diagram(doc: Y.Doc, id: string) {
  return {
    nodes: doc.getMap<Y.Map<unknown>>(`diagram:${id}:nodes`),
    edges: doc.getMap<Y.Map<unknown>>(`diagram:${id}:edges`),
    meta: doc.getMap<unknown>(`diagram:${id}:meta`)
  };
}

export function getDiagramTitle(doc: Y.Doc, id: string): string {
  const value = diagram(doc, id).meta.get("title");
  return typeof value === "string" && value.trim() ? value : "Diagram";
}

export function setDiagramTitle(doc: Y.Doc, id: string, title: string, origin?: unknown) {
  const clean = title.trim().slice(0, 120);
  doc.transact(() => {
    diagram(doc, id).meta.set("title", clean || "Diagram");
  }, origin);
}

export function setNode(doc: Y.Doc, id: string, nodeId: string, fields: Record<string, unknown>) {
  const { nodes } = diagram(doc, id);
  doc.transact(() => {
    let node = nodes.get(nodeId);
    if (!node) {
      node = new Y.Map();
      nodes.set(nodeId, node);
    }
    for (const [key, value] of Object.entries(fields)) {
      if (value === undefined) node.delete(key);
      else node.set(key, value);
    }
  });
}

export function setEdge(doc: Y.Doc, id: string, edgeId: string, fields: Record<string, unknown>) {
  const { edges } = diagram(doc, id);
  doc.transact(() => {
    let edge = edges.get(edgeId);
    if (!edge) {
      edge = new Y.Map();
      edges.set(edgeId, edge);
    }
    for (const [key, value] of Object.entries(fields)) {
      if (value === undefined) edge.delete(key);
      else edge.set(key, value);
    }
  });
}
