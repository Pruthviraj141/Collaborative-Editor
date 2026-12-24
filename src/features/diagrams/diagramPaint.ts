const darkPaint = {
  fill: "var(--diagram-fill) 91%",
  frame: "var(--diagram-frame) 96%",
  stroke: "var(--diagram-stroke) 80%",
  text: "var(--diagram-text) 94%"
} as const;

export function diagramPaint(channel: keyof typeof darkPaint, color: string) {
  if (color === "transparent" || color === "none") return color;
  return `light-dark(${color}, color-mix(in srgb, ${darkPaint[channel]}, ${color}))`;
}
