import React from "react";
import { OffthreadVideo, staticFile, useVideoConfig } from "remotion";
import { BrowserFrame } from "../components/BrowserFrame";
import { KineticHeadline } from "../components/KineticText";
import { WF_THEME } from "../theme";

export const SceneDiagramsSplit: React.FC<{
  hasDualVideos: boolean;
  diagramStartSec: number;
}> = ({ hasDualVideos, diagramStartSec }) => {
  const { fps } = useVideoConfig();
  const trimStart = Math.max(0, Math.round(diagramStartSec * fps));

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
      <KineticHeadline
        text="Smart Pen + Independent Canvas Themes."
        highlight="Smart Pen Independent"
        fontSize={48}
      />

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 28,
          width: "100%"
        }}
      >
        <BrowserFrame
          url="Aarav · Smart Pen & Dark Canvas"
          badge="Smart Pen Live"
          badgeColor={WF_THEME.tealDeep}
          dark
          width={850}
          height={545}
          delayFrames={2}
        >
          {hasDualVideos ? (
            <OffthreadVideo
              src={staticFile("captures/user-a.mp4")}
              trimBefore={trimStart}
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                background: WF_THEME.darkCanvas,
                display: "grid",
                placeItems: "center",
                color: "#e2e8f0"
              }}
            >
              Smart Pen Sketch → Editable Components
            </div>
          )}
        </BrowserFrame>

        <BrowserFrame
          url="Diya · Synced Light Canvas"
          badge="Live Sync"
          badgeColor={WF_THEME.accentDeep}
          width={850}
          height={545}
          delayFrames={10}
        >
          {hasDualVideos ? (
            <OffthreadVideo
              src={staticFile("captures/user-b.mp4")}
              trimBefore={trimStart}
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                background: "#f8fafc",
                display: "grid",
                placeItems: "center",
                color: WF_THEME.ink
              }}
            >
              Collaborator Canvas Updates Instantly
            </div>
          )}
        </BrowserFrame>
      </div>
    </div>
  );
};

