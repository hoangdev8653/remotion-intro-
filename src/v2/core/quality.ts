import { compileTimeline } from "./timeline.ts";
import type { AssetCatalogEntry, VideoPlan } from "./plan.ts";

export type QualityIssue = { level: "error" | "warning"; code: string; sceneId?: string; message: string };

/** Fast, deterministic checks for a draft. Pixel and signal measurements require rendered media. */
export function checkPlanQuality(plan: VideoPlan, assets: AssetCatalogEntry[]): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const catalog = new Map(assets.map((asset) => [asset.id, asset]));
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
    if (scene.type === "comparison" && items.length <= 2 && scene.durationMs > 11_000)
      issues.push({ level: "warning", code: "static-scene", sceneId: scene.id, message: `Scene ${index + 1}: hai mục so sánh hiển thị quá lâu; hãy tách ý thành scene tiếp theo.` });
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
  });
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
