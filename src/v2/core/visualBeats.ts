import type { VideoPlan } from "./plan.ts";
import { compileTimeline } from "./timeline.ts";

export type VisualBeat = {
  captionId: string;
  text: string;
  startMs: number;
  endMs: number;
};
export type SceneVisualBeats = { sceneId: string; beats: VisualBeat[] };

/** Map supplied caption cues to scene-local time without inventing word timings. */
export function planVisualBeats(plan: Pick<VideoPlan, "canvas" | "scenes" | "captions">): SceneVisualBeats[] {
  const timeline = compileTimeline(plan);
  if (!plan.captions.enabled) return plan.scenes.map((scene) => ({ sceneId: scene.id, beats: [] }));
  return plan.scenes.map((scene, index) => {
    const compiled = timeline.scenes[index];
    const sceneStartMs = Math.round(compiled.startFrame * 1000 / timeline.fps);
    const sceneEndMs = Math.round(compiled.endFrame * 1000 / timeline.fps);
    const beats = plan.captions.segments.flatMap((caption) => {
      const cueStartMs = caption.startMs + plan.captions.offsetMs;
      const cueEndMs = caption.endMs + plan.captions.offsetMs;
      const startMs = Math.max(sceneStartMs, cueStartMs);
      const endMs = Math.min(sceneEndMs, cueEndMs);
      if (endMs <= startMs) return [];
      return [{ captionId: caption.id, text: caption.text, startMs: startMs - sceneStartMs, endMs: endMs - sceneStartMs }];
    });
    return { sceneId: scene.id, beats };
  });
}
