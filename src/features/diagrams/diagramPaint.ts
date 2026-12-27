// Theme and contrast adjustments apply only at render time.
export function diagramPaint(_channel: "fill" | "frame" | "stroke" | "text", color: string) {
  return color;
}

const LIGHT_INK = "#18232e";
const DARK_INK = "#efede7";
const DARK_CANVAS = "#141b24";

function rgb(hex: string) {
  return [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
}

function luminance(channels: number[]) {
  const linear = channels.map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

function readableLabel(preferred: string, background: number[]) {
  const base = luminance(background);
  const contrast = (hex: string) => {
    const ink = luminance(rgb(hex));
    return (Math.max(ink, base) + 0.05) / (Math.min(ink, base) + 0.05);
  };
  if (contrast(preferred) >= 4.5) return preferred;
  return contrast("#000000") >= 4.5 ? "#000000" : "#ffffff";
}

export function diagramLabelPaint(
  textColor: string | undefined,
  fill: string,
  surface = "#f3f5f7",
  fillOpacity = 1,
  paper = false
) {
  const solid = /^#[\da-f]{6}$/i.test(fill);
  const channels = solid ? rgb(fill) : null;
  // An opaque shape is its own background. App theme cannot change its ink.
  if (channels && fillOpacity === 1) return readableLabel(textColor ?? "#000000", channels);
  const onSurface = (background: string, defaultInk: string) => {
    const base = rgb(background);
    const behindText = channels?.map((channel, i) => channel * fillOpacity + base[i]! * (1 - fillOpacity)) ?? base;
    return readableLabel(textColor ?? defaultInk, behindText);
  };
  const light = onSurface(surface, LIGHT_INK);
  if (paper) return light;
  const dark = onSurface(DARK_CANVAS, channels ? LIGHT_INK : DARK_INK);
  return light === dark ? light : `light-dark(${light}, ${dark})`;
}
