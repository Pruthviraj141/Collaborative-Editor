import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Moon, Sparkles, Sun } from "lucide-react";
import { BrowserFrame } from "../components/BrowserFrame";
import { KineticHeadline } from "../components/KineticText";
import { FONT_STACK, WF_THEME } from "../theme";

export const SceneSmartPen: React.FC<{ isVertical: boolean; hasLiveCapture: boolean }> = ({
  isVertical,
  hasLiveCapture
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase 1 (0..3.6s): Animated Smart Pen ink sketch -> morphs into crisp shapes at ~3.8s
  const drawPct = interpolate(frame, [12, Math.round(3.1 * fps)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });
  const convertPop = spring({
    frame: frame - Math.round(3.7 * fps),
    fps,
    config: { damping: 14, stiffness: 170 }
  });
  // Phase 2 (~6.8s): Dark canvas toggle
  const darkSwitch = spring({
    frame: frame - Math.round(6.6 * fps),
    fps,
    config: { damping: 18, stiffness: 150 }
  });

  const isDark = darkSwitch > 0.5;
  const penLength = 520;
  const dashOffset = penLength * (1 - drawPct);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: isDark ? "#0f151e" : WF_THEME.bgLight,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: isVertical ? "60px 44px 180px" : "44px 72px 110px",
        gap: isVertical ? 28 : 22
      }}
    >
      <KineticHeadline
        text="Smart Pen + 60fps Canvas."
        highlight="Smart Pen"
        color={isDark ? "#f1f5f9" : WF_THEME.ink}
        fontSize={isVertical ? 48 : 50}
      />

      <BrowserFrame dark={isDark} width={isVertical ? 960 : 1240} height={isVertical ? 720 : 540}>
        {/* Floating Smart Pen / Theme bar */}
        <div
          style={{
            position: "absolute",
            top: 16,
            left: 20,
            right: 20,
            zIndex: 10,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "7px 14px",
              borderRadius: 10,
              background: isDark ? WF_THEME.darkSurface : "#fff",
              border: `1.5px solid ${WF_THEME.teal}`,
              fontFamily: FONT_STACK,
              fontSize: 14,
              fontWeight: 700,
              color: isDark ? "#6ee7b7" : WF_THEME.teal
            }}
          >
            <Sparkles size={15} /> Smart Pen Active
          </div>

          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "7px 14px",
              borderRadius: 10,
              background: isDark ? WF_THEME.darkSurface : "#fff",
              border: `1px solid ${isDark ? WF_THEME.darkBorder : WF_THEME.border}`,
              fontFamily: FONT_STACK,
              fontSize: 14,
              fontWeight: 600,
              color: isDark ? "#e2e8f0" : WF_THEME.ink
            }}
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
            {isDark ? "Dark Canvas" : "Light Canvas"}
          </div>
        </div>

        {/* Live capture backdrop after conversion + theme toggle */}
        {hasLiveCapture && convertPop > 0.2 ? (
          <div style={{ position: "absolute", inset: 0, opacity: convertPop }}>
            <Img
              src={staticFile(isDark ? "captures/diagram-dark.png" : "captures/diagram-light.png")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        ) : null}

        {/* Vector Smart Pen Sketch -> Clean Component Morph */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: isDark ? WF_THEME.darkCanvas : "#f8fafc",
            opacity: hasLiveCapture ? 1 - convertPop * 0.92 : 1
          }}
        >
          <svg width="860" height="360" viewBox="0 0 860 360">
            {/* Rough hand-drawn box path */}
            <path
              d="M 85 110 Q 170 105 265 112 Q 268 180 262 245 Q 170 250 82 243 Q 80 180 85 110"
              fill="none"
              stroke={WF_THEME.teal}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={penLength}
              strokeDashoffset={dashOffset}
              opacity={1 - convertPop}
            />
            {/* Rough hand-drawn triangle path */}
            <path
              d="M 430 102 L 525 248 L 335 248 Z"
              fill="none"
              stroke={WF_THEME.accent}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={penLength}
              strokeDashoffset={dashOffset}
              opacity={1 - convertPop}
            />
            {/* Crisp converted shapes */}
            <g opacity={convertPop}>
              <rect
                x="80"
                y="110"
                width="190"
                height="135"
                rx="12"
                fill={isDark ? "#1e3a34" : "#e3f0eb"}
                stroke={WF_THEME.teal}
                strokeWidth="3"
              />
              <text
                x="175"
                y="184"
                textAnchor="middle"
                fontFamily={FONT_STACK}
                fontSize="22"
                fontWeight="700"
                fill={isDark ? "#f8fafc" : WF_THEME.ink}
              >
                API Node
              </text>

              <polygon
                points="430,102 528,248 332,248"
                fill={isDark ? "#1e293b" : "#e8eff7"}
                stroke={WF_THEME.accent}
                strokeWidth="3"
              />
              <text
                x="430"
                y="214"
                textAnchor="middle"
                fontFamily={FONT_STACK}
                fontSize="20"
                fontWeight="700"
                fill={isDark ? "#f8fafc" : WF_THEME.ink}
              >
                Router
              </text>

              <line
                x1="270"
                y1="178"
                x2="375"
                y2="178"
                stroke={isDark ? "#93c5fd" : WF_THEME.accent}
                strokeWidth="3.5"
              />
            </g>
          </svg>
        </div>
      </BrowserFrame>
    </div>
  );
};

