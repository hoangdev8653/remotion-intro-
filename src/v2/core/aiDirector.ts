import { z } from "zod";
import { visualLayerSchema, type AssetCatalogEntry, type MotionId, type VideoPlan, type VideoScene } from "./plan.ts";
import { sceneRegistry } from "../registry/scenes.ts";
import { compileTimeline } from "./timeline.ts";
import { capabilityPrompt } from "./capabilities.ts";
import { planVisualBeats } from "./visualBeats.ts";
import { stableHash } from "./planner.ts";

const aiSceneSchema = z.object({
  type: z.enum(["hook", "text-story", "image-story", "comparison", "features", "video-clip", "gallery", "outro"]),
  title: z.string().max(160),
  text: z.string().max(240),
  narration: z.string().max(500).optional(),
  visualMode: z.enum(["image", "graphics"]).optional(),
  imagePrompt: z.string().max(700).optional(),
  graphicTemplate: z.enum(["orbit", "constellation", "diagram"]).optional(),
  iconId: z.enum(["ship", "waves", "anchor", "swords", "crown", "shield", "map", "target", "compass", "book", "scroll", "flag", "sparkles"]).optional(),
  motionId: z.enum(["none", "fade", "rise", "slide", "stagger", "ken-burns"]).optional(),
  transitionId: z.enum(["cut", "crossfade", "slide-left", "slide-right", "wipe", "zoom", "iris", "flip-3d"]).optional(),
  numberCounter: z.object({ value: z.number().int().min(0).max(999999999), label: z.string().max(80), suffix: z.string().max(16).optional() }).optional(),
  sfxAssetId: z.string().max(160).optional(),
  durationMs: z.number().int().min(2000).max(20000).optional(),
  sourcePartIndexes: z.array(z.number().int().min(1)).max(8).optional(),
  layoutId: z.string().max(80),
  assetIds: z.array(z.string()).max(4),
  items: z.array(z.object({ title: z.string().max(80), text: z.string().max(140) })).max(4),
  layers: z.array(visualLayerSchema).max(16).optional(),
});
const aiDirectionSchema = z.object({
    themeId: z.enum(["modern", "classic", "cyberpunk"]),
    styleProfileId: z.enum(["knowledge", "documentary", "news", "product", "typography"]),
    summary: z.string().max(500),
    visualRationale: z.string().max(700),
    musicSuggestion: z.string().max(500),
});
const aiResponseSchema = z.object({
  direction: aiDirectionSchema.optional(),
  scenes: z.array(aiSceneSchema).min(1).max(20),
});
const generatedResponseSchema = aiResponseSchema.extend({ direction: aiDirectionSchema });
export type AiSceneProposal = z.infer<typeof aiSceneSchema>;

const aiScriptSchema = z.object({ script: z.string().min(300).max(5000) });
const commentCta = "Bạn thấy điều gì thú vị nhất? Hãy bình luận ý kiến bên dưới.";
const followCta = "Theo dõi Hôm Nay Có Gì để biết thêm những thông tin hữu ích.";

export async function generateAiScript(input: { model: string; topic: string; brief?: string; language?: string; signal?: AbortSignal }): Promise<string> {
  const prompt = [
    `Create an original, voice-ready vertical-video script in ${input.language === "vi" || !input.language ? "Vietnamese" : input.language} about this topic: ${input.topic}.`,
    input.brief ? `Optional project context: ${input.brief}.` : "The project title is the only topic supplied by the user. Develop the angle and narrative yourself.",
    "Aim for roughly 60-90 seconds at a natural speaking pace: about 150-210 Vietnamese words. Write 7-10 short paragraphs in a clear story order, each with one distinct idea. Open with a specific hook, explain the subject through concrete scenes, and end with a concise conclusion followed by a natural spoken call to comment with an opinion and follow the channel 'Hôm Nay Có Gì' for more useful information. Keep both calls to action in the final paragraph. Do not include headings, numbered lists, production notes, scene labels, image prompts, or subtitle timestamps. This text will become the exact voice script and the source for the storyboard.",
    "For factual topics, use well-established facts and avoid precise numbers, quotations, dates, names or claims that you cannot verify from the topic alone. Do not invent evidence. Keep the language natural and suitable for spoken narration. Return only JSON matching the schema.",
  ].join("\n\n");
  const response = await fetch("http://127.0.0.1:11434/api/chat", {
    method: "POST", headers: { "content-type": "application/json" }, signal: input.signal,
    body: JSON.stringify({ model: input.model, stream: false, format: z.toJSONSchema(aiScriptSchema),
      options: { temperature: 0.35, num_predict: 2200 }, messages: [{ role: "system", content: "You write concise original video narration. Return only valid JSON." }, { role: "user", content: prompt }] }),
  });
  if (!response.ok) throw new Error(`Ollama script request failed with HTTP ${response.status}`);
  const value = await response.json() as { message?: { content?: string } };
  if (!value.message?.content) throw new Error("Ollama returned no script");
  const script = aiScriptSchema.parse(JSON.parse(value.message.content)).script.trim();
  if (splitSourceParts(script).length < 4) throw new Error("AI script needs at least four distinct story parts");
  return script;
}

const aiImagePromptsSchema = z.object({ prompts: z.array(z.object({ sceneIndex: z.number().int().positive(), prompt: z.string().min(80).max(650) })).min(1).max(15) });

export async function generateAiImagePrompts(input: { model: string; topic: string; scenes: VideoScene[]; themeId?: string; visualRationale?: string; signal?: AbortSignal }): Promise<Map<number, string>> {
  const imageScenes = input.scenes.flatMap((scene, index) => scene.type === "image-story" || scene.data.visualMode === "image"
    ? [{ sceneIndex: index + 1, title: scene.title || "", narration: scene.speakerText || "", displayText: scene.data.displayText || "" }] : []);
  if (!imageScenes.length) return new Map();
  const palette = input.themeId === "classic" ? "muted warm earth tones, restrained amber highlights, soft film contrast" : input.themeId === "cyberpunk" ? "deep violet and teal shadows, controlled neon accents, cinematic contrast" : "muted deep teal and navy shadows, natural restrained greens, soft highlights";
  const prompt = [
    `Write one DISTINCT English image-generation prompt for EACH listed scene of a vertical video about: ${input.topic}.`,
    `Keep one coherent visual art direction across ALL images: ${palette}. ${input.visualRationale ? `Story direction: ${input.visualRationale}.` : ""} Avoid isolated bright midday images or oversaturated colors when adjacent scenes have a subdued grade. Preserve recognizable natural subjects; grading should unify the shots without making them monochrome.`,
    "Use the scene's actual action, subjects, setting and appropriate historical or present-day era. Describe an observable image, not an abstract summary. For historical events, say historical reconstruction and exclude modern objects. Do not invent unsupported factual details. Specify camera framing, consistent diffused lighting and a full-bleed edge-to-edge vertical 9:16 image. Do not request a colored background, border, frame, matte, vignette or baked-in text layer: the image will itself fill the entire video frame and the renderer adds text and shading. Leave visually quiet space across the upper area for the headline and description, and clear lower space for subtitles. No lettering, logos or watermarks. Prompts must be entirely in English; retain proper names only when necessary. Each prompt should be 2-4 specific sentences and must differ from every other scene.",
    `Scenes: ${JSON.stringify(imageScenes)}.`,
    "Return exactly one {sceneIndex, prompt} entry for every listed scene. Return only JSON matching the schema.",
  ].join("\n\n");
  const response = await fetch("http://127.0.0.1:11434/api/chat", {
    method: "POST", headers: { "content-type": "application/json" }, signal: input.signal,
    body: JSON.stringify({ model: input.model, stream: false, format: z.toJSONSchema(aiImagePromptsSchema),
      options: { temperature: 0.35, num_predict: 2400 }, messages: [{ role: "system", content: "You are a precise visual art director. Return only valid JSON." }, { role: "user", content: prompt }] }),
  });
  if (!response.ok) throw new Error(`Ollama image prompt request failed with HTTP ${response.status}`);
  const value = await response.json() as { message?: { content?: string } };
  if (!value.message?.content) throw new Error("Ollama returned no image prompts");
  const parsed = aiImagePromptsSchema.parse(JSON.parse(value.message.content));
  const prompts = new Map(parsed.prompts.map((item) => [item.sceneIndex, item.prompt.trim()]));
  for (const item of imageScenes) if (!prompts.has(item.sceneIndex)) throw new Error(`Ollama omitted the image prompt for scene ${item.sceneIndex}`);
  return prompts;
}

export function splitSourceParts(script: string): string[] {
  return script.split(/\n\s*\n/u).flatMap((paragraph) =>
    (paragraph.match(/[^,;.!?]+[,;.!?]?/gu) || []).map((part) => part.trim()).filter(Boolean).flatMap((part) => {
      const words = part.split(/\s+/u);
      if (words.length <= 22) return [part];
      const chunks: string[] = [];
      for (let index = 0; index < words.length; index += 18) chunks.push(words.slice(index, index + 18).join(" "));
      return chunks;
    }),
  );
}

export function applyAiProposal(base: VideoPlan, proposal: unknown, assets: AssetCatalogEntry[], model: string, reuseAssignedMedia = true, autoStoryboard = false, sourceScript = "", enforceMinDuration = false): VideoPlan {
  const parsed = aiResponseSchema.parse(proposal);
  const sourceParts = autoStoryboard && sourceScript ? splitSourceParts(sourceScript) : [];
  const claimedSourceParts = new Set<number>();
  let highestSourcePart = 0;
  const proposedScenes = parsed.scenes.flatMap((item) => {
    if (!sourceParts.length) return [item];
    const selected = [...(item.sourcePartIndexes || [])].sort((a, b) => a - b)
      .filter((part) => part > highestSourcePart && part <= sourceParts.length && !claimedSourceParts.has(part));
    if (!selected.length) return [];
    selected.forEach((part) => claimedSourceParts.add(part));
    highestSourcePart = selected[selected.length - 1];
    return [{ ...item, sourcePartIndexes: selected }];
  });
  if (!autoStoryboard && proposedScenes.length !== base.scenes.length) throw new Error(`AI returned ${proposedScenes.length} scenes; expected ${base.scenes.length}`);
  const minScenes = sourceScript.trim().split(/\s+/u).length >= 120 ? 9 : 4;
  if (autoStoryboard && (proposedScenes.length < minScenes || proposedScenes.length > 15)) throw new Error(`AI storyboard must contain ${minScenes} to 15 scenes with distinct source parts`);
  const images = assets.filter((asset) => asset.type === "image" && asset.status === "ready");
  const videos = assets.filter((asset) => asset.type === "video" && asset.status === "ready");
  const sfxAssets = assets.filter((asset) => asset.type === "audio" && asset.status === "ready" && /^sfx-/i.test(asset.url.split("/").pop() || ""));
  const plannedLayouts: string[] = [];
  const plannedMotions: MotionId[] = [];
  const usedSourceParts = new Set<number>();
  let lastSourcePart = 0;
  const scenes: VideoScene[] = proposedScenes.map((item, index) => {
    const original = base.scenes[index] || base.scenes[0];
    if (!autoStoryboard && original.lock.all) {
      plannedLayouts.push(original.layoutId);
      plannedMotions.push(original.motion.id);
      return original;
    }
    let type = index === 0 ? "hook" : item.type;
    if (autoStoryboard && index === proposedScenes.length - 1) type = "outro";
    if (index > 0 && type === "hook") type = "text-story";
    if (index < proposedScenes.length - 1 && type === "outro") type = "text-story";
    // Reuse only media already assigned to this exact scene; a project-wide asset list is not a safe match.
    const selectedImages = (reuseAssignedMedia ? original.assets : []).map((placement) => images.find((asset) => asset.id === placement.assetId)).filter((asset): asset is AssetCatalogEntry => !!asset);
    const selectedVideo = reuseAssignedMedia ? videos.find((asset) => asset.id === original.assets[0]?.assetId) : undefined;
    if ((type === "gallery" && selectedImages.length < 2) || (type === "video-clip" && !selectedVideo)
      || (type === "comparison" && item.items.length !== 2) || (type === "features" && item.items.length < 2)) type = "text-story";
    const visualMode = type === "outro" ? "graphics" : item.visualMode || (type === "image-story" ? "image" : "graphics");
    if (visualMode === "image" && type !== "hook" && type !== "outro" && type !== "video-clip" && type !== "gallery") type = "image-story";
    if (visualMode === "graphics" && type === "image-story") type = "text-story";
    const definition = sceneRegistry.find((entry) => entry.id === type)!;
    let layoutId = type === "hook" && visualMode === "image" ? "hook.full" : type === "image-story" ? "image.full" : definition.layouts.includes(item.layoutId) ? item.layoutId : original.type === type && definition.layouts.includes(original.layoutId) ? original.layoutId : definition.layouts[0];
    const layoutLocked = !autoStoryboard && original.lock.fields?.includes("layoutId");
    if (!layoutLocked && plannedLayouts.at(-1) === layoutId) {
      const alternatives = definition.layouts.filter((candidate) => candidate !== layoutId);
      if (alternatives.length) layoutId = alternatives[stableHash(`${base.projectId}:layout:${index}:${item.title}`) % alternatives.length];
    }
    plannedLayouts.push(layoutId);
    const motionChoices = definition.supportedMotions.filter((motion) => motion !== "none");
    let motionId: MotionId = (!autoStoryboard && original.lock.fields?.includes("motion") && definition.supportedMotions.includes(original.motion.id)
      ? original.motion.id : item.motionId && definition.supportedMotions.includes(item.motionId) ? item.motionId : motionChoices[(index + item.title.length) % Math.max(1, motionChoices.length)] || "none") as MotionId;
    const motionLocked = !autoStoryboard && original.lock.fields?.includes("motion");
    if (!motionLocked && plannedMotions.slice(-2).includes(motionId)) {
      const alternatives = motionChoices.filter((candidate) => !plannedMotions.slice(-2).includes(candidate as MotionId));
      if (alternatives.length) motionId = alternatives[stableHash(`${base.projectId}:motion:${index}:${item.title}`) % alternatives.length] as MotionId;
    }
    plannedMotions.push(motionId);
    const title = item.title.trim();
    const text = item.text.trim();
    const selectedParts = [...(item.sourcePartIndexes || [])].sort((a, b) => a - b).filter((part) => part > lastSourcePart && part <= sourceParts.length && !usedSourceParts.has(part));
    if (sourceParts.length && !selectedParts.length) throw new Error(`AI scene ${index + 1} did not select a unique source part`);
    selectedParts.forEach((part) => usedSourceParts.add(part));
    if (selectedParts.length) lastSourcePart = selectedParts[selectedParts.length - 1];
    const narration = (selectedParts.length ? selectedParts.map((part) => sourceParts[part - 1]).join(" ") : item.narration || text || title).trim();
    const numberIsSourced = item.numberCounter && new RegExp(`(^|\\D)${item.numberCounter.value}(?=\\D|$)`).test(narration.replace(/[.,](?=\d{3}(?:\D|$))/g, ""));
    const visualData = { displayText: text, visualMode, graphicTemplate: item.graphicTemplate || (["orbit", "constellation", "diagram"] as const)[index % 3], ...(item.iconId ? { iconId: item.iconId } : {}), ...(numberIsSourced && visualMode === "graphics" && type === "text-story" ? { numberCounter: item.numberCounter } : {}), ...(sfxAssets.some((asset) => asset.id === item.sfxAssetId) ? { sfxAssetId: item.sfxAssetId } : {}), imagePrompt: visualMode === "image" ? (item.imagePrompt || "A contextually accurate illustration of the narrated scene. Vertical 9:16 composition, clear upper area for the video headline, cinematic natural lighting, no text, no watermark.").trim() : "" };
    const data = type === "hook" ? { headline: title || text, kicker: "MỞ ĐẦU" }
      : type === "outro" ? { headline: title || text, commentCta, cta: followCta, ctaAnimation: "subscribe-bell" }
      : type === "image-story" ? { caption: text }
      : type === "video-clip" ? { caption: text }
      : type === "gallery" ? { caption: text }
      : type === "comparison" ? { items: item.items.slice(0, 2).map((entry) => ({ label: entry.title, text: entry.text })) }
      : type === "features" ? { items: item.items.map((entry) => ({ title: entry.title, text: entry.text })) }
      : { lines: [text] };
    const placements: VideoScene["assets"] = type === "image-story" && selectedImages[0] ? [{ assetId: selectedImages[0].id, role: "primary", fit: "cover" }]
      : type === "hook" && visualMode === "image" && selectedImages[0] ? [{ assetId: selectedImages[0].id, role: "primary", fit: "cover" }]
      : type === "video-clip" ? [{ assetId: selectedVideo!.id, role: "primary", fit: "cover", mute: true }]
      : type === "gallery" ? selectedImages.slice(0, 4).map((asset, position) => ({ assetId: asset.id, role: position === 0 ? "primary" : "secondary", fit: "cover" })) : [];
    const allowedLayerAssets = new Set(placements.map((placement) => placement.assetId));
    const layers = (item.layers || []).filter((layer) => layer.type !== "image" || allowedLayerAssets.has(layer.assetId));
    const requestedDuration = item.durationMs || Math.max(3000, Math.round(narration.split(/\s+/).length / 2.2 * 1000));
    const durationMs = autoStoryboard ? Math.max(definition.minDurationMs, Math.min(definition.maxDurationMs, requestedDuration)) : original.durationMs;
    return { ...original, id: autoStoryboard ? `${base.projectId}-scene-${String(index + 1).padStart(3, "0")}` : original.id,
      lock: autoStoryboard ? {} : original.lock, durationMs, type, layoutId, title: title || undefined, speakerText: narration,
      assets: placements,
      motion: { ...original.motion, id: motionId }, transitionIn: autoStoryboard ? { id: index === 0 ? "cut" : item.transitionId || (["crossfade", "wipe", "slide-left", "zoom"] as const)[index % 4], durationMs: index === 0 || item.transitionId === "cut" ? 0 : item.transitionId === "flip-3d" ? 750 : 600 } : original.transitionIn,
      data: { ...data, ...visualData, ...(autoStoryboard ? { sourcePartIndexes: selectedParts } : {}) },
      ...(autoStoryboard ? { layers } : layers.length ? { layers } : {}) };
  });
  const plan = { ...base, schemaVersion: scenes.some((scene) => scene.layers?.length) ? 3 as const : base.schemaVersion, scenes, themeId: parsed.direction?.themeId || base.themeId, styleProfileId: parsed.direction?.styleProfileId || base.styleProfileId,
    creativeDirection: parsed.direction ? { summary: parsed.direction.summary, visualRationale: parsed.direction.visualRationale, musicSuggestion: parsed.direction.musicSuggestion } : base.creativeDirection,
    audio: autoStoryboard ? { ...base.audio, voice: null } : base.audio,
    planner: { kind: "ollama" as const, model, version: autoStoryboard ? "ollama-storyboard-2" : "ollama-director-1" } };
  if (!autoStoryboard) return plan;
  // A model can return the same safe transition for every scene. Keep its choices
  // when already varied, but repair a repetitive storyboard before it reaches V2.
  if (plan.scenes.length >= 5 && new Set(plan.scenes.slice(1).map((scene) => scene.transitionIn.id)).size < 3) {
    const alternatives = ["wipe", "zoom", "iris", "slide-right"] as const;
    for (const index of [2, 4]) {
      if (!plan.scenes[index]) continue;
      const used = new Set(plan.scenes.slice(1).map((scene) => scene.transitionIn.id));
      const replacement = alternatives.find((id) => !used.has(id));
      if (replacement) { plan.scenes[index].transitionIn.id = replacement; plan.scenes[index].transitionIn.durationMs = 700; }
    }
  }
  plan.scenes.forEach((scene, index) => {
    if (!index || scene.transitionIn.id === "cut") return;
    scene.transitionIn.durationMs = Math.min(scene.transitionIn.durationMs, Math.floor(Math.min(900, scene.durationMs * 0.25, plan.scenes[index - 1].durationMs * 0.25)));
  });
  const initialDuration = Math.round(compileTimeline(plan).durationInFrames * 1000 / plan.canvas.fps);
  if (initialDuration > 90_000) {
    const factor = 85_000 / initialDuration;
    plan.scenes.forEach((scene) => {
      const definition = sceneRegistry.find((entry) => entry.id === scene.type)!;
      scene.durationMs = Math.max(definition.minDurationMs, Math.round(scene.durationMs * factor / 100) * 100);
    });
  }
  if (sourceParts.length) plan.scenes.forEach((scene) => {
    const indexes = Array.isArray(scene.data.sourcePartIndexes) ? scene.data.sourcePartIndexes as number[] : [];
    const budget = Math.max(8, Math.floor(scene.durationMs / 1000 * 2.8));
    const chosen: string[] = [];
    let words = 0;
    for (const index of indexes) {
      const part = sourceParts[index - 1];
      if (!part) continue;
      const count = part.split(/\s+/u).length;
      if (words + count > budget && chosen.length) continue;
      chosen.push(part); words += count;
    }
    if (chosen.length) scene.speakerText = chosen.join(" ");
    const spokenWords = scene.speakerText?.trim().split(/\s+/u).filter(Boolean).length || 0;
    const definition = sceneRegistry.find((entry) => entry.id === scene.type)!;
    const minimumForVoice = Math.ceil(spokenWords / 3 * 10) * 100;
    const maximumForVoice = Math.ceil(spokenWords / 1.5 * 10) * 100;
    scene.durationMs = Math.min(definition.maxDurationMs, Math.max(definition.minDurationMs, minimumForVoice, Math.min(scene.durationMs, maximumForVoice)));
  });
  const outro = plan.scenes[plan.scenes.length - 1];
  if (outro?.type === "outro" && (!/(bình luận|ý kiến)/iu.test(outro.speakerText || "") || !/(theo dõi|Hôm Nay Có Gì)/iu.test(outro.speakerText || ""))) {
    const firstSentence = (outro.speakerText || "").split(/[.!?]/u).find((part) => part.trim())?.trim() || outro.title || "";
    const summary = firstSentence.split(/\s+/u).length <= 15 ? firstSentence : outro.title || "";
    outro.speakerText = `${summary ? `${summary}. ` : ""}${commentCta} ${followCta}`;
    const wordCount = outro.speakerText.trim().split(/\s+/u).length;
    const maximum = sceneRegistry.find((entry) => entry.id === "outro")!.maxDurationMs;
    outro.durationMs = Math.min(maximum, Math.max(outro.durationMs, Math.ceil(wordCount / 2.8 * 10) * 100));
  }
  plan.scenes.forEach((scene, index) => {
    if (!index || scene.transitionIn.id === "cut") return;
    const limit = Math.floor(Math.min(900, scene.durationMs * 0.25, plan.scenes[index - 1].durationMs * 0.25));
    scene.transitionIn.durationMs = Math.min(scene.transitionIn.durationMs, limit);
    if (!scene.transitionIn.durationMs) scene.transitionIn.id = "cut";
  });
  if (enforceMinDuration) {
    const currentMs = Math.round(compileTimeline(plan).durationInFrames * 1000 / plan.canvas.fps);
    let remaining = Math.max(0, 62_000 - currentMs);
    if (remaining) {
      const shortfall = remaining;
      const totalSceneMs = plan.scenes.reduce((sum, scene) => sum + scene.durationMs, 0);
      plan.scenes.forEach((scene) => {
        const definition = sceneRegistry.find((entry) => entry.id === scene.type)!;
        const addition = Math.min(definition.maxDurationMs - scene.durationMs, Math.floor(shortfall * scene.durationMs / totalSceneMs / 100) * 100);
        scene.durationMs += addition;
        remaining -= addition;
      });
      for (const scene of plan.scenes) {
        if (remaining <= 0) break;
        const definition = sceneRegistry.find((entry) => entry.id === scene.type)!;
        const addition = Math.min(definition.maxDurationMs - scene.durationMs, remaining);
        scene.durationMs += addition;
        remaining -= addition;
      }
    }
  }
  for (const scene of plan.scenes) {
    if (!scene.layers?.length) continue;
    scene.layers = scene.layers.flatMap((layer) => {
      const scale = Math.min(1, scene.durationMs / Math.max(1, layer.endMs));
      const startMs = Math.min(scene.durationMs - 1, Math.round(layer.startMs * scale));
      const endMs = Math.min(scene.durationMs, Math.max(startMs + 1, Math.round(layer.endMs * scale)));
      if (endMs <= startMs) return [];
      return [{ ...layer, startMs, endMs, motion: { ...layer.motion, durationMs: Math.min(layer.motion.durationMs, endMs - startMs) } }];
    });
  }
  return { ...plan, targetDurationMs: Math.round(compileTimeline(plan).durationInFrames * 1000 / plan.canvas.fps), durationPolicy: "manual" as const };
}

export async function generateAiProposal(input: { model: string; script: string; base: VideoPlan; assets: AssetCatalogEntry[]; autoStoryboard?: boolean; signal?: AbortSignal }): Promise<unknown> {
  const media = input.assets.filter((asset) => (asset.type === "image" || asset.type === "video") && asset.status === "ready").map((asset) => ({ id: asset.id, type: asset.type, name: asset.url.split("/").pop() || asset.id }));
  const sfxMedia = input.assets.filter((asset) => asset.type === "audio" && asset.status === "ready" && /^sfx-/i.test(asset.url.split("/").pop() || "")).map((asset) => ({ id: asset.id, name: asset.url.split("/").pop() || asset.id }));
  const locked = input.base.scenes.map((scene, index) => scene.lock.all ? index + 1 : null).filter(Boolean);
  const timeline = compileTimeline(input.base);
  const visualBeats = planVisualBeats(input.base);
  const slots = timeline.scenes.map((timed, index) => {
    const startMs = Math.round(timed.startFrame * 1000 / timeline.fps);
    const endMs = Math.round(timed.endFrame * 1000 / timeline.fps);
    const captions = input.base.captions.segments.filter((caption) => caption.startMs < endMs && caption.endMs > startMs).map((caption) => caption.text).join(" ");
    const baseScene = input.base.scenes[index];
    const fallback = baseScene.speakerText || (Array.isArray(baseScene.data.lines) ? baseScene.data.lines.join(" ") : "") || String(baseScene.data.caption || baseScene.title || "");
    return { scene: index + 1, startMs, endMs, currentTitle: baseScene.title || "", sourceText: (captions || fallback).slice(0, 900), assignedMedia: baseScene.assets.map((placement) => placement.assetId), visualBeats: visualBeats[index].beats };
  });
  const allowedLayouts = Object.fromEntries(sceneRegistry.map((entry) => [entry.id, entry.layouts]));
  const sourceParts = input.autoStoryboard ? splitSourceParts(input.script) : [];
  const prompt = [
    `Renderer capability catalog: ${capabilityPrompt}. Choose only these implemented capabilities; a gallery preview is not an installed effect. No LUT or color-grade preset is implemented in this renderer yet.`,
    `Optional uploaded SFX: ${JSON.stringify(sfxMedia)}. Set sfxAssetId only to one of these IDs and only when its filename clearly matches the scene action. Never use voice or music as an SFX; omit sfxAssetId when there is no suitable file.`,
    "First choose a creative direction for the WHOLE video in direction: themeId (modern, classic or cyberpunk), styleProfileId (knowledge, documentary, news, product or typography), a concise Vietnamese summary, a Vietnamese explanation of why the visuals fit this subject and era, and a Vietnamese musicSuggestion describing mood, instruments and pacing or saying that no music is needed. Choose based on the subject, not the editor's current theme. Music is a recommendation for the user to upload, never an invented asset. Keep factual and visual choices coherent across scenes.",
    input.autoStoryboard
      ? "Create a complete vertical-video storyboard from the script. YOU decide the total duration within a 60-90 second goal, with 10-15 scenes for a video around 75-85 seconds. The editor requires 9-15 distinct visual scenes; split long paragraphs at natural thought boundaries. Aim for 4-8 seconds per scene, never let a single scene hold the same visual treatment for over 9 seconds except an outro that needs time for its button animation. Give consecutive shots distinct composition, graphic treatment or image prompt so the viewer sees a meaningful visual change, not just a repeated background. The sum of durationMs minus about 600ms per transition MUST be at most 90000ms. Follow spoken pacing around 2-3 Vietnamese words per second. Shorten the source carefully to fit; keep the factual story order. Do not copy the previous timeline."
      : `Create exactly ${input.base.scenes.length} vertical-video scenes. Each output scene corresponds to the same numbered timeline slot below.`,
    input.autoStoryboard ? "Use only facts present in the source script. For every scene choose sourcePartIndexes from the numbered source parts below, in ascending order. Do not repeat an index across scenes. Select enough source words for 2-3 spoken Vietnamese words per second, roughly 150-210 words total for a 60-90 second video. Narration will be assembled verbatim from these parts, so choose complete thoughts. Do not invent dates, quotes, people, events or numbers. Keep source order." : "Use only words and facts stated in each slot's sourceText. Do not invent dates, quotes, people, events or numbers. Keep source order and Vietnamese language.",
    "Choose varied scene types and layouts that fit each slot; avoid repeating a layout in adjacent scenes and avoid using the same non-none motion in three consecutive scenes when the scene registry offers another supported choice. Keep intentional stillness when it supports the story. Decide whether each scene needs a topic-appropriate illustration (visualMode=image) or motion graphics/icons (visualMode=graphics). Narrative action, places and physical objects usually need an image; explanations, lists, comparisons and outro can use graphics. For image scenes use image-story even when no media is uploaded yet; leave assetIds empty until the user uploads an illustration to that scene. Do not assign a project-wide image to a scene. Scene 1 is hook; outro only at the end. Features needs 2-4 items, comparison exactly 2. Keep two-item comparison and text-only scenes around 4-9 seconds. If their narration needs more than 10 seconds, divide it into consecutive scenes with distinct visual treatments instead of holding one frame for the entire narration.",
    "The available numberCounter effect renders a full-screen count-up with ease-out and a progress bar. Select type=text-story and visualMode=graphics for it. Use only when the exact integer is spoken in this scene, and never for years or dates. Prefer a short scene around 4-7 seconds for a statistic; split longer narration into another scene rather than holding the finished number motionless.",
    "Transitions actually implemented: cut, crossfade, slide-left, slide-right, wipe, zoom, iris and flip-3d. For a storyboard with at least five scenes, use at least three distinct transition styles. Choose by story beat: crossfade for a calm passage, wipe for time or location change, zoom for a close-up, iris for a reveal. Use flip-3d only at a major chapter break. The transition lasts around 600-850ms; avoid consecutive dramatic effects. Scene-type names are editor metadata, never visible labels in the video. The outro displays only its title and animated subscribe button with bell; comment and follow invitations belong in narration, not on-screen text.",
    "Optional V3 layers: use up to 2 simple layers on a scene only when they improve a clear beat (such as a short keyword or line reveal). Each layer uses normalized x/y/width/height from 0 to 1 and local startMs/endMs inside scene durationMs, zIndex 1-8, and motion {id: none|fade|rise|slide, durationMs}. Supported types: text {text,color,fontSize,fontWeight,align}, shape {shape: rect|circle,fill,stroke?,strokeWidth}, line {color,strokeWidth}, overlay {color}, image {assetId,fit}. Image assetId must be in that timeline slot's assignedMedia list. Use hex colors, keep layers out of the subtitle safe area, and omit layers where they add no clear value.",
    "Each timeline slot may include visualBeats. Their startMs/endMs are local to that scene and come from supplied caption cues; use them to time an optional layer reveal when it fits. A beat is a cue-level interval, not word-level alignment. Never alter caption text or invent finer timestamps.",
    "The outro title must summarize the story's final idea, not merely repeat the channel name. Its invitation to comment and follow should remain in speakerText for voice creation, while the visual CTA is the animated subscribe button and bell.",
    "Available visual effect: numberCounter {value, label, suffix?}. Use it for a meaningful integer statistic explicitly spoken in that scene's source words, on a graphics scene; the number animates from zero and slows near the exact value. Never invent a statistic or use it for years, dates, identifiers or unsupported numbers. Omit it otherwise. For each scene return type, title, text, narration, sourcePartIndexes, visualMode, imagePrompt, graphicTemplate, iconId, motionId, transitionId, numberCounter when appropriate, durationMs, layoutId, assetIds, items. Choose the iconId by meaning when graphics are used; do not use a generic icon for a concrete historical event that needs an image. Choose motionId and transitionId for the intended pacing. The flip-3d transition is available for rare dramatic chapter changes; use restrained transitions in documentary scenes. Avoid a scene staying visually static for many seconds; vary image, typography and graphic layouts. For a fresh storyboard sourcePartIndexes is required and selects the exact source words for voice; narration is a short preview of those chosen parts. Text is a short on-screen excerpt. Scenes describing physical action, places, ships, movement or an ambush should use an illustration; do not substitute an icon for the story. For graphics choose graphicTemplate: orbit for introductions and conclusions, constellation for reflective storytelling, diagram for plans, comparisons and factual explanations. Write every imagePrompt entirely in English even when the script and on-screen text are Vietnamese. Each imagePrompt must describe the actual setting and action, identify the appropriate era (for example a historical 13th-century reconstruction or a present-day scene), subjects, environment, camera framing, lighting, and vertical 9:16 composition. Reserve a visually quiet upper area for headline and description, and a safe lower area for subtitles. Historical scenes must exclude modern objects and must say historical reconstruction, not archival footage. Avoid unsupported factual details, lettering, logos and watermarks. If visualMode=graphics, imagePrompt is empty. Use [] for unused assetIds/items. LayoutId must be allowed for the selected type.",
    input.autoStoryboard ? "This is a fresh storyboard. The first scene is a hook and the last is an outro. The outro must include the source parts containing the spoken invitation to comment and follow Hôm Nay Có Gì. No scene positions are fixed." : `Scene positions locked by the editor (keep their index): ${locked.join(", ") || "none"}.`,
    `Allowed layouts: ${JSON.stringify(allowedLayouts)}.`,
    `Available media: ${JSON.stringify(media)}.`,
    ...(input.autoStoryboard ? [`Numbered source parts: ${JSON.stringify(sourceParts.map((text, index) => ({ index: index + 1, text })))}.`] : []),
    ...(input.autoStoryboard ? [] : [`Timeline slots: ${JSON.stringify(slots)}.`]),
    `Script:\n${input.script.slice(0, 18_000)}`,
  ].join("\n\n");
  const response = await fetch("http://127.0.0.1:11434/api/chat", {
    method: "POST", headers: { "content-type": "application/json" }, signal: input.signal,
    body: JSON.stringify({ model: input.model, stream: false, format: z.toJSONSchema(generatedResponseSchema),
      options: { temperature: 0.2, num_predict: 7000 }, messages: [{ role: "system", content: "You are a careful video scene editor. Return only JSON matching the schema." }, { role: "user", content: prompt }] }),
  });
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const value = await response.json() as { message?: { content?: string } };
  if (!value.message?.content) throw new Error("Ollama returned no scene content");
  try { return generatedResponseSchema.parse(JSON.parse(value.message.content)); }
  catch (error) { throw new Error(`Ollama returned invalid scene JSON: ${error instanceof Error ? error.message : String(error)}`); }
}
