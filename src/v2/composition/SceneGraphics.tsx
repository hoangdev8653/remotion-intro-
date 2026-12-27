import React from "react";
import { Anchor, BookOpen, Compass, Crown, Flag, Map, ScrollText, Shield, Ship, Sparkles, Swords, Target, Waves, type LucideIcon } from "lucide-react";
import { interpolate, useCurrentFrame } from "remotion";
import { Circle, Star, Triangle } from "@remotion/shapes";

export type GraphicTemplate = "orbit" | "constellation" | "diagram";
export const iconIds = ["ship", "waves", "anchor", "swords", "crown", "shield", "map", "target", "compass", "book", "scroll", "flag", "sparkles"] as const;
export type IconId = typeof iconIds[number];
const iconComponents: Record<IconId, LucideIcon> = { ship: Ship, waves: Waves, anchor: Anchor, swords: Swords, crown: Crown, shield: Shield, map: Map, target: Target, compass: Compass, book: BookOpen, scroll: ScrollText, flag: Flag, sparkles: Sparkles };

const iconRules: Array<[RegExp, LucideIcon]> = [
  [/thuyền|tàu|hạm|ship/i, Ship], [/sông|nước|sóng|bạch đằng/i, Waves],
  [/cọc|neo/i, Anchor], [/trận|đánh|chiến|quân/i, Swords],
  [/vua|vương|triều/i, Crown], [/phòng|giữ|bảo vệ/i, Shield],
  [/địa|bản đồ|vùng/i, Map], [/kế|chiến lược|chuẩn bị/i, Target],
  [/hướng|hành trình/i, Compass], [/sử|câu chuyện|ký ức/i, BookOpen],
  [/lệnh|văn bản/i, ScrollText], [/thắng|kết quả/i, Flag],
];

export const iconForText = (value: string, fallback = 0): LucideIcon =>
  iconRules.find(([pattern]) => pattern.test(value))?.[1] || [Sparkles, Compass, Shield, Target][fallback % 4];

export const SceneIcon: React.FC<{ text: string; color: string; size?: number; index?: number; iconId?: IconId }> = ({ text, color, size = 72, index = 0, iconId }) => {
  const Icon = iconId ? iconComponents[iconId] : iconForText(text, index);
  return <Icon size={size} color={color} strokeWidth={1.6} />;
};

/** Decorative graphics are deterministic per frame so Player and render match. */
export const SceneGraphics: React.FC<{ text: string; accent: string; durationFrames: number; variant: number; template?: GraphicTemplate; iconId?: IconId }> = ({ text, accent, durationFrames, variant, template = "orbit", iconId }) => {
  const frame = useCurrentFrame();
  const progress = frame / Math.max(1, durationFrames);
  const enter = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  const Icon = iconId ? iconComponents[iconId] : iconForText(text, variant);
  const orbit = frame * (variant % 2 ? -0.28 : 0.28);
  const bands = Array.from({ length: 5 }, (_, index) => index);
  if (template === "constellation") return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", background: `radial-gradient(ellipse at 75% 30%, ${accent}28, transparent 52%)` }}>
    {Array.from({ length: 19 }, (_, index) => {
      const x = (index * 337 + variant * 83) % 1080;
      const y = (index * 571 + variant * 137) % 1920;
      const size = 7 + index % 5 * 4;
      return <div key={index} style={{ position: "absolute", left: x, top: y, opacity: .1 + .16 * (1 + Math.sin(frame / 23 + index)) / 2, transform: `translateY(${Math.sin(frame / 31 + index) * 12}px) rotate(${frame * .15}deg)` }}><Star points={5} innerRadius={size / 2} outerRadius={size} fill={accent} /></div>;
    })}
    <div style={{ position: "absolute", right: -230, top: 230, opacity: .18, transform: `rotate(${frame * .05}deg) scale(${.88 + .06 * Math.sin(frame / 30)})` }}><Star points={8} innerRadius={220} outerRadius={390} fill="transparent" stroke={accent} strokeWidth={2} /></div>
    <div style={{ position: "absolute", left: 80, top: 210, width: 700, height: 420, borderTop: `2px solid ${accent}33`, transform: "rotate(-12deg)" }} />
  </div>;
  if (template === "diagram") return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", background: `linear-gradient(155deg, ${accent}0b, transparent 40%, ${accent}16)` }}>
    {Array.from({ length: 4 }, (_, index) => <React.Fragment key={index}>
      <div style={{ position: "absolute", right: 90 + index * 110, top: 170 + index * 170, opacity: .1 + enter * .14, transform: `scale(${.8 + enter * .2})` }}><Circle radius={65 + index * 24} fill="transparent" stroke={accent} strokeWidth={2} /></div>
      <div style={{ position: "absolute", left: 40 + index * 125, bottom: 170 + index * 40, opacity: .13, transform: `translateX(${Math.sin(frame / 21 + index) * 16}px) rotate(-27deg)` }}><Triangle length={60 + index * 14} direction="right" fill={accent} /></div>
    </React.Fragment>)}
    <div style={{ position: "absolute", right: 110, top: 120, width: 700, height: 880, borderLeft: `2px dashed ${accent}45`, borderBottom: `2px dashed ${accent}45`, transform: "rotate(18deg)", opacity: .28 }} />
  </div>;
  return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
    <div style={{ position: "absolute", inset: -220, opacity: .6, background: `radial-gradient(circle at ${30 + Math.sin(progress * 4) * 13}% ${28 + Math.cos(progress * 3) * 9}%, ${accent}32, transparent 44%), linear-gradient(${125 + variant * 16}deg, transparent 28%, ${accent}0d 49%, transparent 72%)` }} />
    <div style={{ position: "absolute", width: 750, height: 750, right: -240, top: 80, border: `2px solid ${accent}45`, borderRadius: "50%", transform: `rotate(${orbit}deg) scale(${.8 + enter * .2})`, opacity: .22 + enter * .3 }}>
      <div style={{ position: "absolute", inset: 80, border: `2px dashed ${accent}80`, borderRadius: "50%" }} />
      <div style={{ position: "absolute", left: 365, top: -16, width: 32, height: 32, borderRadius: "50%", background: accent, boxShadow: `0 0 35px ${accent}` }} />
    </div>
    <div style={{ position: "absolute", right: 24, top: 280, opacity: .11 + .11 * Math.sin(progress * Math.PI), transform: `translateY(${Math.sin(frame / 31) * 24}px) rotate(${-8 + orbit * .18}deg)` }}><Icon size={490} strokeWidth={.9} color={accent} /></div>
    {bands.map((index) => <div key={index} style={{ position: "absolute", left: -160, bottom: 105 + index * 52, width: 530 + index * 92, height: 2, background: `linear-gradient(90deg, transparent, ${accent}55, transparent)`, transform: `translateX(${(progress * 80 + index * 41) % 180}px) rotate(-13deg)`, opacity: .12 + index * .035 }} />)}
  </div>;
};
