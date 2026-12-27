import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_STACK, WF_THEME } from "../theme";

export type CaptionWord = {
  sceneId: string;
  text: string;
  startFrame: number;
  endFrame: number;
};

export const KineticHeadline: React.FC<{
  text: string;
  highlight?: string;
  delayFrames?: number;
  fontSize?: number;
  color?: string;
  align?: "left" | "center";
}> = ({
  text,
  highlight,
  delayFrames = 0,
  fontSize = 52,
  color = WF_THEME.ink,
  align = "center"
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(" ");

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align === "center" ? "center" : "flex-start",
        gap: `${Math.round(fontSize * 0.24)}px ${Math.round(fontSize * 0.28)}px`,
        fontFamily: FONT_STACK,
        fontSize,
        fontWeight: 750,
        lineHeight: 1.15,
        letterSpacing: "-0.03em",
        color
      }}
    >
      {words.map((word, index) => {
        const localFrame = frame - delayFrames - index * 3;
        const progress = spring({
          frame: localFrame,
          fps,
          config: { damping: 16, stiffness: 210, mass: 0.7 }
        });
        const y = interpolate(progress, [0, 1], [24, 0]);
        const scale = interpolate(progress, [0, 1], [0.92, 1]);
        const isHighlighted =
          highlight !== undefined &&
          highlight.toLowerCase().split(" ").includes(word.replace(/[.,!?]/g, "").toLowerCase());

        return (
          <span
            key={`${word}-${index}`}
            style={{
              display: "inline-block",
              opacity: progress,
              transform: `translateY(${y}px) scale(${scale})`,
              color: isHighlighted ? WF_THEME.teal : color
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};

export const KineticCaptions: React.FC<{
  words: CaptionWord[];
  isVertical: boolean;
}> = ({ words, isVertical }) => {
  const frame = useCurrentFrame();
  if (!words.length) return null;

  // Group words into tidy 6-word chunks per page
  const pageSize = isVertical ? 5 : 7;
  const pages: CaptionWord[][] = [];
  for (let i = 0; i < words.length; i += pageSize) {
    pages.push(words.slice(i, i + pageSize));
  }

  const activePage = pages.find((page) => {
    const first = page[0]!;
    const last = page[page.length - 1]!;
    return frame >= first.startFrame - 6 && frame <= last.endFrame + 12;
  });

  if (!activePage) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 48,
        right: 48,
        bottom: isVertical ? 96 : 38,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 40
      }}
    >
      <div
        style={{
          display: "inline-flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "6px 10px",
          padding: isVertical ? "14px 22px" : "11px 22px",
          borderRadius: 16,
          background: "rgba(20, 27, 36, 0.88)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          boxShadow: "0 14px 36px rgba(15, 23, 42, 0.28)",
          maxWidth: isVertical ? 900 : 1080
        }}
      >
        {activePage.map((w, idx) => {
          const isCurrent = frame >= w.startFrame && frame <= w.endFrame + 4;
          const isSpoken = frame > w.endFrame + 4;
          return (
            <span
              key={`${w.startFrame}-${idx}`}
              style={{
                fontFamily: FONT_STACK,
                fontSize: isVertical ? 32 : 26,
                fontWeight: isCurrent ? 700 : 500,
                lineHeight: 1.25,
                padding: "2px 6px",
                borderRadius: 8,
                background: isCurrent ? "rgba(23, 100, 81, 0.92)" : "transparent",
                color: isCurrent ? "#ffffff" : isSpoken ? "#e2e8f0" : "#94a3b8",
                transform: isCurrent ? "scale(1.06)" : "scale(1)"
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

