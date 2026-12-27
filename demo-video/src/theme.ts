import { loadFont } from "@remotion/google-fonts/PlusJakartaSans";

const { fontFamily: jakartaFont } = loadFont("normal", {
  weights: ["500", "600", "700", "800"],
  subsets: ["latin"]
});

export const WF_THEME = {
  stageBg: "#0d131c",
  stageGlowA: "#16293d",
  stageGlowB: "#11332c",
  paper: "#fcfcfa",
  surface: "#ffffff",
  ink: "#0f172a",
  muted: "#64748b",
  border: "#dce3ec",
  accent: "#3b82f6",
  accentDeep: "#1d4ed8",
  teal: "#10b981",
  tealDeep: "#0f766e",
  amber: "#f59e0b",
  rose: "#f43f5e",
  darkCanvas: "#141b24",
  darkSurface: "#1c2532",
  darkBorder: "#324054"
} as const;

export const FONT_STACK = `${jakartaFont}, "Inter", system-ui, -apple-system, sans-serif`;
