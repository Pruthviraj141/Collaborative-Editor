type Point = { x: number; y: number };

export function drawingBox(start: Point, end: Point, square: boolean) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  let width = Math.min(2400, Math.max(32, Math.abs(dx)));
  let height = Math.min(2400, Math.max(24, Math.abs(dy)));
  if (square) width = height = Math.max(width, height);
  return {
    x: dx < 0 ? start.x - width : start.x,
    y: dy < 0 ? start.y - height : start.y,
    width,
    height
  };
}

export function drawingLine(start: Point, end: Point, constrained: boolean) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.min(2400, Math.max(32, Math.hypot(dx, dy)));
  const rawAngle = Math.atan2(dy, dx);
  const step = Math.PI / 4;
  const angle = constrained ? Math.round(rawAngle / step) * step : rawAngle;
  return {
    length,
    angle,
    end: { x: start.x + length * Math.cos(angle), y: start.y + length * Math.sin(angle) }
  };
}
