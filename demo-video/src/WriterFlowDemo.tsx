import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Caption } from "@remotion/captions";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import capturesMeta from "./captures-meta.json";
import timings from "./generated-timings.json";
import { KineticCaptions } from "./components/KineticText";
import { SceneHook } from "./scenes/SceneHook";
import { SceneCollabSplit } from "./scenes/SceneCollabSplit";
import { SceneVoiceFirst } from "./scenes/SceneVoiceFirst";
import { SceneDiagramsSplit } from "./scenes/SceneDiagramsSplit";
import { SceneOutro } from "./scenes/SceneOutro";
import { WF_THEME } from "./theme";

export type WriterFlowDemoProps = {
  hasVoiceover: boolean;
  hasDualVideos: boolean;
  hasAmbientBed: boolean;
};

type SceneTiming = {
  id: string;
  audioFile: string;
  audioLeadFrames: number;
  durationInFrames: number;
};

function getScene(id: string): SceneTiming {
  return (
    timings.scenes.find((s) => s.id === id) ?? {
      id,
      audioFile: `audio/${id}.mp3`,
      audioLeadFrames: 6,
      durationInFrames: 360
    }
  );
}

export const WriterFlowDemo: React.FC<WriterFlowDemoProps> = ({
  hasVoiceover,
  hasDualVideos,
  hasAmbientBed
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const tFrames = timings.transitionFrames || 16;

  const hook = getScene("hook");
  const collab = getScene("collab");
  const voice = getScene("voice");
  const diagrams = getScene("diagrams");
  const outro = getScene("outro");

  const gridDriftX = (frame * 0.35) % 44;
  const gridDriftY = (frame * 0.2) % 44;

  const renderSceneAudio = (scene: SceneTiming) =>
    hasVoiceover ? (
      <Sequence from={scene.audioLeadFrames}>
        <Audio src={staticFile(scene.audioFile)} volume={1.0} />
      </Sequence>
    ) : null;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: WF_THEME.stageBg,
        backgroundImage: `radial-gradient(circle at 20% 20%, ${WF_THEME.stageGlowA} 0%, transparent 55%), radial-gradient(circle at 82% 78%, ${WF_THEME.stageGlowB} 0%, transparent 50%)`
      }}
    >
      {/* Subtle 60fps drifting studio coordinate dot grid */}
      <AbsoluteFill
        style={{
          backgroundImage: "radial-gradient(rgba(148, 163, 184, 0.14) 1.4px, transparent 1.4px)",
          backgroundSize: "44px 44px",
          backgroundPosition: `${gridDriftX}px ${gridDriftY}px`,
          pointerEvents: "none"
        }}
      />

      {hasAmbientBed && (
        <Audio
          src={staticFile("audio/ambient-bed.mp3")}
          volume={(f) =>
            interpolate(f, [0, 30, Math.max(40, durationInFrames - 60), durationInFrames], [0, 0.18, 0.18, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp"
            })
          }
        />
      )}

      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={hook.durationInFrames}>
          {renderSceneAudio(hook)}
          <SceneHook />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: tFrames })}
        />

        <TransitionSeries.Sequence durationInFrames={collab.durationInFrames}>
          {renderSceneAudio(collab)}
          <SceneCollabSplit
            hasDualVideos={hasDualVideos}
            collabStartSec={capturesMeta.collabStartSec}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: tFrames })}
        />

        <TransitionSeries.Sequence durationInFrames={voice.durationInFrames}>
          {renderSceneAudio(voice)}
          <SceneVoiceFirst />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: tFrames })}
        />

        <TransitionSeries.Sequence durationInFrames={diagrams.durationInFrames}>
          {renderSceneAudio(diagrams)}
          <SceneDiagramsSplit
            hasDualVideos={hasDualVideos}
            diagramStartSec={capturesMeta.diagramStartSec}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: tFrames })}
        />

        <TransitionSeries.Sequence durationInFrames={outro.durationInFrames}>
          {renderSceneAudio(outro)}
          <SceneOutro />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <KineticCaptions captions={timings.captions as Caption[]} />
    </AbsoluteFill>
  );
};
