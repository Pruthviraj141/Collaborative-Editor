import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BrowserFrame } from "../components/BrowserFrame";
import { KineticHeadline } from "../components/KineticText";
import { FONT_STACK, WF_THEME } from "../theme";

const LIVE_TYPED = "Real-time Yjs sync + Durable Objects — zero conflicts.";

export const SceneMeetWriterFlow: React.FC<{ isVertical: boolean; hasLiveCapture: boolean }> = ({
  isVertical,
  hasLiveCapture
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const typedChars = Math.min(
    LIVE_TYPED.length,
    Math.max(0, Math.floor((frame - 24) * 0.45))
  );
  const caretOn = Math.floor(frame / 18) % 2 === 0;

  const cursorAX = interpolate(frame, [0, 120, 260], [180, 520, 440], { extrapolateRight: "clamp" });
  const cursorAY = interpolate(frame, [0, 120, 260], [240, 185, 290], { extrapolateRight: "clamp" });

  const cursorBX = interpolate(frame, [0, 140, 280], [640, 380, 680], { extrapolateRight: "clamp" });
  const cursorBY = interpolate(frame, [0, 140, 280], [340, 260, 210], { extrapolateRight: "clamp" });

  const badgePop = spring({ frame: frame - 14, fps, config: { damping: 16, stiffness: 160 } });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: `linear-gradient(160deg, #f8fafc 0%, ${WF_THEME.bgLight} 100%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: isVertical ? "60px 44px 180px" : "44px 72px 110px",
        gap: isVertical ? 32 : 26
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: badgePop }}>
        <span
          style={{
            padding: "6px 14px",
            borderRadius: 999,
            background: WF_THEME.tealSoft,
            color: WF_THEME.teal,
            fontFamily: FONT_STACK,
            fontSize: 16,
            fontWeight: 700
          }}
        >
          Live Workspace
        </span>
      </div>

      <KineticHeadline
        text="Meet WriterFlow. Calm, fast, multiplayer."
        highlight="WriterFlow. multiplayer."
        fontSize={isVertical ? 46 : 48}
      />

      <BrowserFrame width={isVertical ? 960 : 1240} height={isVertical ? 700 : 540}>
        {hasLiveCapture ? (
          <Img
            src={staticFile("captures/writing-live.png")}
            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }}
          />
        ) : (
          <div style={{ padding: "48px 64px", fontFamily: FONT_STACK }}>
            <div style={{ fontSize: 34, fontWeight: 750, color: WF_THEME.ink }}>
              System Design Notes
            </div>
            <div style={{ fontSize: 20, color: WF_THEME.muted, marginTop: 18, lineHeight: 1.6 }}>
              {LIVE_TYPED.slice(0, typedChars)}
              <span style={{ opacity: caretOn ? 1 : 0, color: WF_THEME.teal }}>|</span>
            </div>
          </div>
        )}

        {/* Animated live collaborator overlay */}
        <div
          style={{
            position: "absolute",
            left: 28,
            bottom: 24,
            padding: "10px 16px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.95)",
            border: `1px solid ${WF_THEME.border}`,
            boxShadow: "0 10px 24px rgba(15,23,42,0.1)",
            fontFamily: FONT_STACK,
            fontSize: 17,
            fontWeight: 600,
            color: WF_THEME.ink
          }}
        >
          {LIVE_TYPED.slice(0, typedChars)}
          <span style={{ opacity: caretOn ? 1 : 0, color: WF_THEME.teal }}>|</span>
        </div>

        {/* Collaborator Cursor A */}
        <div
          style={{
            position: "absolute",
            left: cursorAX,
            top: cursorAY,
            display: "flex",
            alignItems: "center",
            gap: 6
          }}
        >
          <svg width="20" height="20" viewBox="0 0 16 16">
            <path d="M1 1 L6 14 L8.5 8.5 L14 6 Z" fill={WF_THEME.teal} stroke="#fff" strokeWidth="1.2" />
          </svg>
          <span
            style={{
              padding: "3px 10px",
              borderRadius: 999,
              background: WF_THEME.teal,
              color: "#fff",
              fontFamily: FONT_STACK,
              fontSize: 13,
              fontWeight: 700
            }}
          >
            Diya
          </span>
        </div>

        {/* Collaborator Cursor B */}
        <div
          style={{
            position: "absolute",
            left: cursorBX,
            top: cursorBY,
            display: "flex",
            alignItems: "center",
            gap: 6
          }}
        >
          <svg width="20" height="20" viewBox="0 0 16 16">
            <path d="M1 1 L6 14 L8.5 8.5 L14 6 Z" fill={WF_THEME.accent} stroke="#fff" strokeWidth="1.2" />
          </svg>
          <span
            style={{
              padding: "3px 10px",
              borderRadius: 999,
              background: WF_THEME.accent,
              color: "#fff",
              fontFamily: FONT_STACK,
              fontSize: 13,
              fontWeight: 700
            }}
          >
            Aarav
          </span>
        </div>
      </BrowserFrame>
    </div>
  );
};

