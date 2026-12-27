import type { VideoPlan } from "./plan.ts";
import { compileTimeline } from "./timeline.ts";

type Segment = VideoPlan["captions"]["segments"][number];
const timestamp = (ms: number) => {
  const value = Math.max(0, Math.round(ms));
  const hours = Math.floor(value / 3_600_000);
  const minutes = Math.floor(value / 60_000) % 60;
  const seconds = Math.floor(value / 1000) % 60;
  const milli = value % 1000;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")},${String(milli).padStart(3, "0")}`;
};

export function captionsToSrt(segments: Segment[], offsetMs = 0): string {
  return segments.map((segment, index) => `${index + 1}\n${timestamp(segment.startMs + offsetMs)} --> ${timestamp(segment.endMs + offsetMs)}\n${segment.text.trim()}`).join("\n\n") + "\n";
}

/** Draft timings only. Replace with voice-aligned captions after recording narration. */
export function draftCaptionsFromPlan(plan: VideoPlan): Segment[] {
  const compiled = compileTimeline(plan);
  const segments: Segment[] = [];
  let previousEndFrame = 0;
  compiled.scenes.forEach((timed, index) => {
    const scene = plan.scenes[index];
    const text = (scene.speakerText || (typeof scene.data.caption === "string" ? scene.data.caption : "") || scene.title || "").trim();
    const words = text.split(/\s+/).filter(Boolean);
    const start = Math.max(previousEndFrame, timed.startFrame);
    const availableFrames = timed.endFrame - start;
    if (!words.length || availableFrames < 2) return;
    const count = Math.min(Math.max(1, Math.ceil(words.length / 10)), Math.max(1, Math.floor(availableFrames / (compiled.fps * .6))));
    for (let part = 0; part < count; part++) {
      const from = Math.floor(part * words.length / count);
      const to = Math.floor((part + 1) * words.length / count);
      const firstFrame = start + Math.floor(part * availableFrames / count);
      const endFrame = start + Math.floor((part + 1) * availableFrames / count);
      if (endFrame <= firstFrame) continue;
      segments.push({ id: `draft-${String(segments.length + 1).padStart(4, "0")}`, startMs: Math.round(firstFrame * 1000 / compiled.fps),
        endMs: Math.round(endFrame * 1000 / compiled.fps), text: words.slice(from, to).join(" "), precision: "segment", source: "manual" });
    }
    previousEndFrame = timed.endFrame;
  });
  return segments;
}
