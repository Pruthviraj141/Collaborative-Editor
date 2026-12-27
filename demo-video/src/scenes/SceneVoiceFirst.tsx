import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Mic, Volume2 } from "lucide-react";
import { BrowserFrame } from "../components/BrowserFrame";
import { KineticHeadline } from "../components/KineticText";
import { FONT_STACK, WF_THEME } from "../theme";

export const SceneVoiceFirst: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const joined = frame >= Math.round(0.75 * fps);
  const joinPop = spring({
    frame: frame - Math.round(0.75 * fps),
    fps,
    config: { damping: 14, stiffness: 190 }
  });
  const switchToDiagram = spring({
    frame: frame - Math.round(3.4 * fps),
    fps,
    config: { damping: 16, stiffness: 140 }
  });

  const wave = Math.abs(Math.sin(frame * 0.24));
  const bars = [0.5, 0.9, 0.65, 1.0, 0.72, 0.85, 0.55].map(
    (b, idx) => b * (0.35 + 0.65 * Math.abs(Math.sin(frame * 0.28 + idx * 0.9)))
  );

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "36px 80px 115px",
        gap: 24
      }}
    >
      <KineticHeadline
        text="Built-in voice that never drops."
        highlight="voice never drops."
        fontSize={52}
      />

      <BrowserFrame
        badge="Voice + Editor in 1 Tab"
        badgeColor={WF_THEME.tealDeep}
        width={1320}
        height={560}
      >
        {/* Top bar with persistent Voice pill */}
        <div
          style={{
            height: 68,
            padding: "0 28px",
            background: WF_THEME.paper,
            borderBottom: `1px solid ${WF_THEME.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontFamily: FONT_STACK
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ fontSize: 19, fontWeight: 800, color: WF_THEME.ink }}>
              System Architecture Spec
            </span>
            <span
              style={{
                padding: "5px 14px",
                borderRadius: 999,
                background: switchToDiagram > 0.5 ? "#dbeafe" : "#d1fae5",
                color: switchToDiagram > 0.5 ? WF_THEME.accentDeep : WF_THEME.tealDeep,
                fontSize: 13.5,
                fontWeight: 700
              }}
            >
              {switchToDiagram > 0.5 ? "Diagram Canvas Active" : "Document Editor Active"}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "8px 16px",
              borderRadius: 999,
              background: joined ? "#ecfdf5" : "#f1f5f9",
              border: `2px solid ${joined ? WF_THEME.teal : WF_THEME.border}`,
              transform: `scale(${joined ? interpolate(joinPop, [0, 1], [0.92, 1]) : 1})`
            }}
          >
            {joined ? (
              <>
                <span
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: "50%",
                    background: "#16a34a",
                    boxShadow: `0 0 0 ${4 + wave * 7}px rgba(22, 163, 74, 0.25)`
                  }}
                />
                <span style={{ fontSize: 15, fontWeight: 800, color: WF_THEME.tealDeep }}>
                  Voice Connected
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 3, height: 20 }}>
                  {bars.map((h, i) => (
                    <span
                      key={i}
                      style={{
                        width: 3.5,
                        height: Math.max(5, Math.round(h * 20)),
                        borderRadius: 2,
                        background: WF_THEME.tealDeep
                      }}
                    />
                  ))}
                </div>
                <div style={{ display: "flex", marginLeft: 4 }}>
                  {[
                    { init: "A", bg: WF_THEME.tealDeep },
                    { init: "D", bg: WF_THEME.accentDeep }
                  ].map((av, i) => (
                    <span
                      key={av.init}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: "50%",
                        background: av.bg,
                        color: "#fff",
                        fontSize: 13,
                        fontWeight: 800,
                        display: "grid",
                        placeItems: "center",
                        border: "2px solid #fff",
                        marginLeft: i > 0 ? -8 : 0
                      }}
                    >
                      {av.init}
                    </span>
                  ))}
                </div>
                <Mic size={17} color={WF_THEME.tealDeep} />
              </>
            ) : (
              <>
                <Volume2 size={17} color={WF_THEME.ink} />
                <span style={{ fontSize: 15, fontWeight: 700, color: WF_THEME.ink }}>Join Voice</span>
              </>
            )}
          </div>
        </div>

        <div style={{ position: "relative", height: "calc(100% - 68px)", background: "#f8fafc" }}>
          {/* Writing view sliding out */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              padding: "46px 76px",
              opacity: 1 - switchToDiagram,
              transform: `translateX(${interpolate(switchToDiagram, [0, 1], [0, -70])}px)`,
              fontFamily: FONT_STACK
            }}
          >
            <div style={{ fontSize: 30, fontWeight: 800, color: WF_THEME.ink }}>
              Discuss while you write
            </div>
            <p style={{ fontSize: 19, color: WF_THEME.muted, lineHeight: 1.65, marginTop: 14 }}>
              No Zoom tab. No copy-pasted invite links. Talk live right inside your document and
              jump straight into diagrams without interrupting audio.
            </p>
          </div>

          {/* Diagram view sliding in while Voice bar stays untouched */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              opacity: switchToDiagram,
              transform: `translateX(${interpolate(switchToDiagram, [0, 1], [70, 0])}px)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 36,
              fontFamily: FONT_STACK
            }}
          >
            {[
              { title: "Client Browser", fill: "#ecfdf5", stroke: "#0f766e" },
              { title: "Hono Worker", fill: "#eff6ff", stroke: "#1d4ed8" },
              { title: "Durable Object", fill: "#fffbeb", stroke: "#b45309" }
            ].map((item, idx) => (
              <React.Fragment key={item.title}>
                <div
                  style={{
                    padding: "26px 32px",
                    borderRadius: 16,
                    background: item.fill,
                    border: `2px solid ${item.stroke}`,
                    fontSize: 20,
                    fontWeight: 800,
                    color: WF_THEME.ink,
                    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.08)"
                  }}
                >
                  {item.title}
                </div>
                {idx < 2 && <span style={{ fontSize: 30, color: WF_THEME.accent }}>→</span>}
              </React.Fragment>
            ))}
          </div>
        </div>
      </BrowserFrame>
    </div>
  );
};
