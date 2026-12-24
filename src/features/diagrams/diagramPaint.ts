// Authored diagram colors are presentation data, shared unchanged between themes.
// App surfaces use theme tokens; shape fills, text and strokes retain the chosen color.
export function diagramPaint(_channel: "fill" | "frame" | "stroke" | "text", color: string) {
  return color;
}
