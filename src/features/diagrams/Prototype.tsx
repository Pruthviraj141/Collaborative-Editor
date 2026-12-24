import { useCallback, useEffect, useMemo } from "react";
import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import {
  ReactFlow,
  Background,
  Handle,
  Position,
  applyNodeChanges,
  useNodesState,
  useEdgesState,
  addEdge,
  type Connection,
  type NodeProps,
  type Node
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
function Card({ data }: NodeProps<Node<{ label: string }>>) {
  return (
    <div className="diagram-card">
      <Handle type="target" position={Position.Left} />
      {data.label}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const nodeTypes = { card: Card };
export default function Prototype() {
  const [nodes, setNodes] = useNodesState([
    { id: "a", type: "card", position: { x: 0, y: 0 }, data: { label: "Browser" } },
    { id: "b", type: "card", position: { x: 250, y: 100 }, data: { label: "Worker" } }
  ]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([{ id: "ab", source: "a", target: "b" }]);
  const doc = useMemo(() => new Y.Doc(), []);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("room") ?? "diagram-prototype";
    const provider = new HocuspocusProvider({
      url: `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/collab/${id}`,
      name: id,
      document: doc,
      token: `phase0:${id}:editor`
    });
    const positions = doc.getMap<{ x: number; y: number }>("diagram:prototype:positions");
    const sync = () =>
      setNodes((ns) => ns.map((n) => ({ ...n, position: positions.get(n.id) ?? n.position })));
    positions.observe(sync);
    return () => {
      positions.unobserve(sync);
      provider.destroy();
    };
  }, [doc, setNodes]);
  const onConnect = useCallback((c: Connection) => setEdges((e) => addEdge(c, e)), [setEdges]);
  return (
    <div style={{ height: 360 }}>
      <button onClick={() => doc.getMap("diagram:prototype:positions").set("a", { x: 80, y: 60 })}>
        Move shared node
      </button>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={(c) => setNodes((n) => applyNodeChanges(c, n))}
        onNodeDragStop={(_, node) =>
          doc.getMap("diagram:prototype:positions").set(node.id, node.position)
        }
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        fitView
      >
        <Background />
      </ReactFlow>
    </div>
  );
}
