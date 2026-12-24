import { useCallback, useEffect, useRef } from "react";
import type { NodeChange } from "@xyflow/react";
import type { ShapeFlowNode } from "./ShapeNode";

export function useFrameNodeChanges(apply: (changes: NodeChange<ShapeFlowNode>[]) => void) {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const pending = useRef(new Map<string, NodeChange<ShapeFlowNode>>());
  const frame = useRef<number | null>(null);
  const flush = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    const changes = [...pending.current.values()];
    pending.current.clear();
    if (changes.length) applyRef.current(changes);
  }, []);
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    []
  );
  return useCallback(
    (changes: NodeChange<ShapeFlowNode>[]) => {
      if (changes.every((change) => change.type === "position" && change.dragging)) {
        for (const change of changes) if ("id" in change) pending.current.set(change.id, change);
        if (frame.current === null) frame.current = requestAnimationFrame(flush);
      } else {
        // Release, selection and resize must apply immediately and in order.
        flush();
        applyRef.current(changes);
      }
    },
    [flush]
  );
}
