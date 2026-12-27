import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraMotionBlur } from "@remotion/motion-blur";
import { FileText, Shapes, Video } from "lucide-react";
import { KineticHeadline } from "../components/KineticText";
import { FONT_STACK, WF_THEME } from "../theme";

export const SceneHook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const merge = spring({
    frame: frame - Math.round(1.9 * fps),
    fps,
    config: { damping: 14, stiffness: 160 }
  });
  const reveal = spring({
    frame: frame - Math.round(2.3 * fps),
    fps,
    config: { damping: 13, stiffness: 175 }
  });

  const tabs = [
    { label: "Call Tab", sub: "Zoom / Meet", icon: Video, color: "#fb7185", x: -390, y: -16 },
    { label: "Diagram Tab", sub: "Draw.io / Excalidraw", icon: Shapes, color: "#fbbf24", x: 0, y: 12 },
    { label: "Docs Tab", sub: "Word / Docs", icon: FileText, color: "#60a5fa", x: 390, y: -16 }
  ];

  return (
    <CameraMotionBlur shutterAngle={150} samples={4}>
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "56px 80px 120px",
          gap: 56
        }}
      >
        <KineticHeadline
          text="Stop juggling three tabs for one idea."
          highlight="three tabs one"
          fontSize={60}
        />

        <div
          style={{
            position: "relative",
            width: 1240,
            height: 290,
            display: "flex",
            alignItems: "center",
            justifyContent: "center"
          }}
        >
          {tabs.map((tab, idx) => {
            const Icon = tab.icon;
            const enter = spring({
              frame: frame - idx * 6,
              fps,
              config: { damping: 14, stiffness: 200 }
            });
            const wobble = Math.sin((frame + idx * 13) * 0.16) * 4 * (1 - merge);
            const x = interpolate(merge, [0, 1], [tab.x, 0]);
            const y = interpolate(merge, [0, 1], [tab.y + wobble, 0]);
            const scale = interpolate(merge, [0, 1], [enter, 0.62]);
            const opacity = interpolate(merge, [0, 0.65, 1], [enter, 0.35, 0]);

            return (
              <div
                key={tab.label}
                style={{
                  position: "absolute",
                  width: 330,
                  padding: "24px 26px",
                  borderRadius: 20,
                  background: "rgba(30, 41, 59, 0.85)",
                  border: "1px solid rgba(148, 163, 184, 0.25)",
                  boxShadow: "0 24px 50px rgba(0,0,0,0.35)",
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  transform: `translate(${x}px, ${y}px) scale(${scale})`,
                  opacity
                }}
              >
                <div
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 14,
                    background: "rgba(255,255,255,0.07)",
                    display: "grid",
                    placeItems: "center",
                    color: tab.color,
                    flexShrink: 0
                  }}
                >
                  <Icon size={26} />
                </div>
                <div style={{ fontFamily: FONT_STACK }}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: "#f8fafc" }}>{tab.label}</div>
                  <div style={{ fontSize: 15, color: "#94a3b8", marginTop: 3 }}>{tab.sub}</div>
                </div>
              </div>
            );
          })}

          <div
            style={{
              position: "absolute",
              padding: "30px 48px",
              borderRadius: 24,
              background: "linear-gradient(135deg, rgba(16,185,129,0.22), rgba(59,130,246,0.18))",
              border: `2px solid ${WF_THEME.teal}`,
              boxShadow: "0 28px 70px rgba(16, 185, 129, 0.25)",
              display: "flex",
              alignItems: "center",
              gap: 24,
              opacity: reveal,
              transform: `scale(${interpolate(reveal, [0, 1], [0.8, 1])})`
            }}
          >
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 18,
                background: "#0f172a",
                border: "1px solid rgba(255,255,255,0.22)",
                display: "grid",
                placeItems: "center",
                color: "#ffffff",
                fontFamily: FONT_STACK,
                fontSize: 32,
                fontWeight: 800
              }}
            >
              W
            </div>
            <div style={{ fontFamily: FONT_STACK }}>
              <div style={{ fontSize: 36, fontWeight: 800, color: "#ffffff" }}>WriterFlow 2.0</div>
              <div style={{ fontSize: 20, fontWeight: 600, color: "#6ee7b7", marginTop: 4 }}>
                Write · Sketch · Talk Live in 1 Tab
              </div>
            </div>
          </div>
        </div>
      </div>
    </CameraMotionBlur>
  );
};

