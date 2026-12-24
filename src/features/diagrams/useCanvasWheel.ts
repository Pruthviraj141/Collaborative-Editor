import { useEffect, type RefObject } from "react";
import { useReactFlow } from "@xyflow/react";
import { CANVAS_SCROLL_SPEED, wheelPixels, zoomAtPointer } from "./viewport";

export function useCanvasWheel(stageRef: RefObject<HTMLDivElement | null>) {
  const flow = useReactFlow();
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      const target = event.target as HTMLElement;
      const canvas = target.closest<HTMLElement>(".react-flow");
      if (
        !canvas ||
        target.closest(".nowheel, input, textarea, select, [contenteditable], [role='textbox']")
      )
        return;
      // Native React Flow handles normal scrolling and touch pinch. Normalize its
      // Linux wheel-pinch gap, Meta-wheel, and the unsupported page delta mode.
      if (!event.ctrlKey && !event.metaKey && event.deltaMode !== 2) return;
      event.preventDefault();
      event.stopPropagation();
      const bounds = canvas.getBoundingClientRect();
      const viewport = flow.getViewport();
      const dy = wheelPixels(event.deltaY, event.deltaMode, bounds.height);
      if (event.ctrlKey || event.metaKey) {
        void flow.setViewport(
          zoomAtPointer(
            viewport,
            {
              x: event.clientX - bounds.left,
              y: event.clientY - bounds.top
            },
            dy
          ),
          { duration: 0 }
        );
      } else {
        const dx = wheelPixels(event.deltaX, event.deltaMode, bounds.width);
        void flow.setViewport(
          {
            ...viewport,
            x: viewport.x - (event.shiftKey && !dx ? dy : dx) * CANVAS_SCROLL_SPEED,
            y: viewport.y - (event.shiftKey && !dx ? 0 : dy) * CANVAS_SCROLL_SPEED
          },
          { duration: 0 }
        );
      }
    };
    stage.addEventListener("wheel", onWheel, { capture: true, passive: false });
    return () => stage.removeEventListener("wheel", onWheel, true);
  }, [flow, stageRef]);
}
