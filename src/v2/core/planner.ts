import type { AssetCatalogEntry, MotionId, SceneType, TransitionId, VideoPlan, VideoScene } from "./plan.ts";
import { sceneRegistry } from "../registry/scenes.ts";

export type RulePlannerInput = {
  projectId: string;
  projectName: string;
  script: string;
  assets: AssetCatalogEntry[];
  profileId?: "knowledge" | "documentary" | "news" | "product" | "typography";
  themeId?: string;
  targetDurationMs?: number;
  durationPolicy?: "manual" | "match-voice";
  voiceAssetId?: string | null;
  captionSegments?: VideoPlan["captions"]["segments"];
  seed?: string;
  revision?: number;
  recentFingerprints?: string[];
  existingScenes?: VideoScene[];
  preserveLocked?: boolean;
};
export type RulePlannerResult = { plan: VideoPlan; fingerprint: string; warnings: string[] };

export function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return hash >>> 0;
}

function sentenceParts(script: string): string[] {
  return (script.match(/[^.!?。！？\n]+[.!?。！？]?/g) || []).map((part) => part.trim()).filter(Boolean);
}

function splitLongPart(part: string): [string, string] {
  // Prefer splitting on Vietnamese-friendly clause punctuation near the midpoint.
  const trimmed = part.trim();
  const midpointChar = Math.floor(trimmed.length / 2);
  const clauseRegex = /[,;:]\s+/g;
  let bestSplit = -1;
  let bestDist = Infinity;
  let match: RegExpExecArray | null;
  while ((match = clauseRegex.exec(trimmed)) !== null) {
    const pos = match.index + match[0].length;
    const dist = Math.abs(pos - midpointChar);
    if (pos > 8 && trimmed.length - pos > 8 && dist < bestDist) {
      bestDist = dist;
      bestSplit = pos;
    }
  }
  if (bestSplit > 0) {
    return [trimmed.slice(0, bestSplit).trim(), trimmed.slice(bestSplit).trim()];
  }
  const words = trimmed.split(/\s+/);
  if (words.length < 2) return [trimmed, ""];
  const midpoint = Math.ceil(words.length / 2);
  return [words.slice(0, midpoint).join(" "), words.slice(midpoint).join(" ")];
}

function makeBeats(script: string, targetCount: number): string[] {
  let parts = sentenceParts(script);
  if (!parts.length) parts = [script.trim()];
  while (parts.length < targetCount) {
    let largest = 0;
    for (let index = 1; index < parts.length; index++) if (parts[index].length > parts[largest].length) largest = index;
    const [first, second] = splitLongPart(parts[largest]);
    if (!second) break;
    parts.splice(largest, 1, first, second);
  }
  if (parts.length > targetCount) {
    const grouped: string[] = [];
    for (let group = 0; group < targetCount; group++) {
      const from = Math.floor(group * parts.length / targetCount);
      const to = Math.floor((group + 1) * parts.length / targetCount);
      grouped.push(parts.slice(from, to).join(" "));
    }
    parts = grouped;
  }
  return parts;
}

function parseLayoutCounts(recent: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const fingerprint of recent) {
    const parts = fingerprint.split("|").slice(1);
    for (const token of parts) {
      if (!token.includes(":")) continue;
      counts.set(token, (counts.get(token) || 0) + 1);
    }
  }
  return counts;
}

function parseMotionCounts(recent: string[]): Map<MotionId, number> {
  const counts = new Map<MotionId, number>();
  for (const fingerprint of recent) for (const token of fingerprint.split("|").slice(1)) {
    if (!token.startsWith("motion:")) continue;
    const motion = token.slice("motion:".length) as MotionId;
    counts.set(motion, (counts.get(motion) || 0) + 1);
  }
  return counts;
}

function chooseLayout(type: SceneType, seed: string, index: number, layoutCounts: Map<string, number>, previous: string): string {
  const definition = sceneRegistry.find((item) => item.id === type);
  if (!definition) throw new Error(`Scene type ${type} is not registered`);
  const ranked = definition.layouts.map((layout) => {
    const historyCount = layoutCounts.get(`${type}:${layout}`) || 0;
    const previousPenalty = layout === previous ? 0.2 : 1;
    const recencyPenalty = 1 / (1 + historyCount * 2);
    return { layout, score: stableHash(`${seed}:${index}:${layout}`) * previousPenalty * recencyPenalty };
  }).sort((a, b) => b.score - a.score);
  return (ranked.find((choice) => choice.layout !== previous) || ranked[0]).layout;
}

function chooseMotion(type: SceneType, seed: string, index: number, previous: MotionId, history: Map<MotionId, number>): MotionId {
  const definition = sceneRegistry.find((item) => item.id === type);
  if (!definition) return "fade";
  const candidates = definition.supportedMotions.filter((m) => m !== "none") as MotionId[];
  if (!candidates.length) return "none";
  const preferred = type === "hook" && candidates.includes("rise") ? "rise"
    : type === "image-story" && candidates.includes("ken-burns") ? "ken-burns"
      : candidates[stableHash(`${seed}:motion:${index}:${type}`) % candidates.length];
  const ranked = [...candidates].sort((a, b) => {
    const score = (motion: MotionId) => (motion === preferred ? 2 : 1) * (motion === previous ? 0.2 : 1) / (1 + (history.get(motion) || 0) * 0.65);
    return score(b) - score(a);
  });
  return ranked.find((motion) => motion !== previous) || ranked[0];
}

function chooseTransition(sceneIndex: number, seed: string, prevDurationMs?: number, nextDurationMs?: number): { id: TransitionId; durationMs: number } {
  if (sceneIndex === 0) return { id: "cut", durationMs: 0 };
  const maxAllowed = prevDurationMs && nextDurationMs
    ? Math.min(600, Math.floor(prevDurationMs * 0.25), Math.floor(nextDurationMs * 0.25))
    : 600;
  const id: TransitionId = (["slide-left", "slide-right", "crossfade", "wipe", "zoom", "iris", "flip-3d"] as const)[stableHash(`${seed}:transition:${sceneIndex}`) % 7];
  return { id, durationMs: Math.max(0, maxAllowed) };
}

function allocateDurations(totalMs: number, scenes: Array<{ type: SceneType; weight: number }>): number[] {
  const definitions = scenes.map(({ type }) => sceneRegistry.find((item) => item.id === type)!);
  const durations = definitions.map((definition) => definition.minDurationMs);
  let remaining = Math.max(0, totalMs - durations.reduce((sum, value) => sum + value, 0));
  let active = scenes.map((_, index) => index).filter((index) => durations[index] < definitions[index].maxDurationMs);
  while (remaining > 0 && active.length) {
    const weightTotal = active.reduce((sum, index) => sum + Math.max(1, scenes[index].weight), 0);
    let distributed = 0;
    for (const index of active) {
      const desired = Math.max(1, Math.floor(remaining * Math.max(1, scenes[index].weight) / weightTotal));
      const available = definitions[index].maxDurationMs - durations[index];
      const addition = Math.min(remaining - distributed, desired, available);
      durations[index] += addition;
      distributed += addition;
      if (distributed >= remaining) break;
    }
    if (!distributed) break;
    remaining -= distributed;
    active = active.filter((index) => durations[index] < definitions[index].maxDurationMs);
  }
  if (remaining > 0) throw new Error("Requested duration exceeds the scene library capacity");
  return durations;
}

export function createRulePlan(input: RulePlannerInput): RulePlannerResult {
  const script = input.script.trim();
  if (!script) throw new Error("Enter a script or brief before generating a rule plan");
  if (script.length > 200_000) throw new Error("Script exceeds the 200000 character limit");

  const warnings: string[] = [];
  const audioAssets = input.assets.filter((asset) => asset.type === "audio" && asset.status === "ready");
  const voiceAsset = input.voiceAssetId
    ? audioAssets.find((asset) => asset.id === input.voiceAssetId)
    : undefined;
  const durationPolicy = input.durationPolicy === "match-voice" && voiceAsset?.durationMs ? "match-voice" : "manual";
  if (input.durationPolicy === "match-voice" && !voiceAsset?.durationMs) {
    warnings.push("Match-voice requested, but no ready voice asset with probed duration was provided. Falling back to manual target duration.");
  }

  const rawTargetDurationMs = durationPolicy === "match-voice" && voiceAsset?.durationMs
    ? Math.max(15_000, Math.min(180_000, Math.round(voiceAsset.durationMs)))
    : (input.targetDurationMs ?? 30_000);
  if (!Number.isInteger(rawTargetDurationMs) || rawTargetDurationMs < 15_000 || rawTargetDurationMs > 180_000) {
    throw new Error("Rule planner duration must be between 15000 and 180000ms");
  }
  const targetDurationMs = rawTargetDurationMs;

  const profileId = input.profileId || "knowledge";
  if (!["knowledge", "documentary", "news", "product", "typography"].includes(profileId)) {
    throw new Error(`Unsupported rule planner profile: ${profileId}`);
  }
  if (!input.projectId.trim() || !input.projectName.trim()) throw new Error("Project ID and name are required");

  const seed = input.seed || `${input.projectId}:${input.projectName}`;
  const recent = (input.recentFingerprints || []).slice(-12);
  const layoutCounts = parseLayoutCounts(recent);
  const motionCounts = parseMotionCounts(recent);
  const lockedByIndex = new Map<number, VideoScene>();
  if (input.preserveLocked && Array.isArray(input.existingScenes)) {
    input.existingScenes.forEach((scene, index) => {
      if (scene.lock?.all) lockedByIndex.set(index, structuredClone(scene));
    });
  }

  const minBeats = Math.max(3, lockedByIndex.size ? Math.max(...lockedByIndex.keys()) + 1 : 3);
  const beats = makeBeats(script, Math.min(15, Math.max(minBeats, Math.ceil(targetDurationMs / 8_000))));
  const images = input.assets.filter((asset) => asset.type === "image" && asset.status === "ready");
  const videos = input.assets.filter((asset) => asset.type === "video" && asset.status === "ready");
  const usedImageIds = new Set<string>();
  const hasComparison = /\b(?:versus|vs\.)\b|so với|trước.{0,40}sau/i.test(script) && beats.length >= 3;
  const bullets = script.split(/\r?\n/).map((line) => line.replace(/^\s*[-*•]\s*/, "").trim()).filter(Boolean);
  const scenes: VideoScene[] = [];
  const durationInputs: Array<{ type: SceneType; weight: number }> = [];
  const isLockedPosition: boolean[] = [];
  let previousLayout = "";
  let previousMotion: MotionId = "none";

  const pickNextImage = (salt: string) => {
    const unused = images.filter((asset) => !usedImageIds.has(asset.id));
    const pool = unused.length ? unused : images;
    const chosen = pool[stableHash(salt) % pool.length];
    usedImageIds.add(chosen.id);
    return chosen;
  };

  for (let index = 0; index < beats.length; index++) {
    const lockedScene = lockedByIndex.get(scenes.length);
    if (lockedScene) {
      lockedScene.assets.forEach((placement) => usedImageIds.add(placement.assetId));
      previousLayout = lockedScene.layoutId;
      previousMotion = lockedScene.motion.id;
      motionCounts.set(previousMotion, (motionCounts.get(previousMotion) || 0) + 1);
      scenes.push(lockedScene);
      durationInputs.push({ type: lockedScene.type, weight: Math.max(1, lockedScene.durationMs) });
      isLockedPosition.push(true);
      continue;
    }

    const beat = beats[index];
    let type: SceneType = index === 0 ? "hook" : "text-story";
    let data: Record<string, unknown> = index === 0 ? { headline: beat, kicker: "MỞ ĐẦU" } : { lines: [beat] };
    let placements: VideoScene["assets"] = [];
    if (index > 0 && hasComparison && index === 1) {
      type = "comparison";
      data = { items: [{ label: "Bối cảnh", text: beats[index] }, { label: "Điểm thay đổi", text: beats[index + 1] || beats[index] }] };
      if (index + 1 < beats.length) index++;
    } else if (index > 0 && profileId === "product" && videos.length && index === 1) {
      type = "video-clip";
      placements = [{ assetId: videos[0].id, role: "primary", fit: "contain", mute: true }];
      data = { caption: beat };
    } else if (index > 0 && profileId === "product" && bullets.length >= 2 && index === 1) {
      type = "features";
      data = { items: bullets.slice(0, 4).map((line) => ({ title: line })) };
    } else if (index > 0 && profileId !== "typography" && images.length && index % 2 === 1) {
      if (images.length >= 2 && index === 1 && profileId !== "news") {
        type = "gallery";
        const selected = images.slice(0, 4);
        selected.forEach((asset) => usedImageIds.add(asset.id));
        placements = selected.map((asset, placementIndex) => ({ assetId: asset.id, role: placementIndex === 0 ? "primary" : "secondary", fit: "cover" }));
        data = { caption: beat };
      } else {
        type = "image-story";
        const asset = pickNextImage(`${seed}:${index}`);
        placements = [{ assetId: asset.id, role: "primary", fit: "cover" }];
        data = { caption: beat };
      }
    } else if (index === beats.length - 1 && /\b(?:tóm lại|kết luận|cuối cùng|hãy theo dõi)\b/i.test(beat)) {
      type = "outro";
      data = { headline: beat };
    }

    const layoutId = chooseLayout(type, seed, index, layoutCounts, previousLayout);
    const motionId = chooseMotion(type, seed, index, previousMotion, motionCounts);
    previousLayout = layoutId;
    previousMotion = motionId;
    motionCounts.set(motionId, (motionCounts.get(motionId) || 0) + 1);
    const transitionIn = chooseTransition(scenes.length, seed);
    scenes.push({
      id: `${input.projectId}-scene-${String(scenes.length + 1).padStart(3, "0")}`,
      type,
      layoutId,
      durationMs: 1,
      title: type === "hook" ? beat : undefined,
      speakerText: type === "text-story" ? beat : undefined,
      assets: placements,
      motion: { id: motionId, intensity: "subtle" },
      transitionIn,
      lock: {},
      data,
    });
    // Spoken pacing follows words more closely than character count, especially for Vietnamese text.
    durationInputs.push({ type, weight: Math.max(1, beat.trim().split(/\s+/).filter(Boolean).length) });
    isLockedPosition.push(false);
  }

  // Ensure scene IDs remain unique even when locked scenes are preserved.
  const usedIds = new Set<string>();
  scenes.forEach((scene, index) => {
    if (usedIds.has(scene.id)) {
      let suffix = index + 1;
      while (usedIds.has(`${input.projectId}-scene-${String(suffix).padStart(3, "0")}`)) suffix++;
      scene.id = `${input.projectId}-scene-${String(suffix).padStart(3, "0")}`;
    }
    usedIds.add(scene.id);
  });

  // Allocate remaining duration budget only across unlocked scenes.
  const overlapBudget = scenes.slice(1).reduce((sum, scene) => sum + (scene.transitionIn.id === "cut" ? 0 : scene.transitionIn.durationMs), 0);
  const lockedDurationSum = scenes.reduce((sum, scene, index) => sum + (isLockedPosition[index] ? scene.durationMs : 0), 0);
  const unlockedIndices = isLockedPosition.map((locked, index) => (locked ? -1 : index)).filter((index) => index >= 0);

  if (unlockedIndices.length > 0) {
    const unlockedTarget = Math.max(
      unlockedIndices.reduce((sum, idx) => sum + sceneRegistry.find((item) => item.id === scenes[idx].type)!.minDurationMs, 0),
      targetDurationMs + overlapBudget - lockedDurationSum,
    );
    const unlockedDurations = allocateDurations(
      unlockedTarget,
      unlockedIndices.map((idx) => durationInputs[idx]),
    );
    unlockedIndices.forEach((sceneIndex, pos) => {
      scenes[sceneIndex].durationMs = unlockedDurations[pos];
    });
  }

  // Ensure transitions never exceed 25% of adjacent scene durations after allocation.
  for (let index = 1; index < scenes.length; index++) {
    if (isLockedPosition[index]) continue;
    if (scenes[index].transitionIn.id !== "cut") {
      const limitMs = Math.min(900, Math.floor(scenes[index].durationMs * 0.25), Math.floor(scenes[index - 1].durationMs * 0.25));
      scenes[index].transitionIn.durationMs = Math.min(scenes[index].transitionIn.durationMs, limitMs);
      if (scenes[index].transitionIn.durationMs === 0) scenes[index].transitionIn.id = "cut";
    }
  }

  if (lockedByIndex.size > 0) {
    warnings.push(`Preserved ${lockedByIndex.size} locked scene(s) during regeneration.`);
  }
  if (!images.length && !videos.length && profileId !== "typography") {
    warnings.push("No image or video assets are available. This plan uses typography layouts.");
  }
  if (beats.length < 3) {
    warnings.push("The supplied script is short, so the plan uses fewer than three scenes.");
  }
  if (scenes.some((scene) => (scene.speakerText || scene.title || "").length > 240)) {
    warnings.push("One or more scene text blocks are long and may need manual splitting or editing.");
  }
  if (durationPolicy === "match-voice") {
    scenes.forEach((scene, index) => {
      const spoken = (scene.speakerText || (typeof scene.data.caption === "string" ? scene.data.caption : "") || scene.title || "").trim();
      const wordCount = spoken.split(/\s+/).filter(Boolean).length;
      const rate = wordCount / (scene.durationMs / 1000);
      if (rate > 3.2) warnings.push(`Scene ${index + 1} has ${wordCount} words in ${(scene.durationMs / 1000).toFixed(1)}s; review voice pacing.`);
    });
  }

  const themeId = input.themeId || (profileId === "documentary" ? "classic" : profileId === "product" || profileId === "news" ? "modern" : "cyberpunk");
  const captions = input.captionSegments?.length
    ? { enabled: true, styleId: "default", offsetMs: 0, segments: input.captionSegments }
    : { enabled: false, styleId: "default", offsetMs: 0, segments: [] };

  const plan: VideoPlan = {
    schemaVersion: 2,
    id: `${input.projectId}-revision-${input.revision || 1}`,
    projectId: input.projectId,
    revision: input.revision || 1,
    title: input.projectName,
    language: "vi",
    canvas: { width: 1080, height: 1920, fps: 30 },
    themeId,
    styleProfileId: profileId,
    diversity: { enabled: true, seed, intensity: "medium" },
    planner: { kind: "rules", version: "rule-planner-2" },
    scenes,
    audio: {
      voice: voiceAsset ? { assetId: voiceAsset.id, startMs: 0, trimInMs: 0, gain: 1 } : null,
      music: null,
    },
    captions,
    durationPolicy,
    targetDurationMs,
    createdAt: new Date().toISOString(),
  };
  const fingerprint = `${themeId}|${scenes.map((scene) => `${scene.type}:${scene.layoutId}`).join("|")}|${scenes.map((scene) => `motion:${scene.motion.id}`).join("|")}`;
  return { plan, fingerprint, warnings };
}
