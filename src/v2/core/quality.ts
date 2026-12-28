import { compileTimeline } from "./timeline.ts";
import type { AssetCatalogEntry, VideoPlan } from "./plan.ts";

export type QualityIssue = { level: "error" | "warning"; code: string; sceneId?: string; message: string };
export type QualityOptions = { maxVisualIdleMs?: number };

function longestVisualIdleMs(
  scene: VideoPlan["scenes"][number],
  sceneStartMs: number,
  sceneEndMs: number,
  fps: number,
  captions: VideoPlan["captions"],
  assets: Map<string, AssetCatalogEntry>,
): number {
  const durationMs = sceneEndMs - sceneStartMs;
  if (scene.motion.id === "ken-burns" || scene.assets.some((placement) => {
    const asset = assets.get(placement.assetId);
    return asset?.status === "ready" && asset.type === "video";
  })) return 0;

  const events = [0, durationMs];
  const add = (localMs: number) => {
    if (Number.isFinite(localMs) && localMs >= 0 && localMs <= durationMs) events.push(localMs);
  };
  if (captions.enabled) {
    for (const cue of captions.segments) {
      add(cue.startMs + captions.offsetMs - sceneStartMs);
      add(cue.endMs + captions.offsetMs - sceneStartMs);
    }
  }
  for (const layer of scene.layers || []) {
    add(layer.startMs);
    add(layer.endMs);
  }

  const items = Array.isArray(scene.data.items) ? scene.data.items.length : Array.isArray(scene.data.features) ? scene.data.features.length : 0;
  if ((scene.type === "features" || scene.type === "comparison") && items > 1) {
    for (let index = 1; index < items; index++) add(durationMs * index / items);
  }
  if (scene.type === "gallery" && scene.motion.id === "stagger" && scene.assets.length > 1) {
    for (let index = 1; index < scene.assets.length; index++) add((22 + index * 9) * 1000 / fps);
  }
  if (scene.data.numberCounter && typeof scene.data.numberCounter === "object") {
    const counterEndMs = durationMs * 0.67;
    const stepMs = 750;
    for (let time = stepMs; time < counterEndMs; time += stepMs) add(time);
    add(counterEndMs);
  }

  const frameEvents = [...new Set(events.map((time) => Math.round(time * fps / 1000)))].sort((a, b) => a - b);
  let longest = 0;
  for (let index = 1; index < frameEvents.length; index++) longest = Math.max(longest, frameEvents[index] - frameEvents[index - 1]);
  return Math.round(longest * 1000 / fps);
}

function addVisualRepetitionWarnings(scenes: VideoPlan["scenes"], issues: QualityIssue[]) {
  const fields: Array<{ field: "layoutId" | "motion.id" | "type"; minimum: number; code: string; label: string }> = [
    { field: "layoutId", minimum: 2, code: "repeated-layout", label: "bố cục" },
    { field: "motion.id", minimum: 3, code: "repeated-motion", label: "chuyển động" },
    { field: "type", minimum: 4, code: "repeated-scene-type", label: "loại scene" },
  ];
  const read = (scene: VideoPlan["scenes"][number], field: string) => field === "motion.id" ? scene.motion.id : scene[field as "layoutId" | "type"];
  for (const rule of fields) {
    let start = 0;
    while (start < scenes.length) {
      const value = read(scenes[start], rule.field);
      let end = start + 1;
      while (end < scenes.length && read(scenes[end], rule.field) === value) end++;
      const count = end - start;
      if (count >= rule.minimum && !(rule.field === "motion.id" && value === "none")) {
        issues.push({ level: "warning", code: rule.code, sceneId: scenes[start].id, message: `Scene ${start + 1}–${end}: ${rule.label} "${value}" được lặp liên tiếp ${count} lần; cân nhắc đổi để tạo nhịp thị giác.` });
      }
      start = end;
    }
  }
}

/** Fast, deterministic checks for a draft. Pixel and signal measurements require rendered media. */
export function checkPlanQuality(plan: VideoPlan, assets: AssetCatalogEntry[], options: QualityOptions = {}): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const catalog = new Map(assets.map((asset) => [asset.id, asset]));
  const maxVisualIdleMs = options.maxVisualIdleMs ?? 4500;
  let durationMs = 0;
  let timeline: ReturnType<typeof compileTimeline> | undefined;
  try { timeline = compileTimeline(plan); durationMs = Math.round(timeline.durationInFrames * 1000 / plan.canvas.fps); }
  catch (error) { issues.push({ level: "error", code: "timeline", message: error instanceof Error ? error.message : "Invalid timeline" }); }
  plan.scenes.forEach((scene, index) => {
    const sceneStartMs = timeline ? Math.round(timeline.scenes[index].startFrame * 1000 / timeline.fps) : 0;
    const sceneEndMs = timeline ? Math.round(timeline.scenes[index].endFrame * 1000 / timeline.fps) : 0;
    const captionText = plan.captions.enabled && timeline ? plan.captions.segments
      .filter((caption) => caption.startMs + plan.captions.offsetMs >= sceneStartMs && caption.startMs + plan.captions.offsetMs < sceneEndMs)
      .map((caption) => caption.text).join(" ") : "";
    const primaryText = scene.speakerText || (typeof scene.data.caption === "string" ? scene.data.caption : "")
      || (Array.isArray(scene.data.lines) ? scene.data.lines.filter((value): value is string => typeof value === "string").join(" ") : "") || scene.title || "";
    const words = (captionText || primaryText).trim().split(/\s+/).filter(Boolean).length;
    const items = Array.isArray(scene.data.items) ? scene.data.items.filter((value): value is Record<string, unknown> => typeof value === "object" && value !== null) : [];
    const displayText = typeof scene.data.displayText === "string" ? scene.data.displayText : primaryText;
    const text = [scene.title, displayText !== scene.title ? displayText : "", ...items.flatMap((item) => [item.title, item.label, item.text])]
      .filter((value): value is string => typeof value === "string").join(" ");
    if (words > Math.max(14, scene.durationMs / 1000 * 2.8))
      issues.push({ level: "warning", code: "reading-pace", sceneId: scene.id, message: `Scene ${index + 1}: ${words} từ trong ${(scene.durationMs / 1000).toFixed(1)}s; nên rút gọn chữ hoặc kéo dài scene.` });
    if (timeline) {
      const staticReason = typeof scene.data.staticReason === "string" ? scene.data.staticReason.trim() : "";
      const intentionalStatic = scene.data.allowStatic === true && staticReason.length > 0;
      const longestIdleMs = longestVisualIdleMs(scene, sceneStartMs, sceneEndMs, timeline.fps, plan.captions, catalog);
      if (longestIdleMs > maxVisualIdleMs && !intentionalStatic)
        issues.push({ level: "warning", code: "static-scene", sceneId: scene.id, message: `Scene ${index + 1}: khoảng ${(longestIdleMs / 1000).toFixed(1)} giây không có thay đổi thị giác đã khai báo; thêm beat/layer/motion hoặc ghi lý do nếu muốn giữ tĩnh.` });
    }
    if (scene.type === "outro" && (!scene.data.commentCta || !scene.data.cta))
      issues.push({ level: "warning", code: "missing-cta", sceneId: scene.id, message: `Scene ${index + 1}: outro nên có lời mời bình luận và theo dõi kênh.` });
    if ([...text].length > 260)
      issues.push({ level: "warning", code: "text-density", sceneId: scene.id, message: `Scene ${index + 1}: chữ có thể tràn khung; hãy kiểm tra trong preview.` });
    if ((scene.type === "image-story" || scene.type === "video-clip" || scene.type === "gallery" || scene.data.visualMode === "image") && !scene.assets.length)
      issues.push({ level: "error", code: "missing-visual", sceneId: scene.id, message: `Scene ${index + 1}: cần tải ảnh hoặc video vào đúng scene trước khi xuất.` });
    for (const placement of scene.assets) {
      const asset = catalog.get(placement.assetId);
      if (!asset || asset.status !== "ready") issues.push({ level: "error", code: "missing-media", sceneId: scene.id, message: `Scene ${index + 1}: media ${placement.assetId} không sẵn sàng.` });
      else if (asset.type === "video" && asset.durationMs && (placement.trimInMs || 0) + scene.durationMs > asset.durationMs)
        issues.push({ level: "warning", code: "short-video", sceneId: scene.id, message: `Scene ${index + 1}: clip ngắn hơn thời lượng scene.` });
    }
    for (const layer of scene.layers || []) {
      if (layer.type === "image") {
        const asset = catalog.get(layer.assetId);
        if (!asset || asset.status !== "ready" || asset.type !== "image")
          issues.push({ level: "error", code: "missing-layer-image", sceneId: scene.id, message: `Scene ${index + 1}: layer ${layer.id} cần một ảnh sẵn sàng (${layer.assetId}).` });
      }
      if (plan.captions.enabled && layer.type === "text" && layer.y + layer.height > 0.84 && plan.captions.segments.some((caption) => {
        const captionStart = caption.startMs + plan.captions.offsetMs;
        const captionEnd = caption.endMs + plan.captions.offsetMs;
        const layerStart = sceneStartMs + layer.startMs;
        const layerEnd = sceneStartMs + layer.endMs;
        return captionStart < layerEnd && captionEnd > layerStart;
      })) issues.push({ level: "warning", code: "layer-caption-overlap", sceneId: scene.id, message: `Scene ${index + 1}: layer ${layer.id} có thể chồng vùng phụ đề phía dưới.` });
    }
  });
  addVisualRepetitionWarnings(plan.scenes, issues);
  if (plan.captions.enabled) {
    const ordered = [...plan.captions.segments].sort((a, b) => a.startMs - b.startMs);
    ordered.forEach((caption, index) => {
      if (caption.endMs + plan.captions.offsetMs > durationMs + 100)
        issues.push({ level: "warning", code: "late-caption", message: `Phụ đề ${index + 1} vượt quá cuối video.` });
      if ([...caption.text].length > 100)
        issues.push({ level: "warning", code: "caption-density", message: `Phụ đề ${index + 1} có thể che nội dung dưới khung.` });
      if (index && caption.startMs < ordered[index - 1].endMs)
        issues.push({ level: "warning", code: "caption-overlap", message: `Phụ đề ${index} và ${index + 1} chồng thời gian.` });
    });
  }
  const voice = plan.audio.voice;
  if (voice) {
    const asset = catalog.get(voice.assetId);
    if (!asset || asset.status !== "ready") issues.push({ level: "error", code: "missing-voice", message: "Voice không sẵn sàng." });
    else if (asset.durationMs) {
      const end = voice.startMs + Math.max(0, (voice.trimOutMs || asset.durationMs) - voice.trimInMs);
      if (Math.abs(end - durationMs) > 1500) issues.push({ level: "warning", code: "voice-gap", message: `Voice và video lệch ${(Math.abs(end - durationMs) / 1000).toFixed(1)}s; kiểm tra khoảng lặng cuối.` });
    }
    if (voice.gain < 0.15) issues.push({ level: "warning", code: "quiet-voice", message: "Gain voice thấp; có thể khó nghe." });
  }
  const music = plan.audio.music;
  if (music) {
    if (!catalog.has(music.assetId)) issues.push({ level: "error", code: "missing-music", message: "Nhạc nền không sẵn sàng." });
    if (voice && music.gain > voice.gain * 0.65 && !music.ducking)
      issues.push({ level: "warning", code: "music-mask", message: "Nhạc nền có thể lấn voice; giảm gain hoặc bật ducking." });
  }
  return issues;
}
