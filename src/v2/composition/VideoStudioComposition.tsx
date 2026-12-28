import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { AssetCatalogEntry, VideoPlan } from "../core/plan.ts";
import { compileTimeline } from "../core/timeline";
import { SceneGraphics, SceneIcon, iconIds, type GraphicTemplate, type IconId } from "./SceneGraphics";
import { SceneLayers } from "./layers/SceneLayers";
import { Bell, Check, MousePointer2 } from "lucide-react";

type Palette = { background: string; surface: string; accent: string; muted: string; text: string; border: string };
export const studioThemes: Record<string, Palette> = {
  modern: { background: "#10141c", surface: "#1c2430", accent: "#72e0c2", muted: "#a9b5c7", text: "#f5f7fb", border: "rgba(255,255,255,.16)" },
  classic: { background: "#1d1915", surface: "#2b241c", accent: "#e5bd77", muted: "#d1c2a5", text: "#fff8eb", border: "rgba(229,189,119,.32)" },
  cyberpunk: { background: "#100c22", surface: "#201637", accent: "#d67aff", muted: "#bac3f5", text: "#fbf8ff", border: "rgba(214,122,255,.35)" },
};

type Scene = VideoPlan["scenes"][number];
type CaptionSegment = VideoPlan["captions"]["segments"][number];
const stringValue = (value: unknown): string => typeof value === "string" ? value : "";
const objectItems = (value: unknown): Array<Record<string, unknown>> => Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null && !Array.isArray(item)) : [];
const mediaPath = (scene: Scene): string => stringValue(scene.data.imageUrl || scene.data.videoUrl || scene.data.assetPath);
const mediaSource = (value: string): string => /^https?:\/\//i.test(value) ? value : staticFile(value);

const SubscribeBellCta: React.FC<{ frame: number; duration: number; palette: Palette }> = ({ frame, duration, palette }) => {
  const appear = interpolate(frame, [duration * 0.32, duration * 0.43], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const clickFrame = Math.round(duration * 0.67);
  const pressed = Math.max(0, 1 - Math.abs(frame - clickFrame) / 7);
  const subscribed = frame >= clickFrame + 4;
  const ringFrame = frame - clickFrame - 5;
  const shake = ringFrame >= 0 && ringFrame < 45 ? Math.sin(ringFrame * 0.9) * 16 * (1 - ringFrame / 45) : 0;
  const pointerProgress = interpolate(frame, [clickFrame - 22, clickFrame - 3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pointerOpacity = frame < clickFrame - 22 || frame > clickFrame + 16 ? 0 : Math.min(1, pointerProgress * 2);
  return <div style={{ position: "relative", width: "100%", opacity: appear, transform: `translateY(${(1 - appear) * 40}px)` }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18 }}>
      <div style={{ width: 620, maxWidth: "75%", height: 112, borderRadius: 22, display: "flex", alignItems: "center", justifyContent: "center", gap: 18, background: subscribed ? palette.surface : palette.accent, color: subscribed ? palette.accent : palette.background, border: `3px solid ${palette.accent}`, boxSizing: "border-box", boxShadow: `0 16px 38px ${palette.accent}35`, transform: `scale(${1 - pressed * 0.08})` }}>
        {subscribed && <Check size={42} strokeWidth={3} />}
        <span style={{ fontSize: 39, fontWeight: 800 }}>{subscribed ? "Đã đăng ký" : "Đăng ký kênh"}</span>
      </div>
      <div style={{ width: 112, height: 112, borderRadius: 22, display: "flex", alignItems: "center", justifyContent: "center", border: `3px solid ${palette.accent}`, background: subscribed ? `${palette.accent}30` : palette.surface, boxSizing: "border-box", boxShadow: ringFrame >= 0 && ringFrame < 45 ? `0 0 ${30 * (1 - ringFrame / 45)}px ${palette.accent}` : undefined }}>
        <Bell size={58} color={palette.accent} fill={subscribed ? `${palette.accent}55` : "none"} strokeWidth={2.3} style={{ transform: `rotate(${shake}deg)`, transformOrigin: "50% 15%" }} />
      </div>
    </div>
    <div style={{ position: "absolute", left: `${62 + (1 - pointerProgress) * 13}%`, top: 89 + (1 - pointerProgress) * 50, opacity: pointerOpacity, filter: "drop-shadow(0 5px 4px #000)", transform: `scale(${1 - pressed * 0.2})` }}><MousePointer2 size={62} fill="#fff" color="#10141c" strokeWidth={2.2} /></div>
  </div>;
};

const ActiveCaption: React.FC<{ caption: CaptionSegment; frame: number; fps: number; offsetMs: number; accent: string }> = ({ caption, frame, fps, offsetMs, accent }) => {
  const tokens = caption.text.match(/\S+|\s+/gu) || [];
  const wordCount = tokens.filter((token) => !/^\s+$/u.test(token)).length;
  const startFrame = Math.round((caption.startMs + offsetMs) * fps / 1000);
  const endFrame = Math.round((caption.endMs + offsetMs) * fps / 1000);
  const progress = Math.max(0, Math.min(1, (frame - startFrame) / Math.max(1, endFrame - startFrame)));
  const currentWord = Math.min(wordCount - 1, Math.floor(progress * wordCount));
  let wordIndex = -1;
  return <div style={{ maxWidth: 880, padding: "14px 22px", borderRadius: 16, background: "rgba(0,0,0,.26)", backdropFilter: "blur(8px)", color: "#fff", fontFamily: "Arial, sans-serif", fontSize: 38, fontWeight: 700, lineHeight: 1.25, textAlign: "center", whiteSpace: "pre-wrap", textShadow: "2px 2px 4px rgba(0,0,0,.8)" }}>
    {tokens.map((token, index) => {
      if (/^\s+$/u.test(token)) return token;
      wordIndex++;
      const active = wordIndex === currentWord;
      return <span key={index} style={{ color: active ? accent : "#fff", textShadow: active ? `0 0 16px ${accent}99, 2px 2px 4px #000` : "2px 2px 4px #000" }}>{token}</span>;
    })}
  </div>;
};

type SceneRendererProps = {
  scene: Scene;
  themeId: string;
  durationFrames: number;
  hasTransitionIn: boolean;
  hasTransitionOut: boolean;
  captionsEnabled: boolean;
  mediaUrl?: string;
  mediaUrls?: string[];
  assets: AssetCatalogEntry[];
};

const SceneRenderer: React.FC<SceneRendererProps> = ({
  scene,
  themeId,
  durationFrames,
  hasTransitionIn,
  hasTransitionOut,
  captionsEnabled,
  mediaUrl,
  mediaUrls = [],
  assets,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const duration = Math.max(1, durationFrames);
  const palette = studioThemes[themeId] || studioThemes.modern;
  const layout = scene.layoutId;
  const headline = scene.title || stringValue(scene.data.headline || scene.data.name || scene.data.quote);
  const body = stringValue(scene.data.displayText) || (Array.isArray(scene.data.lines) ? scene.data.lines.map(String).join("\n") : stringValue(scene.data.caption || scene.data.description)) || scene.speakerText || "";
  const iconId = iconIds.includes(scene.data.iconId as IconId) ? scene.data.iconId as IconId : undefined;
  const primaryPlacement = scene.assets.find((asset) => asset.role === "primary") || scene.assets[0];
  const image = mediaUrl || mediaPath(scene);
  const objectFit: React.CSSProperties["objectFit"] = (primaryPlacement?.fit || (scene.data.fit === "contain" ? "contain" : "cover")) === "contain" ? "contain" : "cover";
  const videoMuted = primaryPlacement?.mute ?? true;
  const videoStartFrom = primaryPlacement?.trimInMs ? Math.max(0, Math.round(primaryPlacement.trimInMs * fps / 1000)) : undefined;
  const videoEndAt = primaryPlacement?.trimOutMs ? Math.max(1, Math.round(primaryPlacement.trimOutMs * fps / 1000)) : undefined;
  const items = objectItems(scene.data.items || scene.data.features);
  const appear = interpolate(frame, [0, Math.min(18, Math.max(1, duration * 0.18))], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const leave = interpolate(frame, [Math.max(0, duration - 12), duration], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // Avoid double-fading when the outer Sequence already handles crossfade transitions.
  const applyFadeIn = scene.motion.id === "fade" && !hasTransitionIn;
  const applyFadeOut = scene.motion.id === "fade" && !hasTransitionOut;
  const motionOpacity = (applyFadeIn ? appear : 1) * (applyFadeOut ? leave : 1);
  const rise = scene.motion.id === "rise" ? interpolate(frame, [0, 18], [scene.motion.intensity === "strong" ? 68 : 42, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const slide = scene.motion.id === "slide"
    ? interpolate(frame, [0, 18], [scene.motion.intensity === "strong" ? 110 : 50, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const motionProgress = Math.max(0, Math.min(1, frame / duration));
  const imageMotionStrength = scene.motion.intensity === "strong" ? 1.35 : scene.motion.intensity === "subtle" ? 0.72 : 1;
  const imageDirection = Array.from(scene.id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 2 ? 1 : -1;
  const imageScale = 1.08 + motionProgress * (scene.motion.id === "ken-burns" ? 0.11 : 0.07) * imageMotionStrength;
  const imageX = imageDirection * (motionProgress - 0.5) * 28 * imageMotionStrength;
  const imageY = (0.5 - motionProgress) * 20 * imageMotionStrength;
  const staggerReveal = (index: number) => scene.motion.id === "none" ? 1
    : interpolate(frame, [5 + index * 9, 22 + index * 9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const captionStyle: React.CSSProperties = { color: palette.muted, fontSize: 34, lineHeight: 1.42, whiteSpace: "pre-wrap", marginTop: 30 };
  const titleStyle: React.CSSProperties = { color: palette.text, fontSize: scene.type === "hook" ? 84 : scene.type === "features" ? 76 : 66, fontWeight: 750, lineHeight: 1.12, whiteSpace: "pre-wrap", overflowWrap: "anywhere", opacity: staggerReveal(1), transform: `translateY(${(1 - staggerReveal(1)) * 28}px)` };
  const sectionLabel = <div style={{ display: "flex", alignItems: "center", color: palette.accent, marginBottom: 28, opacity: staggerReveal(0) }}><SceneIcon text={`${headline} ${body}`} color={palette.accent} size={36} iconId={iconId} /></div>;
  const title = headline ? <div style={titleStyle}>{headline}</div> : null;
  const textBlock = <div>{sectionLabel}{title}{body && <div style={{ ...captionStyle, opacity: staggerReveal(2), transform: `translateY(${(1 - staggerReveal(2)) * 20}px)` }}>{body}</div>}</div>;
  const renderMedia = (fitOverride?: React.CSSProperties["objectFit"]) => {
    if (!image) {
      const variant = Array.from(scene.id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5;
      return <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: `radial-gradient(circle at ${40 + Math.sin(frame / 28) * 12}% ${30 + Math.cos(frame / 35) * 10}%, ${palette.accent}44, transparent 58%), linear-gradient(145deg, ${palette.surface}, ${palette.background})` }}>
        <SceneGraphics text={`${headline} ${body}`} accent={palette.accent} durationFrames={duration} variant={variant} template={(scene.data.graphicTemplate === "constellation" || scene.data.graphicTemplate === "diagram" ? scene.data.graphicTemplate : "orbit") as GraphicTemplate} iconId={iconId} />
      </div>;
    }
    const fit = fitOverride || objectFit;
    if (scene.type === "video-clip") {
      return <OffthreadVideo src={mediaSource(image)} muted={videoMuted} startFrom={videoStartFrom} endAt={videoEndAt} style={{ width: "100%", height: "100%", objectFit: fit }} />;
    }
    return <Img src={mediaSource(image)} style={{ width: "100%", height: "100%", objectFit: fit, filter: themeId === "classic" ? "saturate(.78) contrast(1.04) brightness(.9) sepia(.12)" : themeId === "cyberpunk" ? "saturate(.86) contrast(1.1) brightness(.84)" : "saturate(.82) contrast(1.06) brightness(.86)", transform: `translate3d(${imageX}px, ${imageY}px, 0) scale(${imageScale})`, willChange: "transform" }} />;
  };
  const panel: React.CSSProperties = { background: palette.surface, border: `1px solid ${palette.border}`, borderRadius: 28, padding: 38, boxSizing: "border-box" };

  let content: React.ReactNode;
  if (scene.type === "image-story" || scene.type === "video-clip") {
    if (layout.endsWith("full")) {
      content = <>{renderMedia()}<div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${palette.background}ef, ${palette.background}80 31%, ${palette.background}30 60%, ${palette.background}ab)` }} /><div style={{ position: "absolute", left: 90, right: 90, top: 170, textShadow: "0 3px 24px #000" }}>{sectionLabel}{title}{body && <div style={{ ...captionStyle, color: palette.text, maxWidth: 780 }}>{body}</div>}</div></>;
    } else if (scene.type === "image-story") {
      const editorial = layout.endsWith("editorial");
      const framed = layout.endsWith("framed");
      content = <div style={{ position: "relative", width: "100%", height: 1710, overflow: "hidden", borderRadius: editorial ? 12 : 30, border: `2px solid ${palette.border}`, boxShadow: "0 28px 90px rgba(0,0,0,.35)" }}>
        {renderMedia()}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,.88), rgba(0,0,0,.53) 31%, transparent 65%, rgba(0,0,0,.22))" }} />
        {framed && <div style={{ position: "absolute", inset: 24, border: `2px solid ${palette.accent}80`, borderRadius: 18, pointerEvents: "none" }} />}
        <div style={{ position: "absolute", left: editorial ? 62 : 54, right: editorial ? 62 : 54, top: 72, textShadow: "0 3px 24px #000" }}>
          {sectionLabel}{title}{body && <div style={{ ...captionStyle, color: palette.text, maxWidth: 760 }}>{body}</div>}
        </div>
      </div>;
    } else if (layout.endsWith("split")) {
      content = <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 36, alignItems: "center", height: "100%" }}><div style={{ height: 780, overflow: "hidden", borderRadius: 28 }}>{renderMedia()}</div>{textBlock}</div>;
    } else if (layout.endsWith("editorial")) {
      content = <div style={{ display: "grid", gridTemplateColumns: ".8fr 1.2fr", gap: 42, alignItems: "center", height: "100%" }}><div style={{ height: 850, overflow: "hidden", borderRadius: 12, border: `1px solid ${palette.border}` }}>{renderMedia()}</div><div style={{ borderTop: `4px solid ${palette.accent}`, paddingTop: 26 }}>{textBlock}</div></div>;
    } else {
      content = <div style={{ ...panel, width: "100%", maxHeight: "86vh" }}>{image && <div style={{ width: "100%", height: layout.endsWith("framed") ? 820 : 720, overflow: "hidden", borderRadius: 18, marginBottom: 32 }}>{renderMedia()}</div>}{textBlock}</div>;
    }
  } else if (scene.type === "comparison") {
    const pair = items.length ? items.slice(0, 2) : [
      { label: stringValue(scene.data.leftLabel || scene.data.oldTitle), text: stringValue(scene.data.leftText || scene.data.oldDesc) },
      { label: stringValue(scene.data.rightLabel || scene.data.newTitle), text: stringValue(scene.data.rightText || scene.data.newDesc) },
    ];
    content = <div style={{ width: "100%", transform: "translateY(-120px)" }}>{textBlock}<div style={{ display: "grid", gridTemplateColumns: layout.endsWith("columns") ? "1fr 1fr" : "1fr", gap: 24, marginTop: 48 }}>{pair.map((item, index) => {
      const reveal = interpolate(motionProgress, index === 0 ? [0.08, 0.23] : [0.38, 0.53], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      const spotlight = index === 0 ? motionProgress >= 0.23 && motionProgress < 0.55 : motionProgress >= 0.55 && motionProgress < 0.88;
      return <div key={index} style={{ ...panel, minHeight: layout.endsWith("columns") ? 360 : 250, padding: 44, borderColor: spotlight ? palette.accent : palette.border, background: spotlight ? `linear-gradient(145deg, ${palette.surface}, ${palette.accent}22)` : palette.surface, boxShadow: spotlight ? `0 0 38px ${palette.accent}35` : undefined, opacity: reveal, transform: `translateY(${(1 - reveal) * 90}px)` }}><SceneIcon text={stringValue(item.label || item.title)} color={palette.accent} size={70} index={index} /><div style={{ color: palette.accent, fontSize: 36, fontWeight: 700, marginTop: 18 }}>{stringValue(item.label || item.title)}</div><div style={{ ...captionStyle, color: palette.text, fontSize: 34, marginTop: 18 }}>{stringValue(item.text || item.description)}</div></div>;
    })}</div><div style={{ height: 6, marginTop: 38, borderRadius: 6, background: `${palette.accent}35`, overflow: "hidden" }}><div style={{ width: `${motionProgress * 100}%`, height: "100%", background: palette.accent }} /></div></div>;
  } else if (scene.type === "features") {
    const features = items.length ? items : objectItems(scene.data.features);
    content = <div style={{ width: "100%", transform: "translateY(-175px)" }}>
      <div>{sectionLabel}{title}{body && <div style={{ ...captionStyle, fontSize: 40, color: palette.text, marginTop: 24 }}>{body}</div>}</div>
      <div style={{ display: "grid", gridTemplateColumns: layout.endsWith("cards") ? "1fr 1fr" : "1fr", gap: 24, marginTop: 44 }}>{features.slice(0, 4).map((item, index) => {
      const reveal = staggerReveal(index);
      const focused = layout.endsWith("focus") && index !== Math.min(features.length - 1, Math.floor(frame / Math.max(1, Math.floor(duration / Math.max(1, features.length)))));
      const activeCard = index === Math.min(features.length - 1, Math.floor(motionProgress * features.length));
      return <div key={index} style={{ ...panel, padding: 42, display: "flex", gap: 28, alignItems: "center", borderColor: activeCard ? palette.accent : palette.border, boxShadow: activeCard ? `0 0 30px ${palette.accent}25` : undefined, opacity: reveal * (focused ? 0.52 : 1), transform: `translateY(${(1 - reveal) * 28}px)` }}><SceneIcon text={stringValue(item.title || item.label)} color={palette.accent} size={68} index={index} /><div><div style={{ color: palette.text, fontSize: 42, fontWeight: 700, lineHeight: 1.18 }}>{stringValue(item.title || item.label)}</div><div style={{ ...captionStyle, fontSize: 31, marginTop: 10 }}>{stringValue(item.text || item.description || item.desc)}</div></div></div>;
    })}</div></div>;
  } else if (scene.type === "gallery") {
    const dataImages = Array.isArray(scene.data.imageUrls) ? scene.data.imageUrls.filter((value): value is string => typeof value === "string") : [];
    const images = (dataImages.length ? dataImages : mediaUrls).slice(0, 4);
    const columns = layout.endsWith("sequence") ? Math.max(1, images.length) : layout.endsWith("stack") ? 1 : 2;
    const rows = layout.endsWith("stack") ? Math.max(1, images.length) : layout.endsWith("sequence") ? 1 : 2;
    content = <>{textBlock}<div style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, gap: 18, height: layout.endsWith("sequence") ? 620 : 900, marginTop: 34 }}>{images.map((src, index) => {
      const reveal = staggerReveal(index);
      const fit = scene.assets[index]?.fit || "cover";
      return <div key={index} style={{ overflow: "hidden", borderRadius: 20, border: `1px solid ${palette.border}`, opacity: reveal, transform: `translateY(${(1 - reveal) * 24}px)` }}><Img src={src.startsWith("http") ? src : staticFile(src)} style={{ width: "100%", height: "100%", objectFit: fit }} /></div>;
    })}</div></>;
  } else if (scene.type === "outro") {
    const actions = <div style={{ marginTop: 72, maxWidth: 850, marginLeft: "auto", marginRight: "auto" }}><SubscribeBellCta frame={frame} duration={duration} palette={palette} /></div>;
    const outroText = <>{title}{actions}</>;
    content = layout.endsWith("minimal") ? <div style={{ textAlign: "center", width: "100%" }}>{outroText}</div> : layout.endsWith("brand") ? <div style={{ ...panel, textAlign: "left", padding: 64, borderLeft: `10px solid ${palette.accent}`, background: `linear-gradient(110deg, ${palette.surface}, ${palette.background})` }}>{outroText}</div> : <div style={{ ...panel, textAlign: "center", padding: 64 }}>{outroText}</div>;
  } else if (scene.type === "hook" && layout.endsWith("full")) {
    content = <>{renderMedia()}<div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${palette.background}ed, ${palette.background}80 34%, ${palette.background}30 62%, ${palette.background}a8)` }} /><div style={{ position: "absolute", left: 90, right: 90, top: 190, textShadow: "0 3px 24px #000" }}>{title}{body && <div style={{ ...captionStyle, color: palette.text, maxWidth: 780 }}>{body}</div>}</div></>;
  } else if (scene.type === "hook" && layout.endsWith("split")) {
    content = <div style={{ display: "grid", gridTemplateColumns: "1.12fr .88fr", gap: 34, alignItems: "center" }}><div>{sectionLabel}{title}{body && <div style={captionStyle}>{body}</div>}</div><div style={{ height: 760, overflow: "hidden", borderRadius: 30, border: `1px solid ${palette.border}` }}>{renderMedia()}</div></div>;
  } else if (scene.type === "hook" && layout.endsWith("hero")) {
    content = <div style={{ ...panel, padding: 54, background: `linear-gradient(145deg, ${palette.surface}, ${palette.background})` }}>{sectionLabel}{title}{body && <div style={captionStyle}>{body}</div>}</div>;
  } else if (scene.type === "text-story") {
    const mainText = (headline || body).trim();
    const supportingText = headline && body && headline.trim() !== body.trim() ? body.trim() : "";
    const words = mainText.split(/\s+/).filter(Boolean);
    const mainSize = words.length > 24 ? 49 : words.length > 14 ? 58 : 74;
    const isEmphasis = layout.endsWith("emphasis");
    const isStack = layout.endsWith("stack");
    const textAlign = isStack || isEmphasis ? "left" : "center";
    const ornament = <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
      <div style={{ position: "absolute", width: 920, height: 920, left: isStack ? 440 : -360, top: -230, borderRadius: "50%", background: `radial-gradient(circle, ${palette.accent}28 0%, ${palette.accent}0a 38%, transparent 68%)` }} />
      <div style={{ position: "absolute", width: 850, height: 850, right: -480, bottom: -370, borderRadius: "50%", border: `2px solid ${palette.accent}3d`, boxShadow: `0 0 0 90px ${palette.accent}0b, 0 0 0 220px ${palette.accent}07` }} />
      <div style={{ position: "absolute", top: 180, right: 100, color: palette.accent, opacity: .12, fontSize: 440, fontWeight: 800, lineHeight: 1 }}>”</div>
    </div>;
    content = <>{ornament}<div style={{ position: "relative", maxWidth: 860, width: "100%", margin: isStack || isEmphasis ? "0" : "0 auto", textAlign,
      borderLeft: isEmphasis ? `9px solid ${palette.accent}` : undefined, paddingLeft: isEmphasis ? 42 : 0 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: textAlign === "center" ? "center" : "flex-start", gap: 18, marginBottom: 34 }}>
        <SceneIcon text={`${headline} ${body}`} color={palette.accent} size={48} />
        <span style={{ width: 44, height: 3, background: palette.accent }} />
      </div>
      <div style={{ color: palette.text, fontSize: mainSize, lineHeight: 1.18, fontWeight: 760, letterSpacing: -1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere", textShadow: "0 8px 42px rgba(0,0,0,.3)", opacity: staggerReveal(1), transform: `translateY(${(1 - staggerReveal(1)) * 30}px)` }}>{mainText}</div>
      {supportingText && <div style={{ color: palette.muted, fontSize: 32, lineHeight: 1.42, marginTop: 32, whiteSpace: "pre-wrap", opacity: staggerReveal(2), transform: `translateY(${(1 - staggerReveal(2)) * 20}px)` }}>{supportingText}</div>}
      <div style={{ width: 95 + Math.sin(frame / 19) * 20, height: 5, background: palette.accent, borderRadius: 6, marginTop: 42, marginLeft: textAlign === "center" ? "auto" : 0, marginRight: textAlign === "center" ? "auto" : 0 }} />
    </div></>;
  } else {
    const lines = body ? body.split("\n") : [];
    const staggeredBody = scene.motion.id === "stagger" && lines.length > 1
      ? <div style={captionStyle}>{lines.map((line, index) => {
          const reveal = staggerReveal(index);
          return <div key={index} style={{ opacity: reveal, transform: `translateY(${(1 - reveal) * 20}px)` }}>{line || "\u00a0"}</div>;
        })}</div>
      : (body ? <div style={captionStyle}>{body}</div> : null);
    content = layout.endsWith("emphasis")
      ? <div style={{ borderLeft: `8px solid ${palette.accent}`, paddingLeft: 34 }}>{sectionLabel}{title}{staggeredBody}</div>
      : layout.endsWith("stack")
        ? <div style={{ maxWidth: 830 }}>{sectionLabel}{title}{staggeredBody}</div>
        : <div style={{ textAlign: "center" }}>{sectionLabel}{title}<div style={{ maxWidth: 820, marginLeft: "auto", marginRight: "auto" }}>{staggeredBody}</div></div>;
  }

  const counter = scene.data.numberCounter;
  if (scene.type === "text-story" && scene.data.visualMode === "graphics" && typeof counter === "object" && counter !== null && !Array.isArray(counter)) {
    const stat = counter as Record<string, unknown>;
    const target = stat.value;
    if (typeof target === "number" && Number.isSafeInteger(target) && target >= 0 && target <= 999999999) {
      const start = Math.min(12, duration * 0.08);
      const finish = Math.max(start + 1, duration * 0.67);
      const progress = Math.max(0, Math.min(1, (frame - start) / (finish - start)));
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = progress >= 1 ? target : Math.floor(target * eased);
      const pulse = 1 + 0.012 * Math.sin(frame / 16);
      content = <div style={{ width: "100%", textAlign: "center", position: "relative" }}>
        {sectionLabel}
        <div style={{ color: palette.muted, fontSize: 39, lineHeight: 1.3, marginTop: 28 }}>{typeof stat.label === "string" ? stat.label : headline}</div>
        <div style={{ color: palette.accent, fontSize: target >= 1000000 ? 145 : 185, fontWeight: 850, lineHeight: 1.15, fontVariantNumeric: "tabular-nums", letterSpacing: -7, textShadow: `0 0 ${28 + 12 * Math.sin(frame / 20)}px ${palette.accent}55`, transform: `scale(${pulse})`, marginTop: 38 }}>
          {value.toLocaleString("vi-VN")}{typeof stat.suffix === "string" ? stat.suffix : ""}
        </div>
        <div style={{ width: "74%", height: 8, borderRadius: 8, background: `${palette.accent}30`, margin: "48px auto 0", overflow: "hidden" }}><div style={{ width: `${Math.max(2, eased * 100)}%`, height: "100%", background: palette.accent }} /></div>
        {body && <div style={{ color: palette.text, fontSize: 38, lineHeight: 1.3, marginTop: 56 }}>{body}</div>}
      </div>;
    }
  }

  const isHeroImage = (scene.type === "image-story" || scene.type === "video-clip" || scene.type === "hook") && layout.endsWith("full");
  const scenePadding = isHeroImage ? 0 : scene.type === "image-story" ? 44 : 104;
  return <AbsoluteFill style={{ justifyContent: isHeroImage ? "flex-end" : "center", padding: scenePadding, boxSizing: "border-box", color: palette.text, opacity: motionOpacity, transform: `translate(${slide}px, ${rise}px)`, background: palette.background, fontFamily: "Arial, sans-serif", overflow: "hidden" }}>
    {!isHeroImage && !image && <SceneGraphics text={`${headline} ${body}`} accent={palette.accent} durationFrames={duration} variant={Array.from(scene.id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5} template={(["orbit", "constellation", "diagram"].includes(String(scene.data.graphicTemplate)) ? scene.data.graphicTemplate : "orbit") as GraphicTemplate} iconId={iconId} />}
    {!isHeroImage && <div style={{ position: "absolute", left: 104, right: 104, top: 72, height: 8, borderRadius: 8, background: palette.accent, opacity: 0.8 }} />}
    {content}
    {scene.layers?.length ? <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}><SceneLayers layers={scene.layers} assets={assets} /></div> : null}
  </AbsoluteFill>;
};

export const VideoStudioComposition: React.FC<{ plan: VideoPlan; assets?: AssetCatalogEntry[] }> = ({ plan, assets = [] }) => {
  const timeline = useMemo(() => compileTimeline(plan), [plan]);
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const assetById = useMemo(() => new Map(assets.map((asset) => [asset.id, asset])), [assets]);
  const active = timeline.scenes.map((compiled, index) => ({ compiled, scene: plan.scenes[index], index })).filter(({ compiled }) => frame >= compiled.startFrame && frame < compiled.endFrame);
  const resolveAudio = (track: NonNullable<VideoPlan["audio"]["voice"]> | NonNullable<VideoPlan["audio"]["music"]> | null) => track ? assetById.get(track.assetId) : undefined;
  const voiceAsset = resolveAudio(plan.audio.voice);
  const musicAsset = resolveAudio(plan.audio.music);
  const voiceStartFrame = plan.audio.voice ? Math.round(plan.audio.voice.startMs * fps / 1000) : 0;
  const voiceEndFrame = plan.audio.voice?.trimOutMs ? voiceStartFrame + Math.max(1, Math.round((plan.audio.voice.trimOutMs - plan.audio.voice.trimInMs) * fps / 1000)) : timeline.durationInFrames;
  const musicStartFrame = plan.audio.music ? Math.round(plan.audio.music.startMs * fps / 1000) : 0;
  const musicEndFrame = plan.audio.music?.trimOutMs ? musicStartFrame + Math.max(1, Math.round((plan.audio.music.trimOutMs - plan.audio.music.trimInMs) * fps / 1000)) : timeline.durationInFrames;
  const outroIsPlaying = active.some(({ scene }) => scene.type === "outro");
  const activeCaption = plan.captions.enabled && !outroIsPlaying ? plan.captions.segments.find((caption) => {
    const start = Math.round((caption.startMs + plan.captions.offsetMs) * fps / 1000);
    const end = Math.round((caption.endMs + plan.captions.offsetMs) * fps / 1000);
    return frame >= start && frame < end;
  }) : undefined;
  return <AbsoluteFill style={{ backgroundColor: studioThemes[plan.themeId]?.background || studioThemes.modern.background }}>
    {plan.audio.voice && voiceAsset?.status === "ready" && <Sequence from={voiceStartFrame} durationInFrames={Math.max(1, Math.min(timeline.durationInFrames - voiceStartFrame, voiceEndFrame - voiceStartFrame))} layout="none"><Audio src={voiceAsset.url} startFrom={Math.round(plan.audio.voice.trimInMs * fps / 1000)} endAt={plan.audio.voice.trimOutMs ? Math.round(plan.audio.voice.trimOutMs * fps / 1000) : undefined} volume={plan.audio.voice.gain} /></Sequence>}
    {plan.audio.music && musicAsset?.status === "ready" && <Sequence from={musicStartFrame} durationInFrames={Math.max(1, Math.min(timeline.durationInFrames - musicStartFrame, musicEndFrame - musicStartFrame))} layout="none"><Audio src={musicAsset.url} startFrom={Math.round(plan.audio.music.trimInMs * fps / 1000)} endAt={plan.audio.music.trimOutMs ? Math.round(plan.audio.music.trimOutMs * fps / 1000) : undefined} loop={plan.audio.music.loop} volume={(localFrame) => {
      const globalFrame = musicStartFrame + localFrame;
      const fadeInFrames = Math.max(0, Math.round(plan.audio.music!.fadeInMs * fps / 1000));
      const fadeOutFrames = Math.max(0, Math.round(plan.audio.music!.fadeOutMs * fps / 1000));
      const fadeIn = fadeInFrames ? Math.min(1, localFrame / fadeInFrames) : 1;
      const remaining = musicEndFrame - globalFrame;
      const fadeOut = fadeOutFrames ? Math.min(1, remaining / fadeOutFrames) : 1;
      const speaking = plan.audio.music!.ducking && plan.captions.segments.some((caption) => globalFrame >= Math.round((caption.startMs + plan.captions.offsetMs) * fps / 1000) && globalFrame < Math.round((caption.endMs + plan.captions.offsetMs) * fps / 1000));
      return Math.max(0, Math.min(1, plan.audio.music!.gain * fadeIn * fadeOut * (speaking ? 0.4 : 1)));
    }} /></Sequence>}
    {plan.scenes.map((scene, index) => {
      const sfxId = stringValue(scene.data.sfxAssetId);
      const asset = assetById.get(sfxId);
      if (!asset || asset.type !== "audio" || asset.status !== "ready" || !/^sfx-/i.test(asset.originalFilename || "")) return null;
      const start = timeline.scenes[index].startFrame + 4;
      const maxFrames = Math.round(2.5 * fps);
      const assetFrames = asset.durationMs ? Math.round(asset.durationMs * fps / 1000) : maxFrames;
      const length = Math.min(maxFrames, assetFrames, timeline.scenes[index].endFrame - start, timeline.durationInFrames - start);
      return length > 0 ? <Sequence key={`sfx-${scene.id}`} from={start} durationInFrames={length} layout="none"><Audio src={asset.url} volume={0.24} /></Sequence> : null;
    })}
    {active.map(({ compiled, scene, index }) => {
      const inProgress = compiled.transitionInFrames > 0 ? (frame - compiled.startFrame) / compiled.transitionInFrames : 1;
      const outProgress = compiled.transitionOutFrames > 0 ? (compiled.endFrame - frame) / compiled.transitionOutFrames : 1;
      const ease = (value: number) => { const clamped = Math.max(0, Math.min(1, value)); return clamped * clamped * (3 - 2 * clamped); };
      const entering = ease(inProgress);
      const leaving = ease(outProgress);
      const transition = scene.transitionIn.id;
      const nextTransition = plan.scenes[index + 1]?.transitionIn.id;
      const enteringMask = transition === "wipe" || transition === "iris";
      const leavingMask = nextTransition === "wipe" || nextTransition === "iris";
      const opacity = Math.min(enteringMask ? 1 : entering, leavingMask ? 1 : leaving);
      const slideOffset = scene.transitionIn.id === "slide-left" ? (1 - entering) * width : scene.transitionIn.id === "slide-right" ? (entering - 1) * width : 0;
      const progress = entering;
      const clipPath = transition === "wipe" ? `inset(0 ${100 * (1 - progress)}% 0 0)` : transition === "iris" ? `circle(${progress * 85}% at 50% 50%)` : undefined;
      const zoom = transition === "zoom" ? 1.09 - .09 * progress : 1;
      const flip = transition === "flip-3d" ? (1 - progress) * 48 : 0;
      const primary = scene.assets.find((asset) => asset.role === "primary") || scene.assets[0];
      const mediaUrl = primary ? assetById.get(primary.assetId)?.url : undefined;
      const mediaUrls = scene.assets.map((placement) => assetById.get(placement.assetId)?.url).filter((url): url is string => !!url);
      return <Sequence key={scene.id} from={compiled.startFrame} durationInFrames={compiled.durationFrames} layout="none">
        <div style={{ position: "absolute", inset: 0, opacity, clipPath, transform: `perspective(1400px) translateX(${slideOffset}px) rotateY(${flip}deg) scale(${zoom})`, transformOrigin: "50% 50%", backfaceVisibility: "hidden" }}><SceneRenderer scene={scene} themeId={plan.themeId} durationFrames={compiled.durationFrames} hasTransitionIn={compiled.transitionInFrames > 0} hasTransitionOut={compiled.transitionOutFrames > 0} captionsEnabled={plan.captions.enabled} mediaUrl={mediaUrl} mediaUrls={mediaUrls} assets={assets} /></div>
      </Sequence>;
    })}
    {activeCaption && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 640, zIndex: 99, pointerEvents: "none", background: "linear-gradient(0deg, rgba(0,0,0,.82), rgba(0,0,0,.5) 43%, transparent)" }} />}
    {activeCaption && <div style={{ position: "absolute", left: 96, right: 96, bottom: 240, zIndex: 100, display: "flex", justifyContent: "center", pointerEvents: "none" }}><ActiveCaption caption={activeCaption} frame={frame} fps={fps} offsetMs={plan.captions.offsetMs} accent={(studioThemes[plan.themeId] || studioThemes.modern).accent} /></div>}
  </AbsoluteFill>;
};
