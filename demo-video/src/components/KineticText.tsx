import React, { useMemo } from "react";
import { createTikTokStyleCaptions, type Caption, type TikTokPage } from "@remotion/captions";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig
} from "remotion";
import { FONT_STACK, WF_THEME } from "../theme";

export const KineticHeadline: React.FC<{
  text: string;
  highlight?: string;
  delayFrames?: number;
  fontSize?: number;
  color?: string;
}> = ({ text, highlight, delayFrames = 0, fontSize = 54, color = "#f8fafc" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(" ");
  const highlights = new Set(
    (highlight ?? "")
      .toLowerCase()
      .split(" ")
      .filter(Boolean)
  );

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: `${Math.round(fontSize * 0.2)}px ${Math.round(fontSize * 0.26)}px`,
        fontFamily: FONT_STACK,
        fontSize,
        fontWeight: 800,
        lineHeight: 1.12,
        letterSpacing: "-0.03em",
        color
      }}
    >
      {words.map((word, index) => {
        const localFrame = frame - delayFrames - index * 2.5;
        const progress = spring({
          frame: localFrame,
          fps,
          config: { damping: 15, stiffness: 220, mass: 0.65 }
        });
        const y = interpolate(progress, [0, 1], [22, 0]);
        const cleanWord = word.replace(/[.,!?—]/g, "").toLowerCase();
        const isHighlighted = highlights.has(cleanWord);

        return (
          <span
            key={`${word}-${index}`}
            style={{
              display: "inline-block",
              opacity: progress,
              transform: `translateY(${y}px) scale(${interpolate(progress, [0, 1], [0.9, 1])})`,
              color: isHighlighted ? "#34d399" : color
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};

const CaptionPageView: React.FC<{ page: TikTokPage }> = ({ page }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pop = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 260, mass: 0.55 }
  });
  const currentTimeMs = (frame / fps) * 1000;
  const absoluteTimeMs = page.startMs + currentTimeMs;

  return (
    <div
      style={{
        position: "absolute",
        left: 64,
        right: 64,
        bottom: 34,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none"
      }}
    >
      <div
        style={{
          display: "inline-flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          padding: "11px 24px",
          borderRadius: 16,
          background: "rgba(9, 14, 22, 0.88)",
          border: "1px solid rgba(148, 163, 184, 0.24)",
          boxShadow: "0 18px 42px rgba(0, 0, 0, 0.45)",
          transform: `translateY(${interpolate(pop, [0, 1], [10, 0])}px) scale(${interpolate(
            pop,
            [0, 1],
            [0.96, 1]
          )})`,
          opacity: pop,
          maxWidth: 1180
        }}
      >
        <div
          style={{
            fontFamily: FONT_STACK,
            fontSize: 27,
            fontWeight: 600,
            lineHeight: 1.32,
            whiteSpace: "pre-wrap",
            textAlign: "center"
          }}
        >
          {page.tokens.map((token, idx) => {
            const isActive = token.fromMs <= absoluteTimeMs && token.toMs >= absoluteTimeMs;
            const isSpoken = absoluteTimeMs > token.toMs;

            return (
              <span
                key={`${token.fromMs}-${idx}`}
                style={{
                  color: isActive ? "#ffffff" : isSpoken ? "#e2e8f0" : "#94a3b8",
                  background: isActive ? WF_THEME.tealDeep : "transparent",
                  borderRadius: 7,
                  padding: isActive ? "2px 7px" : "2px 1px",
                  fontWeight: isActive ? 800 : 600
                }}
              >
                {token.text}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const KineticCaptions: React.FC<{ captions: Caption[] }> = ({ captions }) => {
  const { fps } = useVideoConfig();

  const { pages } = useMemo(() => {
    if (!captions.length) return { pages: [] as TikTokPage[] };
    return createTikTokStyleCaptions({
      captions,
      combineTokensWithinMilliseconds: 1050
    });
  }, [captions]);

  if (!pages.length) return null;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 50 }}>
      {pages.map((page, index) => {
        const nextPage = pages[index + 1] ?? null;
        const startFrame = Math.max(0, Math.floor((page.startMs / 1000) * fps));
        const pageEndMs = Math.max(
          page.startMs + 500,
          page.tokens[page.tokens.length - 1]?.toMs ?? page.startMs + 1000
        );
        const endFrame = Math.min(
          nextPage ? Math.floor((nextPage.startMs / 1000) * fps) : Math.ceil(((pageEndMs + 450) / 1000) * fps),
          Math.ceil(((pageEndMs + 450) / 1000) * fps)
        );
        const durationInFrames = endFrame - startFrame;
        if (durationInFrames <= 1) return null;

        return (
          <Sequence key={`${page.startMs}-${index}`} from={startFrame} durationInFrames={durationInFrames}>
            <CaptionPageView page={page} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
