import { z } from "zod";

/** Stable, serializable V2 plan contracts. Persisted time is integer milliseconds. */
export type AssetType = "image" | "video" | "audio" | "subtitle";
export type AspectPreset = "9:16" | "1:1" | "16:9";
export type SceneType =
  | "hook"
  | "image-story"
  | "video-clip"
  | "comparison"
  | "features"
  | "gallery"
  | "outro"
  | "text-story";
export type TransitionId = "cut" | "crossfade" | "slide-left" | "slide-right" | "wipe" | "zoom" | "iris" | "flip-3d";
export type MotionId = "none" | "fade" | "rise" | "slide" | "stagger" | "ken-burns";
export type LayoutId = string;
export type VisualLayerMotionId = "none" | "fade" | "rise" | "slide";
type VisualLayerBase = {
  id: string;
  startMs: number;
  endMs: number;
  zIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  motion: { id: VisualLayerMotionId; durationMs: number };
};
export type VisualLayer =
  | (VisualLayerBase & { type: "image"; assetId: string; fit: "cover" | "contain" })
  | (VisualLayerBase & { type: "text"; text: string; color: string; fontSize: number; fontWeight: number; align: "left" | "center" | "right" })
  | (VisualLayerBase & { type: "shape"; shape: "rect" | "circle"; fill: string; stroke?: string; strokeWidth: number })
  | (VisualLayerBase & { type: "line"; color: string; strokeWidth: number })
  | (VisualLayerBase & { type: "overlay"; color: string });

export type AssetPlacement = {
  assetId: string;
  role: "primary" | "secondary" | "background" | "overlay";
  fit: "cover" | "contain";
  trimInMs?: number;
  trimOutMs?: number;
  mute?: boolean;
};
export type AssetCatalogEntry = { id: string; type: AssetType; status: "ready" | "invalid" | "missing"; url: string; originalFilename?: string; mimeType: string; durationMs?: number; width?: number; height?: number; hasAudio?: boolean };

export type SceneBase = {
  id: string;
  type: SceneType;
  layoutId: LayoutId;
  durationMs: number;
  title?: string;
  speakerText?: string;
  assets: AssetPlacement[];
  motion: { id: MotionId; intensity?: "subtle" | "normal" | "strong" };
  transitionIn: { id: TransitionId; durationMs: number };
  lock: { all?: boolean; fields?: string[] };
};

export type VideoScene = SceneBase & {
  data: Record<string, unknown>;
  layers?: VisualLayer[];
};

export type VideoPlan = {
  schemaVersion: 2 | 3;
  id: string;
  projectId: string;
  revision: number;
  title: string;
  language: string;
  canvas: { width: number; height: number; fps: 24 | 25 | 30 | 60 };
  themeId: string;
  styleProfileId: string;
  creativeDirection?: { summary: string; visualRationale: string; musicSuggestion: string };
  diversity: { enabled: boolean; seed: string; intensity: "low" | "medium" | "high" };
  planner: { kind: "manual" | "rules" | "ollama" | "api"; model?: string; version: string };
  scenes: VideoScene[];
  audio: {
    voice: null | { assetId: string; startMs: number; trimInMs: number; trimOutMs?: number; gain: number };
    music: null | { assetId: string; startMs: number; trimInMs: number; trimOutMs?: number; gain: number; loop: boolean; fadeInMs: number; fadeOutMs: number; ducking: boolean };
  };
  captions: { enabled: boolean; styleId: string; offsetMs: number; segments: Array<{ id: string; startMs: number; endMs: number; text: string; precision: "word" | "estimated-word" | "segment"; source: "user" | "srt" | "vtt" | "whisper" | "manual" }> };
  durationPolicy: "match-voice" | "manual";
  targetDurationMs?: number;
  createdAt: string;
};

export type Issue = { path: string; message: string; severity: "error" | "warning" };
export type ValidationResult = { success: true; data: VideoPlan; warnings: Issue[] } | { success: false; errors: Issue[] };

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const finiteMs = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && Number.isInteger(value) && value >= 0;
const nonEmpty = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const transitions: TransitionId[] = ["cut", "crossfade", "slide-left", "slide-right", "wipe", "zoom", "iris", "flip-3d"];
const motions: MotionId[] = ["none", "fade", "rise", "slide", "stagger", "ken-burns"];
const sceneTypes: SceneType[] = ["hook", "image-story", "video-clip", "comparison", "features", "gallery", "outro", "text-story"];

const msSchema = z.number().finite().int().nonnegative();
const textSchema = z.string().trim().min(1);
const layerBaseSchema = z.object({
  id: textSchema.max(100),
  startMs: msSchema,
  endMs: msSchema,
  zIndex: z.number().int().min(-10).max(50),
  x: z.number().finite().min(0).max(1),
  y: z.number().finite().min(0).max(1),
  width: z.number().finite().min(0.001).max(1),
  height: z.number().finite().min(0.001).max(1),
  motion: z.object({ id: z.enum(["none", "fade", "rise", "slide"]), durationMs: msSchema.max(5000) }),
});
export const visualLayerSchema = z.discriminatedUnion("type", [
  layerBaseSchema.extend({ type: z.literal("image"), assetId: textSchema.max(160), fit: z.enum(["cover", "contain"]) }),
  layerBaseSchema.extend({ type: z.literal("text"), text: z.string().max(500), color: z.string().regex(/^#[\da-fA-F]{6}$/), fontSize: z.number().finite().min(8).max(240), fontWeight: z.number().int().min(100).max(900), align: z.enum(["left", "center", "right"]) }),
  layerBaseSchema.extend({ type: z.literal("shape"), shape: z.enum(["rect", "circle"]), fill: z.string().regex(/^#[\da-fA-F]{6}$/), stroke: z.string().regex(/^#[\da-fA-F]{6}$/).optional(), strokeWidth: z.number().finite().min(0).max(40) }),
  layerBaseSchema.extend({ type: z.literal("line"), color: z.string().regex(/^#[\da-fA-F]{6}$/), strokeWidth: z.number().finite().min(1).max(40) }),
  layerBaseSchema.extend({ type: z.literal("overlay"), color: z.string().regex(/^#[\da-fA-F]{6}(?:[\da-fA-F]{2})?$/) }),
]);
const placementSchema = z.object({
  assetId: textSchema,
  role: z.enum(["primary", "secondary", "background", "overlay"]),
  fit: z.enum(["cover", "contain"]),
  trimInMs: msSchema.optional(),
  trimOutMs: msSchema.optional(),
  mute: z.boolean().optional(),
}).superRefine((asset, context) => {
  if (asset.trimOutMs !== undefined && asset.trimInMs !== undefined && asset.trimOutMs <= asset.trimInMs) {
    context.addIssue({ code: "custom", path: ["trimOutMs"], message: "trimOutMs must be after trimInMs" });
  }
});
const sceneBaseSchema = z.object({
  id: textSchema,
  layoutId: textSchema,
  durationMs: msSchema.min(1).max(120_000),
  title: z.string().max(500).optional(),
  speakerText: z.string().max(10_000).optional(),
  assets: z.array(placementSchema).max(8),
  motion: z.object({ id: z.enum(["none", "fade", "rise", "slide", "stagger", "ken-burns"]), intensity: z.enum(["subtle", "normal", "strong"]).optional() }),
  transitionIn: z.object({ id: z.enum(["cut", "crossfade", "slide-left", "slide-right", "wipe", "zoom", "iris", "flip-3d"]), durationMs: msSchema }),
  lock: z.object({ all: z.boolean().optional(), fields: z.array(textSchema).max(50).optional() }),
  layers: z.array(visualLayerSchema).max(16).optional(),
});
const sceneSchemaFor = (type: SceneType) => sceneBaseSchema.extend({ type: z.literal(type), data: z.record(z.string(), z.unknown()) });
const sceneSchema = z.discriminatedUnion("type", [
  sceneSchemaFor("hook"), sceneSchemaFor("image-story"), sceneSchemaFor("video-clip"), sceneSchemaFor("comparison"),
  sceneSchemaFor("features"), sceneSchemaFor("gallery"), sceneSchemaFor("outro"), sceneSchemaFor("text-story"),
]);
const audioTrackSchema = z.object({
  assetId: textSchema,
  startMs: msSchema,
  trimInMs: msSchema,
  trimOutMs: msSchema.optional(),
  gain: z.number().finite().min(0).max(1),
}).superRefine((track, context) => {
  if (track.trimOutMs !== undefined && track.trimOutMs <= track.trimInMs) context.addIssue({ code: "custom", path: ["trimOutMs"], message: "trimOutMs must be after trimInMs" });
});
const planSchema = z.object({
  schemaVersion: z.union([z.literal(2), z.literal(3)]),
  id: textSchema,
  projectId: textSchema,
  revision: z.number().int().positive(),
  title: textSchema,
  language: textSchema.max(20),
  canvas: z.object({ width: z.number().int().min(1).max(4096), height: z.number().int().min(1).max(4096), fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]) }),
  themeId: textSchema,
  styleProfileId: textSchema,
  creativeDirection: z.object({ summary: z.string().max(500), visualRationale: z.string().max(700), musicSuggestion: z.string().max(500) }).optional(),
  diversity: z.object({ enabled: z.boolean(), seed: textSchema, intensity: z.enum(["low", "medium", "high"]) }),
  planner: z.object({ kind: z.enum(["manual", "rules", "ollama", "api"]), model: textSchema.optional(), version: textSchema }),
  scenes: z.array(sceneSchema).min(1).max(100),
  audio: z.object({
    voice: audioTrackSchema.nullable(),
    music: audioTrackSchema.extend({ loop: z.boolean(), fadeInMs: msSchema, fadeOutMs: msSchema, ducking: z.boolean() }).nullable(),
  }),
  captions: z.object({
    enabled: z.boolean(), styleId: textSchema, offsetMs: z.number().finite().int(),
    segments: z.array(z.object({
      id: textSchema, startMs: msSchema, endMs: msSchema, text: textSchema.max(5000),
      precision: z.enum(["word", "estimated-word", "segment"]), source: z.enum(["user", "srt", "vtt", "whisper", "manual"]),
    }).refine((segment) => segment.endMs > segment.startMs, "Caption endMs must be after startMs")).max(10_000),
  }),
  durationPolicy: z.enum(["match-voice", "manual"]),
  targetDurationMs: msSchema.min(1).optional(),
  createdAt: z.string().datetime(),
}).superRefine((plan, context) => {
  const ids = new Set<string>();
  plan.scenes.forEach((scene, index) => {
    if (ids.has(scene.id)) context.addIssue({ code: "custom", path: ["scenes", index, "id"], message: "Scene IDs must be unique" });
    ids.add(scene.id);
    const layerIds = new Set<string>();
    scene.layers?.forEach((layer, layerIndex) => {
      if (layerIds.has(layer.id)) context.addIssue({ code: "custom", path: ["scenes", index, "layers", layerIndex, "id"], message: "Layer IDs must be unique within a scene" });
      layerIds.add(layer.id);
      if (plan.schemaVersion < 3) context.addIssue({ code: "custom", path: ["scenes", index, "layers", layerIndex], message: "Visual layers require schemaVersion 3" });
      if (layer.endMs <= layer.startMs || layer.endMs > scene.durationMs) context.addIssue({ code: "custom", path: ["scenes", index, "layers", layerIndex, "endMs"], message: "Layer timing must be inside the scene and end after it starts" });
      if (Math.round(layer.endMs * plan.canvas.fps / 1000) <= Math.round(layer.startMs * plan.canvas.fps / 1000)) context.addIssue({ code: "custom", path: ["scenes", index, "layers", layerIndex], message: "Layer timing must cover at least one output frame" });
      if (layer.motion.durationMs > layer.endMs - layer.startMs) context.addIssue({ code: "custom", path: ["scenes", index, "layers", layerIndex, "motion", "durationMs"], message: "Layer motion cannot exceed the layer duration" });
      if (layer.x + layer.width > 1 || layer.y + layer.height > 1) context.addIssue({ code: "custom", path: ["scenes", index, "layers", layerIndex], message: "Layer bounds must remain inside the canvas" });
    });
  });
});

export function migratePlanToV3(plan: VideoPlan): VideoPlan {
  return plan.schemaVersion === 3 ? structuredClone(plan) : { ...structuredClone(plan), schemaVersion: 3 };
}

/** Zod runtime validation strips unknown object keys and reports path-specific errors. */
export function validateVideoPlan(input: unknown): ValidationResult {
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: parsed.error.issues.map((issue) => ({ path: issue.path.map(String).join("."), message: issue.message, severity: "error" })) };
  }
  const warnings: Issue[] = [];
  if (isRecord(input)) {
    const allowed = new Set(Object.keys(planSchema.shape));
    for (const key of Object.keys(input)) if (!allowed.has(key)) warnings.push({ path: key, message: "Unknown field stripped", severity: "warning" });
  }
  return { success: true, data: parsed.data as VideoPlan, warnings };
}
