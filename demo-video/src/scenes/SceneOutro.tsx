import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FileText, Mic, Shapes } from "lucide-react";
import { KineticHeadline } from "../components/KineticText";
import { FONT_STACK, WF_THEME } from "../theme";

export const SceneOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoPop = spring({ frame, fps, config: { damping: 14, stiffness: 170 } });
  const sheenX = interpolate(frame, [12, 110], [-140, 220], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });

  const pillars = [
    { icon: FileText, label: "Collaborative Docs", color: "#60a5fa" },
    { icon: Shapes, label: "Smart Pen Diagrams", color: "#34d399" },
    { icon: Mic, label: "Built-in Live Voice", color: "#fbbf24" }
  ];

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "48px 80px 120px",
        gap: 32
      }}
    >
      <div
        style={{
          position: "relative",
          width: 104,
          height: 104,
          borderRadius: 26,
          background: "#141413",
          border: "1.5px solid rgba(255,255,255,0.22)",
          display: "grid",
          placeItems: "center",
          color: "#ffffff",
          fontFamily: FONT_STACK,
          fontSize: 48,
          fontWeight: 800,
          overflow: "hidden",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
          transform: `scale(${logoPop})`
        }}
      >
        W
        <div
          style={{
            position: "absolute",
            inset: -26,
            background:
              "linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.38) 50%, transparent 65%)",
            transform: `translateX(${sheenX}px)`
          }}
        />
      </div>

      <KineticHeadline text="WriterFlow" highlight="WriterFlow" delayFrames={4} fontSize={72} />

      <div style={{ display: "flex", gap: 18 }}>
        {pillars.map((p, idx) => {
          const Icon = p.icon;
          const pop = spring({ frame: frame - 14 - idx * 5, fps, config: { damping: 15 } });
          return (
            <div
              key={p.label}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "13px 24px",
                borderRadius: 999,
                background: "rgba(30, 41, 59, 0.85)",
                border: "1px solid rgba(148, 163, 184, 0.25)",
                fontFamily: FONT_STACK,
                fontSize: 20,
                fontWeight: 700,
                color: "#f8fafc",
                opacity: pop,
                transform: `translateY(${interpolate(pop, [0, 1], [16, 0])}px)`
              }}
            >
              <Icon size={21} color={p.color} />
              {p.label}
            </div>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 6,
          padding: "15px 34px",
          borderRadius: 14,
          background: WF_THEME.tealDeep,
          color: "#ffffff",
          fontFamily: FONT_STACK,
          fontSize: 24,
          fontWeight: 800,
          boxShadow: "0 18px 42px rgba(15, 118, 110, 0.38)"
        }}
      >
        writerflow.pruthvi141.workers.dev
      </div>
    </div>
  );
};
