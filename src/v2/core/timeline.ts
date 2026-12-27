import type { TransitionId, VideoPlan } from "./plan.ts";

export const TIMELINE_COMPILER_VERSION = "2.0.0";
export type CompiledScene = {
  sceneId: string;
  startFrame: number;
  endFrame: number;
  durationFrames: number;
  transitionInFrames: number;
  transitionOutFrames: number;
};
export type CompiledTimeline = { fps: number; durationInFrames: number; scenes: CompiledScene[] };

export class TimelineCompileError extends Error {
  constructor(message: string) { super(message); this.name = "TimelineCompileError"; }
}

export function compileTimeline(plan: Pick<VideoPlan, "canvas" | "scenes">): CompiledTimeline {
  const fps = plan.canvas.fps;
  const scenes: CompiledScene[] = [];
  let previousEndMs = 0;
  let previousEndFrame = 0;
  let maxEndFrame = 0;
  for (let index = 0; index < plan.scenes.length; index++) {
    const scene = plan.scenes[index];
    if (!Number.isInteger(scene.durationMs) || scene.durationMs <= 0) throw new TimelineCompileError(`Scene ${scene.id} has invalid duration`);
    let overlapMs = 0;
    const transitionId: TransitionId = scene.transitionIn.id;
    if (index > 0 && transitionId !== "cut") {
      overlapMs = scene.transitionIn.durationMs;
      const limitMs = Math.min(900, scene.durationMs * 0.25, plan.scenes[index - 1].durationMs * 0.25);
      if (!Number.isInteger(overlapMs) || overlapMs < 0 || overlapMs > limitMs) throw new TimelineCompileError(`Transition into ${scene.id} exceeds the 900ms/25% limit`);
    } else if (scene.transitionIn.durationMs !== 0 && (index === 0 || transitionId === "cut")) {
      throw new TimelineCompileError(`Cut/first scene ${scene.id} must have zero transition duration`);
    }
    const startMs = index === 0 ? 0 : previousEndMs - overlapMs;
    const endMs = startMs + scene.durationMs;
    const startFrame = Math.round((startMs * fps) / 1000);
    const endFrame = Math.round((endMs * fps) / 1000);
    if (startFrame < 0 || endFrame <= startFrame) throw new TimelineCompileError(`Scene ${scene.id} collapses below one frame`);
    const transitionInFrames = index === 0 ? 0 : Math.max(0, previousEndFrame - startFrame);
    if (index > 0 && transitionId !== "cut" && transitionInFrames === 0) {
      // Sub-frame transitions deterministically become cuts after global rounding.
    }
    scenes.push({ sceneId: scene.id, startFrame, endFrame, durationFrames: endFrame - startFrame, transitionInFrames, transitionOutFrames: 0 });
    if (index > 0) scenes[index - 1].transitionOutFrames = transitionInFrames;
    previousEndMs = endMs;
    previousEndFrame = endFrame;
    maxEndFrame = Math.max(maxEndFrame, endFrame);
  }
  for (let frame = 0; frame < maxEndFrame; frame++) {
    if (scenes.filter((scene) => scene.startFrame <= frame && frame < scene.endFrame).length > 2) throw new TimelineCompileError(`More than two scenes are active at frame ${frame}`);
  }
  if (maxEndFrame < 1) throw new TimelineCompileError("Timeline must contain at least one frame");
  return { fps, durationInFrames: maxEndFrame, scenes };
}

export function getPlanDurationInFrames(plan: Pick<VideoPlan, "canvas" | "scenes">): number {
  return compileTimeline(plan).durationInFrames;
}
