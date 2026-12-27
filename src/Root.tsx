import React from "react";
import { Composition } from "remotion";
import { IntroVideo } from "./IntroVideo";
import videoData from "./data/video-data.json";
import { loadFont as loadOutfit } from "@remotion/google-fonts/Outfit";
import { loadFont as loadLora } from "@remotion/google-fonts/Lora";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { HDEOrchestrator } from "./engine/timeline/generator";
import v2Fixture from "./v2/fixtures/minimal-plan.json";
import { VideoStudioComposition } from "./v2/composition/VideoStudioComposition";
import { compileTimeline } from "./v2/core/timeline";
import { validateVideoPlan } from "./v2/core/plan";
import type { AssetCatalogEntry } from "./v2/core/plan";
import { validatePlanRegistryCompatibility } from "./v2/registry/scenes";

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
          const TRANSITION_DURATION = 22;
          let totalFrames = 0;
          
          if (props.hdeVersion === "1.0" && props.video) {
            const hdeScenes = HDEOrchestrator.generateTimeline(props, 30);
            hdeScenes.forEach((scene: any, index: number) => {
              const from = index === 0 ? 0 : totalFrames - TRANSITION_DURATION;
              totalFrames = from + (scene.durationFrames || 0);
            });
          } else {
            const scenes = props.scenes || [];
            scenes.forEach((scene: any, index: number) => {
              const from = index === 0 ? 0 : totalFrames - TRANSITION_DURATION;
              totalFrames = from + (scene.durationInFrames || 0);
            });
          }

          return {
            durationInFrames: totalFrames || 1800, // Fallback về 1800 frames nếu rỗng
          };
        }}
        defaultProps={videoData as any}
      />
      <Composition
        id="VideoStudioV2"
        component={VideoStudioComposition}
        fps={v2Fixture.canvas.fps}
        width={v2Fixture.canvas.width}
        height={v2Fixture.canvas.height}
        defaultProps={{ plan: v2Fixture as any }}
        calculateMetadata={({ props }) => {
          const parsed = validateVideoPlan((props as { plan: unknown }).plan);
          if (!parsed.success) throw new Error(`Invalid Video Plan V2: ${parsed.errors.map((issue) => issue.path + " " + issue.message).join("; ")}`);
          const registryIssues = validatePlanRegistryCompatibility(parsed.data);
          const blockers = registryIssues.filter((issue) => issue.severity === "error");
          if (blockers.length) throw new Error(`Unsupported Video Plan V2 entries: ${blockers.map((issue) => issue.path + " " + issue.message).join("; ")}`);
          const assets = Array.isArray((props as { assets?: unknown }).assets) ? (props as { assets: AssetCatalogEntry[] }).assets : [];
          const available = new Set(assets.filter((asset) => asset.status === "ready").map((asset) => asset.id));
          const required = parsed.data.scenes.flatMap((scene) => scene.assets.map((asset) => asset.assetId));
          if (parsed.data.audio.voice) required.push(parsed.data.audio.voice.assetId);
          if (parsed.data.audio.music) required.push(parsed.data.audio.music.assetId);
          const missing = [...new Set(required.filter((id) => !available.has(id)))];
          if (missing.length) throw new Error(`Missing or invalid media assets: ${missing.join(", ")}`);
          return { durationInFrames: compileTimeline(parsed.data).durationInFrames };
        }}
      />
    </>
  );
};
