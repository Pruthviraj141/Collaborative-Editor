import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_STACK, WF_THEME } from "../theme";

export const BrowserFrame: React.FC<{
  url?: string;
  dark?: boolean;
  width: number;
  height: number;
  children: React.ReactNode;
}> = ({ url = "writerflow.pruthvi141.workers.dev", dark = false, width, height, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 150 }
  });
  const scale = interpolate(enter, [0, 1], [0.95, 1]);
  const y = interpolate(enter, [0, 1], [28, 0]);

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 20,
        overflow: "hidden",
        background: dark ? WF_THEME.darkSurface : WF_THEME.surface,
        border: `1.5px solid ${dark ? WF_THEME.darkBorder : WF_THEME.border}`,
        boxShadow: "0 28px 70px rgba(15, 23, 42, 0.16), 0 6px 18px rgba(15, 23, 42, 0.08)",
        display: "flex",
        flexDirection: "column",
        transform: `translateY(${y}px) scale(${scale})`,
        opacity: enter
      }}
    >
      <div
        style={{
          height: 44,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 16px",
          background: dark ? "#18202b" : "#f6f8fb",
          borderBottom: `1px solid ${dark ? WF_THEME.darkBorder : WF_THEME.border}`
        }}
      >
        <div style={{ display: "flex", gap: 8 }}>
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#ef4444" }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#f59e0b" }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#10b981" }} />
        </div>
        <div
          style={{
            padding: "4px 16px",
            borderRadius: 999,
            background: dark ? "#111720" : "#ffffff",
            border: `1px solid ${dark ? WF_THEME.darkBorder : WF_THEME.border}`,
            fontFamily: FONT_STACK,
            fontSize: 13,
            fontWeight: 500,
            color: dark ? "#cbd5e1" : WF_THEME.muted
          }}
        >
          {url}
        </div>
        <div style={{ width: 42 }} />
      </div>
      <div style={{ position: "relative", flex: 1, minHeight: 0, overflow: "hidden" }}>{children}</div>
    </div>
  );
};

