import type { Viewport } from "@xyflow/react";

// Screen pixels per scroll pixel; direct pointer dragging stays at 1:1.
export const CANVAS_SCROLL_SPEED = 1.25;
export const CANVAS_MIN_ZOOM = 0.15;
export const CANVAS_MAX_ZOOM = 3;

export function wheelPixels(delta: number, mode: number, pageSize: number): number {
  return delta * (mode === 1 ? 20 : mode === 2 ? pageSize : 1);
}

export function zoomAtPointer(
  viewport: Viewport,
  point: { x: number; y: number },
  delta: number
): Viewport {
  // Retain fractional trackpad deltas; bound single coarse wheel/page events.
  const exponent = Math.max(-0.24, Math.min(0.24, -delta * 0.008));
  const zoom = Math.max(CANVAS_MIN_ZOOM, Math.min(CANVAS_MAX_ZOOM, viewport.zoom * 2 ** exponent));
  const ratio = zoom / viewport.zoom;
  return {
    x: point.x - (point.x - viewport.x) * ratio,
    y: point.y - (point.y - viewport.y) * ratio,
    zoom
  };
}
