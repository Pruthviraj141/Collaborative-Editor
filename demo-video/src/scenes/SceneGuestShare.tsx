import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Check, Link2, ShieldCheck } from "lucide-react";
import { KineticHeadline } from "../components/KineticText";
import { FONT_STACK, WF_THEME } from "../theme";

export const SceneGuestShare: React.FC<{ isVertical: boolean }> = ({ isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const toggleOn = spring({
    frame: frame - Math.round(0.9 * fps),
    fps,
    config: { damping: 16, stiffness: 180 }
  });
  const guestJoin = spring({
    frame: frame - Math.round(2.3 * fps),
    fps,
    config: { damping: 15, stiffness: 150 }
  });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: `linear-gradient(155deg, #f5f8fc 0%, ${WF_THEME.bgLight} 100%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: isVertical ? "60px 44px 180px" : "44px 72px 110px",
        gap: isVertical ? 34 : 36
      }}
    >
      <KineticHeadline
        text="Share one link. Zero login wall."
        highlight="Zero login"
        fontSize={isVertical ? 48 : 52}
      />

      <div
        style={{
          display: "flex",
          flexDirection: isVertical ? "column" : "row",
          alignItems: "center",
          justifyContent: "center",
          gap: isVertical ? 28 : 42,
          width: "100%",
          maxWidth: 1180
        }}
      >
        {/* Owner Share Modal */}
        <div
          style={{
            width: isVertical ? 760 : 500,
            padding: 32,
            borderRadius: 20,
            background: WF_THEME.surface,
            border: `1.5px solid ${WF_THEME.border}`,
            boxShadow: "0 20px 50px rgba(15, 23, 42, 0.1)",
            fontFamily: FONT_STACK
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 22, fontWeight: 750, color: WF_THEME.ink }}>
              Share Document
            </span>
            <ShieldCheck size={22} color={WF_THEME.teal} />
          </div>

          <div
            style={{
              marginTop: 22,
              padding: "16px 18px",
              borderRadius: 14,
              background: "#f8fafc",
              border: `1px solid ${WF_THEME.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between"
            }}
          >
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, color: WF_THEME.ink }}>
                Anyone with the link
              </div>
              <div style={{ fontSize: 14, color: WF_THEME.muted, marginTop: 2 }}>
                Can edit · revocable anytime
              </div>
            </div>
            <div
              style={{
                width: 56,
                height: 32,
                borderRadius: 999,
                background: toggleOn > 0.5 ? WF_THEME.teal : "#cbd5e1",
                padding: 4,
                display: "flex",
                alignItems: "center"
              }}
            >
              <div
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  background: "#fff",
                  transform: `translateX(${interpolate(toggleOn, [0, 1], [0, 24])}px)`
                }}
              />
            </div>
          </div>

          <div
            style={{
              marginTop: 18,
              padding: "12px 16px",
              borderRadius: 12,
              background: WF_THEME.tealSoft,
              color: WF_THEME.teal,
              fontWeight: 700,
              fontSize: 15,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between"
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Link2 size={16} /> /s/team-arch-8k2m
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Check size={16} /> Copied
            </span>
          </div>
        </div>

        {/* Guest Browser Instantly Connected */}
        <div
          style={{
            width: isVertical ? 760 : 520,
            padding: 32,
            borderRadius: 20,
            background: WF_THEME.surface,
            border: `2px solid ${WF_THEME.accent}`,
            boxShadow: "0 24px 60px rgba(70, 109, 153, 0.16)",
            fontFamily: FONT_STACK,
            opacity: guestJoin,
            transform: `translateY(${interpolate(guestJoin, [0, 1], [30, 0])}px) scale(${interpolate(
              guestJoin,
              [0, 1],
              [0.94, 1]
            )})`
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span
              style={{
                padding: "4px 12px",
                borderRadius: 999,
                background: WF_THEME.accentSoft,
                color: WF_THEME.accent,
                fontSize: 13,
                fontWeight: 700
              }}
            >
              Guest Session · Zero Login
            </span>
            <span style={{ fontSize: 13, fontWeight: 700, color: WF_THEME.teal }}>● Synced</span>
          </div>

          <div style={{ fontSize: 22, fontWeight: 750, color: WF_THEME.ink, marginTop: 18 }}>
            Opened directly in 1 click
          </div>
          <p style={{ fontSize: 16, color: WF_THEME.muted, marginTop: 8, lineHeight: 1.55 }}>
            No email, no password, no signup wall. Collaborators join editing, diagrams, and voice
            in seconds.
          </p>
        </div>
      </div>
    </div>
  );
};

