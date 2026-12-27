import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_STACK, WF_THEME } from "../theme";

export const BrowserFrame: React.FC<{
  url?: string;
  badge?: string;
  badgeColor?: string;
  dark?: boolean;
  width: number;
  height: number;
  delayFrames?: number;
  children: React.ReactNode;
}> = ({
  url = "writerflow.pruthvi141.workers.dev",
  badge,
  badgeColor = WF_THEME.tealDeep,
  dark = false,
  width,
  height,
  delayFrames = 0,
  children
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame: frame - delayFrames,
    fps,
    config: { damping: 16, stiffness: 170 }
  });
  const scale = interpolate(enter, [0, 1], [0.94, 1]);
  const y = interpolate(enter, [0, 1], [24, 0]);

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 18,
        overflow: "hidden",
        background: dark ? WF_THEME.darkSurface : WF_THEME.surface,
        border: `1.5px solid ${dark ? WF_THEME.darkBorder : "rgba(255,255,255,0.18)"}`,
        boxShadow:
          "0 30px 70px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.08)",
        display: "flex",
        flexDirection: "column",
        transform: `translateY(${y}px) scale(${scale})`,
        opacity: enter
      }}
    >
      <div
        style={{
          height: 42,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 14px",
          background: dark ? "#18202c" : "#f1f5f9",
          borderBottom: `1px solid ${dark ? WF_THEME.darkBorder : WF_THEME.border}`
        }}
      >
        <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#ef4444" }} />
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#f59e0b" }} />
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#10b981" }} />
        </div>
        <div
          style={{
            padding: "3px 14px",
            borderRadius: 999,
            background: dark ? "#0f151f" : "#ffffff",
            border: `1px solid ${dark ? WF_THEME.darkBorder : WF_THEME.border}`,
            fontFamily: FONT_STACK,
            fontSize: 12.5,
            fontWeight: 600,
            color: dark ? "#cbd5e1" : WF_THEME.muted
          }}
        >
          {url}
        </div>
        {badge ? (
          <span
            style={{
              padding: "3px 10px",
              borderRadius: 999,
              background: badgeColor,
              color: "#ffffff",
              fontFamily: FONT_STACK,
              fontSize: 11.5,
              fontWeight: 700
            }}
          >
            {badge}
          </span>
        ) : (
          <div style={{ width: 42 }} />
        )}
      </div>
      <div style={{ position: "relative", flex: 1, minHeight: 0, overflow: "hidden" }}>{children}</div>
    </div>
  );
};
