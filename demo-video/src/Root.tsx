import React from "react";
import { Composition } from "remotion";
import timings from "./generated-timings.json";
import { WriterFlowDemo, type WriterFlowDemoProps } from "./WriterFlowDemo";

const defaultProps: WriterFlowDemoProps = {
  hasVoiceover: true,
  hasDualVideos: true,
  hasAmbientBed: true
};

export const RemotionRoot: React.FC = () => {
  const durationInFrames = Math.max(300, timings.totalDurationInFrames);
  const fps = timings.fps || 60;

  return (
    <Composition
      id="WriterFlowDemo16x9"
      component={WriterFlowDemo}
      durationInFrames={durationInFrames}
      fps={fps}
      width={1920}
      height={1080}
      defaultProps={defaultProps}
    />
  );
};
