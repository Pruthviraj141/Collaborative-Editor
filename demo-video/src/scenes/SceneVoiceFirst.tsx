import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Mic, PhoneOff, Volume2 } from "lucide-react";
import { BrowserFrame } from "../components/BrowserFrame";
import { KineticHeadline } from "../components/KineticText";
import { FONT_STACK, WF_THEME } from "../theme";

export const SceneVoiceFirst: React.FC<{ isVertical: boolean }> = ({ isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const joined = frame >= Math.round(1.1 * fps);
  const joinPop = spring({
    frame: frame - Math.round(1.1 * fps),
    fps,
    config: { damping: 14, stiffness: 180 }
  });

  // Switch seamlessly from Doc view -> Diagram view at ~4.4s while Voice stays connected
  const switchToDiagram = spring({
    frame: frame - Math.round(4.4 * fps),
    fps,
    config: { damping: 18, stiffness: 140 }
  });

  const speakerWave = Math.abs(Math.sin(frame * 0.22));
  const bars = [0.45, 0.85, 0.65, 0.95, 0.55].map(
    (base, idx) => base * (0.4 + 0.6 * Math.abs(Math.sin(frame * 0.25 + idx * 1.1)))
  );

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: `radial-gradient(circle at 75% 20%, #eaf4f0 0%, ${WF_THEME.bgLight} 70%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: isVertical ? "60px 44px 180px" : "44px 72px 110px",
        gap: isVertical ? 28 : 24
      }}
    >
      <KineticHeadline
        text="Built-in voice. Zero dropped calls."
        highlight="voice. Zero"
        fontSize={isVertical ? 48 : 50}
      />

      <BrowserFrame width={isVertical ? 960 : 1240} height={isVertical ? 720 : 540}>
        {/* Persistent Top Voice Bar inside the SAME workspace */}
        <div
          style={{
            height: 64,
            padding: "0 24px",
            background: WF_THEME.paper,
            borderBottom: `1px solid ${WF_THEME.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontFamily: FONT_STACK
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 17, fontWeight: 700, color: WF_THEME.ink }}>
              System Architecture Spec
            </span>
            <span
              style={{
                padding: "4px 12px",
                borderRadius: 999,
                background: switchToDiagram > 0.5 ? WF_THEME.accentSoft : WF_THEME.tealSoft,
                color: switchToDiagram > 0.5 ? WF_THEME.accent : WF_THEME.teal,
                fontSize: 13,
                fontWeight: 700
              }}
            >
              {switchToDiagram > 0.5 ? "Diagram Canvas" : "Document Editor"}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "6px 14px",
              borderRadius: 999,
              background: joined ? WF_THEME.tealSoft : "#eef2f6",
              border: `1.5px solid ${joined ? WF_THEME.teal : WF_THEME.border}`,
              transform: `scale(${joined ? interpolate(joinPop, [0, 1], [0.94, 1]) : 1})`
            }}
          >
            {joined ? (
              <>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background: "#16a34a",
                    boxShadow: `0 0 0 ${4 + speakerWave * 6}px rgba(22, 163, 74, 0.22)`
                  }}
                />
                <span style={{ fontSize: 14, fontWeight: 700, color: WF_THEME.teal }}>
                  Voice Live
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 3, height: 18 }}>
                  {bars.map((h, idx) => (
                    <span
                      key={idx}
                      style={{
                        width: 3,
                        height: Math.max(4, Math.round(h * 18)),
                        borderRadius: 2,
                        background: WF_THEME.teal
                      }}
                    />
                  ))}
                </div>
                <div style={{ display: "flex", marginLeft: 4 }}>
                  {[
                    { name: "D", color: WF_THEME.teal },
                    { name: "A", color: WF_THEME.accent }
                  ].map((av, idx) => (
                    <span
                      key={av.name}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: "50%",
                        background: av.color,
                        color: "#fff",
                        fontSize: 12,
                        fontWeight: 700,
                        display: "grid",
                        placeItems: "center",
                        border: "2px solid #fff",
                        marginLeft: idx > 0 ? -8 : 0
                      }}
                    >
                      {av.name}
                    </span>
                  ))}
                </div>
                <Mic size={16} color={WF_THEME.teal} />
                <PhoneOff size={15} color="#b91c1c" />
              </>
            ) : (
              <>
                <Volume2 size={16} color={WF_THEME.ink} />
                <span style={{ fontSize: 14, fontWeight: 700, color: WF_THEME.ink }}>Join Voice</span>
              </>
            )}
          </div>
        </div>

        {/* Workspace body smoothly transitions Doc -> Diagram while Voice Bar stays active */}
        <div style={{ position: "relative", flex: 1, height: "calc(100% - 64px)" }}>
          {/* Document View */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              padding: "40px 64px",
              background: WF_THEME.paper,
              opacity: 1 - switchToDiagram,
              transform: `translateX(${interpolate(switchToDiagram, [0, 1], [0, -60])}px)`,
              fontFamily: FONT_STACK
            }}
          >
            <div style={{ fontSize: 28, fontWeight: 750, color: WF_THEME.ink }}>
              1. Request Flow &amp; Voice Sync
            </div>
            <p style={{ fontSize: 18, color: WF_THEME.muted, lineHeight: 1.6, marginTop: 14 }}>
              Discuss architecture decisions live while editing the spec. Switch directly into the
              diagram canvas without interrupting audio.
            </p>
            <div
              style={{
                marginTop: 26,
                padding: 20,
                borderRadius: 14,
                border: `1.5px solid ${WF_THEME.border}`,
                background: "#fff",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
              }}
            >
              <span style={{ fontWeight: 700, color: WF_THEME.ink }}>System Architecture · 4 shapes</span>
              <span style={{ color: WF_THEME.accent, fontWeight: 600 }}>Open diagram →</span>
            </div>
          </div>

          {/* Diagram View */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              padding: 40,
              background: "#f4f7fa",
              opacity: switchToDiagram,
              transform: `translateX(${interpolate(switchToDiagram, [0, 1], [60, 0])}px)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 44,
              fontFamily: FONT_STACK
            }}
          >
            {[
              { label: "Client", bg: "#e3f0eb", border: "#527578" },
              { label: "API Gateway", bg: "#e8eff7", border: "#466d99" },
              { label: "Durable Room", bg: "#fff3d9", border: "#b8873d" }
            ].map((node, i) => (
              <React.Fragment key={node.label}>
                <div
                  style={{
                    padding: "24px 30px",
                    borderRadius: 14,
                    background: node.bg,
                    border: `2px solid ${node.border}`,
                    fontSize: 19,
                    fontWeight: 700,
                    color: WF_THEME.ink,
                    boxShadow: "0 10px 24px rgba(15,23,42,0.06)"
                  }}
                >
                  {node.label}
                </div>
                {i < 2 && (
                  <div style={{ fontSize: 28, fontWeight: 700, color: WF_THEME.accent }}>→</div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </BrowserFrame>
    </div>
  );
};

