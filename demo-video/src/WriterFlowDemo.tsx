import React from "react";
import { AbsoluteFill, Audio, staticFile, useVideoConfig } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import timings from "./generated-timings.json";
import { KineticCaptions, type CaptionWord } from "./components/KineticText";
import { SceneTabChaos } from "./scenes/SceneTabChaos";
import { SceneMeetWriterFlow } from "./scenes/SceneMeetWriterFlow";
import { SceneVoiceFirst } from "./scenes/SceneVoiceFirst";
import { SceneSmartPen } from "./scenes/SceneSmartPen";
import { SceneGuestShare } from "./scenes/SceneGuestShare";
import { SceneOutro } from "./scenes/SceneOutro";

export type WriterFlowDemoProps = {
  hasVoiceover: boolean;
  hasLiveCapture: boolean;
};

function sceneDuration(id: string, fallback: number): number {
  const found = timings.scenes.find((s) => s.id === id);
  return found ? found.durationInFrames : fallback;
}

export const WriterFlowDemo: React.FC<WriterFlowDemoProps> = ({
  hasVoiceover,
  hasLiveCapture
}) => {
  const { width, height } = useVideoConfig();
  const isVertical = height > width;
  const tFrames = timings.transitionFrames || 18;

  return (
    <AbsoluteFill style={{ backgroundColor: "#f4f6f9" }}>
      {hasVoiceover && <Audio src={staticFile("voiceover.mp3")} />}

      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={sceneDuration("tab-chaos", 468)}>
          <SceneTabChaos isVertical={isVertical} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: tFrames })}
        />

        <TransitionSeries.Sequence durationInFrames={sceneDuration("meet-writerflow", 498)}>
          <SceneMeetWriterFlow isVertical={isVertical} hasLiveCapture={hasLiveCapture} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: tFrames })}
        />

        <TransitionSeries.Sequence durationInFrames={sceneDuration("voice-first", 618)}>
          <SceneVoiceFirst isVertical={isVertical} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: tFrames })}
        />

        <TransitionSeries.Sequence durationInFrames={sceneDuration("smart-pen", 678)}>
          <SceneSmartPen isVertical={isVertical} hasLiveCapture={hasLiveCapture} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: tFrames })}
        />

        <TransitionSeries.Sequence durationInFrames={sceneDuration("guest-share", 498)}>
          <SceneGuestShare isVertical={isVertical} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: tFrames })}
        />

        <TransitionSeries.Sequence durationInFrames={sceneDuration("outro", 330)}>
          <SceneOutro isVertical={isVertical} />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <KineticCaptions words={timings.captions as CaptionWord[]} isVertical={isVertical} />
    </AbsoluteFill>
  );
};

