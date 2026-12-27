import type { VideoPlan, VideoScene } from "./plan.ts";

export type MigrationReport = { sourceHash: string; sceneCount: number; warnings: string[]; plan: VideoPlan | null };
const text = (value: unknown): string => typeof value === "string" ? value : "";
const stableId = (kind: string, index: number) => `legacy-${kind}-${String(index + 1).padStart(3, "0")}`;

/** Read-only adapter for legacy scene arrays; it never mutates the provided object. */
export function migrateLegacyScenes(input: unknown, sourceHash = "unavailable"): MigrationReport {
  const warnings: string[] = [];
  if (!input || typeof input !== "object" || !Array.isArray((input as { scenes?: unknown }).scenes)) {
    return { sourceHash, sceneCount: 0, warnings: ["Legacy input has no scenes array"], plan: null };
  }
  const legacy = input as { scenes: Array<Record<string, unknown>>; style?: unknown; voiceoverUrl?: unknown; musicUrl?: unknown; musicVolume?: unknown; subtitles?: unknown };
  const sceneMap: Record<string, VideoScene["type"]> = {
    hook: "hook", intro: "hook", context: "text-story", timeline: "text-story", imageShowcase: "image-story",
    quote: "text-story", comparison: "comparison", features: "features", didYouKnow: "text-story", outro: "outro",
  };
  const scenes = legacy.scenes.map((scene, index): VideoScene => {
    const oldType = text(scene.type);
    const type = sceneMap[oldType] || "text-story";
    if (!sceneMap[oldType]) warnings.push(`Scene ${index + 1}: unsupported legacy type '${oldType}' preserved as text-story data`);
    const durationInFrames = Number(scene.durationInFrames);
    if (!Number.isInteger(durationInFrames) || durationInFrames < 1) warnings.push(`Scene ${index + 1}: invalid duration; adapter used 1 second`);
    const data = scene.data && typeof scene.data === "object" ? { ...(scene.data as Record<string, unknown>) } : {};
    const durationMs = Number.isInteger(durationInFrames) && durationInFrames > 0 ? Math.round((durationInFrames * 1000) / 30) : 1000;
    return {
      id: stableId(oldType || "scene", index), type, layoutId: `legacy.${oldType || "text"}`, durationMs,
      title: text(data.title), speakerText: text(data.desc), assets: [], motion: { id: "none" },
      transitionIn: { id: index === 0 ? "cut" : "crossfade", durationMs: index === 0 ? 0 : Math.min(500, Math.floor(durationMs * 0.25)) },
      lock: {}, data: { ...data, legacyType: oldType, legacyDurationInFrames: durationInFrames },
    };
  });
  if (scenes.length > 1) warnings.push("Legacy V1 uses 22-frame overlap (~733ms at 30fps); the V2 adapter applies validated 25%/500ms transitions and can change total duration.");
  const style = text(legacy.style);
  const themeId = ["modern", "classic", "cyberpunk"].includes(style) ? style : "classic";
  if (style && themeId !== style) warnings.push(`Legacy style '${style}' mapped to classic; original retained in plan metadata.`);
  if (legacy.voiceoverUrl || legacy.musicUrl) warnings.push("Legacy audio URLs were not converted into V2 asset IDs; import the referenced files in the asset manager before applying migration. The source plan remains untouched.");
  const captions: VideoPlan["captions"]["segments"] = [];
  if (Array.isArray(legacy.subtitles)) {
    for (const [segmentIndex, segment] of legacy.subtitles.entries()) {
      if (!segment || typeof segment !== "object") continue;
      const record = segment as Record<string, unknown>;
      if (Array.isArray(record.words) && record.words.length) {
        for (const [wordIndex, word] of record.words.entries()) {
          if (!word || typeof word !== "object") continue;
          const item = word as Record<string, unknown>;
          if (typeof item.start !== "number" || typeof item.end !== "number" || typeof item.text !== "string") continue;
          captions.push({ id: stableId(`caption-${segmentIndex}-word`, wordIndex), startMs: Math.round(item.start * 1000), endMs: Math.round(item.end * 1000), text: item.text, precision: "estimated-word", source: "manual" });
        }
      } else if (typeof record.start === "number" && typeof record.end === "number" && typeof record.text === "string") {
        captions.push({ id: stableId("caption", segmentIndex), startMs: Math.round(record.start * 1000), endMs: Math.round(record.end * 1000), text: record.text, precision: "segment", source: "manual" });
      }
    }
  }
  if (legacy.scenes.length > 100) return { sourceHash, sceneCount: legacy.scenes.length, warnings: [...warnings, "More than 100 scenes cannot be migrated"], plan: null };
  return {
    sourceHash, sceneCount: scenes.length, warnings,
    plan: {
      schemaVersion: 2, id: `migration-${sourceHash.slice(0, 12)}`, projectId: "legacy-v1", revision: 1,
      title: "Migrated V1 project", language: "vi", canvas: { width: 1080, height: 1920, fps: 30 }, themeId,
      styleProfileId: "documentary", diversity: { enabled: false, seed: sourceHash, intensity: "low" },
      planner: { kind: "manual", version: "legacy-adapter-1" }, scenes,
      audio: { voice: null, music: null }, captions: { enabled: captions.length > 0, styleId: "default", offsetMs: 0, segments: captions },
      durationPolicy: "manual", createdAt: new Date(0).toISOString(),
    },
  };
}
