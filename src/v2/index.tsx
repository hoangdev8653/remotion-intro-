import React from "react";
import { Composition, registerRoot } from "remotion";
import { VideoStudioComposition } from "./composition/VideoStudioComposition";
import fixture from "./fixtures/minimal-plan.json";
import { validateVideoPlan, type AssetCatalogEntry } from "./core/plan";
import { compileTimeline } from "./core/timeline";
import { validatePlanRegistryCompatibility } from "./registry/scenes";

// Dedicated local-only render entry: importing V1 Root also starts remote font loads.
const StudioRoot: React.FC = () => <Composition
  id="VideoStudioV2"
  component={VideoStudioComposition}
  defaultProps={{ plan: fixture as any }}
  fps={30} width={1080} height={1920}
  calculateMetadata={({ props }) => {
    const parsed = validateVideoPlan(props.plan);
    if (!parsed.success) throw new Error(parsed.errors.map((issue) => `${issue.path}: ${issue.message}`).join("; "));
    const errors = validatePlanRegistryCompatibility(parsed.data).filter((issue) => issue.severity === "error");
    if (errors.length) throw new Error(errors.map((issue) => issue.message).join("; "));
    const assets = (props as { assets?: AssetCatalogEntry[] }).assets || [];
    const available = new Set(assets.filter((asset) => asset.status === "ready").map((asset) => asset.id));
    const required = parsed.data.scenes.flatMap((scene) => scene.assets.map((asset) => asset.assetId));
    for (const track of [parsed.data.audio.voice, parsed.data.audio.music]) if (track) required.push(track.assetId);
    const missing = [...new Set(required.filter((id) => !available.has(id)))];
    if (missing.length) throw new Error(`Missing or invalid media assets: ${missing.join(", ")}`);
    return { ...parsed.data.canvas, durationInFrames: compileTimeline(parsed.data).durationInFrames };
  }}
/>;
registerRoot(StudioRoot);
