import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FileText, Shapes, Video } from "lucide-react";
import { KineticHeadline } from "../components/KineticText";
import { FONT_STACK, WF_THEME } from "../theme";

export const SceneTabChaos: React.FC<{ isVertical: boolean }> = ({ isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase 1 (0..3.6s): 3 messy separate tabs appear; Phase 2 (3.6s+): merge into 1 WriterFlow pill
  const mergeProgress = spring({
    frame: frame - Math.round(3.6 * fps),
    fps,
    config: { damping: 16, stiffness: 130 }
  });

  const tabs = [
    {
      title: "Call / Meet Tab",
      subtitle: "Separate link · mic check",
      icon: Video,
      color: "#b86f79",
      bg: "#fff1f2",
      offsetX: isVertical ? 0 : -340,
      offsetY: isVertical ? -190 : -18
    },
    {
      title: "Diagram Tool Tab",
      subtitle: "Export PNG · re-upload",
      icon: Shapes,
      color: "#b8873d",
      bg: "#fffbeb",
      offsetX: 0,
      offsetY: 0
    },
    {
      title: "Document Tab",
      subtitle: "Copy-paste notes again",
      icon: FileText,
      color: "#466d99",
      bg: "#eff6ff",
      offsetX: isVertical ? 0 : 340,
      offsetY: isVertical ? 190 : 18
    }
  ];

  const unifiedPop = spring({
    frame: frame - Math.round(4.1 * fps),
    fps,
    config: { damping: 14, stiffness: 170 }
  });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: `radial-gradient(circle at 50% 35%, #ffffff 0%, ${WF_THEME.bgLight} 100%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: isVertical ? 48 : 72,
        gap: isVertical ? 48 : 56
      }}
    >
      <KineticHeadline
        text="Why open 3 different tabs for 1 idea?"
        highlight="3 different"
        fontSize={isVertical ? 54 : 58}
      />

      <div
        style={{
          position: "relative",
          width: isVertical ? 760 : 1120,
          height: isVertical ? 540 : 280,
          display: "flex",
          alignItems: "center",
          justifyContent: "center"
        }}
      >
        {tabs.map((tab, idx) => {
          const Icon = tab.icon;
          const enter = spring({
            frame: frame - idx * 8,
            fps,
            config: { damping: 14, stiffness: 180 }
          });
          const jitter = Math.sin((frame + idx * 14) * 0.14) * 3.5 * (1 - mergeProgress);
          const x = interpolate(mergeProgress, [0, 1], [tab.offsetX, 0]);
          const y = interpolate(mergeProgress, [0, 1], [tab.offsetY + jitter, 0]);
          const opacity = interpolate(mergeProgress, [0, 0.7, 1], [enter, 0.35, 0]);
          const scale = interpolate(mergeProgress, [0, 1], [enter, 0.65]);

          return (
            <div
              key={tab.title}
              style={{
                position: "absolute",
                width: isVertical ? 420 : 300,
                padding: "24px 22px",
                borderRadius: 18,
                background: WF_THEME.surface,
                border: `1.5px solid ${WF_THEME.border}`,
                boxShadow: "0 18px 40px rgba(15, 23, 42, 0.08)",
                display: "flex",
                alignItems: "center",
                gap: 16,
                transform: `translate(${x}px, ${y}px) scale(${scale})`,
                opacity
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 14,
                  background: tab.bg,
                  color: tab.color,
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0
                }}
              >
                <Icon size={26} />
              </div>
              <div style={{ fontFamily: FONT_STACK }}>
                <div style={{ fontSize: 20, fontWeight: 700, color: WF_THEME.ink }}>{tab.title}</div>
                <div style={{ fontSize: 15, color: WF_THEME.muted, marginTop: 4 }}>{tab.subtitle}</div>
              </div>
            </div>
          );
        })}

        <div
          style={{
            position: "absolute",
            padding: isVertical ? "32px 42px" : "28px 46px",
            borderRadius: 24,
            background: WF_THEME.surface,
            border: `2px solid ${WF_THEME.teal}`,
            boxShadow: "0 24px 60px rgba(23, 100, 81, 0.16)",
            display: "flex",
            alignItems: "center",
            gap: 22,
            opacity: unifiedPop,
            transform: `scale(${interpolate(unifiedPop, [0, 1], [0.84, 1])})`
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              background: "#141413",
              display: "grid",
              placeItems: "center",
              color: "#ffffff",
              fontFamily: FONT_STACK,
              fontSize: 28,
              fontWeight: 800
            }}
          >
            W
          </div>
          <div style={{ fontFamily: FONT_STACK }}>
            <div style={{ fontSize: 32, fontWeight: 800, color: WF_THEME.ink }}>One WriterFlow Tab</div>
            <div style={{ fontSize: 19, color: WF_THEME.teal, fontWeight: 600, marginTop: 4 }}>
              Write · Diagram · Talk Live
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

