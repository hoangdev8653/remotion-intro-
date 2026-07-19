import React from "react";
import { Composition } from "remotion";
import { IntroVideo } from "./IntroVideo";
import videoData from "./data/video-data.json";
import { loadFont as loadOutfit } from "@remotion/google-fonts/Outfit";
import { loadFont as loadLora } from "@remotion/google-fonts/Lora";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";

loadOutfit();
loadLora();
loadSpaceGrotesk();

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="IntroVideo"
        component={IntroVideo}
        fps={30}
        width={1080}
        height={1920} // định dạng dọc
        calculateMetadata={async ({ defaultProps }) => {
          const props = defaultProps as any;
          const scenes = props.scenes || [];
          
          const TRANSITION_DURATION = 15;
          let totalFrames = 0;
          scenes.forEach((scene: any, index: number) => {
            const from = index === 0 ? 0 : totalFrames - TRANSITION_DURATION;
            totalFrames = from + (scene.durationInFrames || 0);
          });

          return {
            durationInFrames: totalFrames || 1800, // Fallback về 1800 frames nếu rỗng
          };
        }}
        defaultProps={videoData as any}
      />
    </>
  );
};
