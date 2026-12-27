import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FileText, Mic, Shapes } from "lucide-react";
import { KineticHeadline } from "../components/KineticText";
import { FONT_STACK, WF_THEME } from "../theme";

export const SceneOutro: React.FC<{ isVertical: boolean }> = ({ isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoPop = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const sheenX = interpolate(frame, [20, 120], [-140, 220], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });

  const pillars = [
    { icon: FileText, label: "Write Together", color: WF_THEME.accent },
    { icon: Shapes, label: "Sketch Systems", color: WF_THEME.teal },
    { icon: Mic, label: "Talk Live", color: "#b8873d" }
  ];

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: `radial-gradient(circle at 50% 40%, #ffffff 0%, ${WF_THEME.bgLight} 100%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: isVertical ? "60px 44px 180px" : "44px 72px 110px",
        gap: isVertical ? 36 : 30
      }}
    >
      <div
        style={{
          position: "relative",
          width: 96,
          height: 96,
          borderRadius: 24,
          background: "#141413",
          display: "grid",
          placeItems: "center",
          color: "#ffffff",
          fontFamily: FONT_STACK,
          fontSize: 44,
          fontWeight: 850,
          overflow: "hidden",
          boxShadow: "0 20px 48px rgba(15, 23, 42, 0.2)",
          transform: `scale(${logoPop})`
        }}
      >
        W
        <div
          style={{
            position: "absolute",
            inset: -24,
            background:
              "linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.34) 50%, transparent 65%)",
            transform: `translateX(${sheenX}px)`
          }}
        />
      </div>

      <KineticHeadline
        text="WriterFlow"
        highlight="WriterFlow"
        delayFrames={6}
        fontSize={isVertical ? 64 : 68}
      />

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: 16
        }}
      >
        {pillars.map((p, idx) => {
          const Icon = p.icon;
          const pop = spring({ frame: frame - 18 - idx * 6, fps, config: { damping: 16 } });
          return (
            <div
              key={p.label}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "12px 22px",
                borderRadius: 999,
                background: WF_THEME.surface,
                border: `1.5px solid ${WF_THEME.border}`,
                fontFamily: FONT_STACK,
                fontSize: 19,
                fontWeight: 700,
                color: WF_THEME.ink,
                opacity: pop,
                transform: `translateY(${interpolate(pop, [0, 1], [16, 0])}px)`
              }}
            >
              <Icon size={20} color={p.color} />
              {p.label}
            </div>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 8,
          padding: "14px 30px",
          borderRadius: 14,
          background: WF_THEME.teal,
          color: "#ffffff",
          fontFamily: FONT_STACK,
          fontSize: isVertical ? 24 : 22,
          fontWeight: 700,
          boxShadow: "0 16px 36px rgba(23, 100, 81, 0.24)"
        }}
      >
        writerflow.pruthvi141.workers.dev
      </div>
    </div>
  );
};

