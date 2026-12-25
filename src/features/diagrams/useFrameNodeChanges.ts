import { useCallback, useEffect, useRef } from "react";
import type { NodeChange } from "@xyflow/react";
import type { ShapeFlowNode } from "./ShapeNode";

function isContinuousFrameChange(changes: NodeChange<ShapeFlowNode>[], activeResize: boolean) {
  if (!changes.length) return false;
  const startsOrContinuesResize = changes.some(
    (c) => c.type === "dimensions" && c.resizing === true
  );
  const endsResize = changes.some((c) => c.type === "dimensions" && c.resizing === false);
  if (endsResize) return false;
  const resizingNow = activeResize || startsOrContinuesResize;
  return changes.every(
    (c) =>
      (c.type === "position" && (c.dragging === true || resizingNow)) ||
      (c.type === "dimensions" && (c.resizing === true || (resizingNow && c.resizing !== false)))
  );
}

export function useFrameNodeChanges(apply: (changes: NodeChange<ShapeFlowNode>[]) => void) {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const pending = useRef(new Map<string, NodeChange<ShapeFlowNode>>());
  const frame = useRef<number | null>(null);
  const activeResizeRef = useRef(false);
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
      if (changes.some((c) => c.type === "dimensions" && c.resizing === true)) {
        activeResizeRef.current = true;
      }
      if (isContinuousFrameChange(changes, activeResizeRef.current)) {
        for (const change of changes) {
          if ("id" in change) pending.current.set(`${change.type}:${change.id}`, change);
        }
        if (frame.current === null) frame.current = requestAnimationFrame(flush);
      } else {
        if (changes.some((c) => c.type === "dimensions" && c.resizing === false)) {
          activeResizeRef.current = false;
        }
        // Release, selection and resize-end must apply immediately and in order.
        flush();
        applyRef.current(changes);
      }
    },
    [flush]
  );
}
