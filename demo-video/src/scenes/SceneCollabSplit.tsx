import React from "react";
import { OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { evolvePath } from "@remotion/paths";
import { BrowserFrame } from "../components/BrowserFrame";
import { KineticHeadline } from "../components/KineticText";
import { FONT_STACK, WF_THEME } from "../theme";

export const SceneCollabSplit: React.FC<{
  hasDualVideos: boolean;
  collabStartSec: number;
}> = ({ hasDualVideos, collabStartSec }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const trimStart = Math.max(0, Math.round(collabStartSec * fps));
  const beamProgress = (frame % 75) / 75;
  const beamPath = evolvePath(beamProgress, "M 0 20 C 30 20, 50 20, 80 20");

  const aTyped = "Realtime Sync Architecture — shared live.";
  const bTyped = "Diya joined via 1 link — zero signup!";
  const charsA = Math.min(aTyped.length, Math.max(0, Math.floor((frame - 25) * 0.42)));
  const charsB = Math.min(bTyped.length, Math.max(0, Math.floor((frame - 135) * 0.42)));
  const syncBadge = spring({ frame: frame - 18, fps, config: { damping: 16 } });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "36px 56px 115px",
        gap: 24
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: syncBadge }}>
        <span
          style={{
            padding: "6px 14px",
            borderRadius: 999,
            background: "rgba(16, 185, 129, 0.16)",
            border: "1px solid rgba(52, 211, 153, 0.4)",
            color: "#6ee7b7",
            fontFamily: FONT_STACK,
            fontSize: 15,
            fontWeight: 700
          }}
        >
          Live Two-Browser Collaboration · Zero Login Wall
        </span>
      </div>

      <KineticHeadline
        text="One share link. Two users editing live."
        highlight="Two users live."
        fontSize={48}
      />

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 18,
          width: "100%"
        }}
      >
        <BrowserFrame
          url="writerflow.pruthvi141.workers.dev/doc/spec"
          badge="Aarav · Owner"
          badgeColor={WF_THEME.tealDeep}
          width={830}
          height={545}
          delayFrames={4}
        >
          {hasDualVideos ? (
            <OffthreadVideo
              src={staticFile("captures/user-a.mp4")}
              trimBefore={trimStart}
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }}
            />
          ) : (
            <div style={{ padding: 36, fontFamily: FONT_STACK, color: WF_THEME.ink }}>
              <div style={{ fontSize: 28, fontWeight: 800 }}>Realtime Sync Spec</div>
              <div style={{ fontSize: 18, color: WF_THEME.muted, marginTop: 14 }}>
                {aTyped.slice(0, charsA)}
              </div>
              <div style={{ fontSize: 18, color: WF_THEME.tealDeep, marginTop: 12, fontWeight: 600 }}>
                {bTyped.slice(0, charsB)}
              </div>
            </div>
          )}
        </BrowserFrame>

        {/* Animated CRDT sync pulse bridge */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          <svg width="80" height="40" viewBox="0 0 80 40">
            <line x1="0" y1="20" x2="80" y2="20" stroke="rgba(148,163,184,0.3)" strokeWidth="3" />
            <path
              d="M 0 20 C 30 20, 50 20, 80 20"
              fill="none"
              stroke="#34d399"
              strokeWidth="4"
              strokeDasharray={beamPath.strokeDasharray}
              strokeDashoffset={beamPath.strokeDashoffset}
            />
          </svg>
          <span
            style={{
              padding: "4px 10px",
              borderRadius: 999,
              background: "rgba(16,185,129,0.2)",
              color: "#6ee7b7",
              fontFamily: FONT_STACK,
              fontSize: 12,
              fontWeight: 700,
              whiteSpace: "nowrap"
            }}
          >
            Yjs Live Sync
          </span>
        </div>

        <BrowserFrame
          url="writerflow.pruthvi141.workers.dev/s/team-8k2m"
          badge="Diya · Guest Link"
          badgeColor={WF_THEME.accentDeep}
          width={830}
          height={545}
          delayFrames={12}
        >
          {hasDualVideos ? (
            <OffthreadVideo
              src={staticFile("captures/user-b.mp4")}
              trimBefore={trimStart}
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }}
            />
          ) : (
            <div style={{ padding: 36, fontFamily: FONT_STACK, color: WF_THEME.ink }}>
              <div style={{ fontSize: 28, fontWeight: 800 }}>Realtime Sync Spec</div>
              <div style={{ fontSize: 18, color: WF_THEME.muted, marginTop: 14 }}>
                {aTyped.slice(0, charsA)}
              </div>
              <div style={{ fontSize: 18, color: WF_THEME.tealDeep, marginTop: 12, fontWeight: 600 }}>
                {bTyped.slice(0, charsB)}
              </div>
            </div>
          )}
          <div
            style={{
              position: "absolute",
              right: 16,
              bottom: 16,
              padding: "6px 14px",
              borderRadius: 999,
              background: "rgba(15, 23, 42, 0.88)",
              color: "#6ee7b7",
              fontFamily: FONT_STACK,
              fontSize: 13,
              fontWeight: 700,
              opacity: interpolate(frame, [20, 40], [0, 1], { extrapolateRight: "clamp" })
            }}
          >
            ● Joined with 0 Login
          </div>
        </BrowserFrame>
      </div>
    </div>
  );
};

