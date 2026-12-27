import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
  Img,
  staticFile,
} from "remotion";
import { themes, ThemeName } from "../styles/themes";
import { VintageFilmOverlay, Perspective3D } from "../components/EffectsLibrary";
import { FloatingParticles } from "../components/FloatingParticles";

interface FeatureItem {
  title: string;
  desc: string;
  icon?: string;
  imageUrl?: string;
}

interface Props {
  durationInFrames?: number;
  data?: {
    label?: string;
    title?: string;
    desc?: string;
    imageUrl?: string;
    features?: FeatureItem[];
  };
  theme?: ThemeName;
}

export const SceneFeatures: React.FC<Props> = ({ 
  data, 
  durationInFrames = 210,
  theme = "patriotic"
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelText = (data?.label ?? "📊 BƯỚC NGOẶT ĐIỆN BIÊN").replace(/[—–-]/g, "").trim();
  const titleText = data?.title ?? "NHỮNG CON SỐ KỲ TÍCH";
  const imageUrl = data?.imageUrl;
  const featuresList = data?.features ?? [
    { title: "30 NGÀY", desc: "Kéo pháo ra chuẩn bị lại", icon: "⏱️" },
    { title: "100%", desc: "Đổi sang Đánh chắc tiến chắc", icon: "⚡" },
    { title: "1954", desc: "Chiến thắng chấn động địa cầu", icon: "🎖️" },
  ];

  const t = themes[theme] || themes.patriotic;

  const entryOpacity = interpolate(frame, [0, 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitOpacity = interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const combinedOpacity = entryOpacity * exitOpacity;

  // Active Pan-and-Scan Camera Motion
  const kenBurnsScale = interpolate(frame, [0, durationInFrames], [1.05, 1.25], { extrapolateRight: "clamp" });
  const kenBurnsY = Math.sin(frame * 0.04) * 16;
  const kenBurnsX = Math.cos(frame * 0.03) * 14;

  const rayRotation = (frame * 0.2) % 360;
  const scannerY = Math.sin(frame * 0.045) * 45 + 50;

  return (
    <AbsoluteFill style={{ opacity: combinedOpacity, backgroundColor: "#0b0002" }}>
      {/* 1. FULL BACKGROUND IMAGE WITH ACTIVE DYNAMIC CAMERA MOTION */}
      {imageUrl ? (
        <AbsoluteFill style={{ overflow: "hidden", zIndex: 0 }}>
          <Img
            src={staticFile(imageUrl)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${kenBurnsScale}) translate(${kenBurnsX}px, ${kenBurnsY}px)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(to bottom, rgba(15,0,3,0.92) 0%, rgba(15,0,3,0.4) 30%, transparent 55%, rgba(15,0,3,0.7) 75%, rgba(15,0,3,0.96) 100%)",
            }}
          />
        </AbsoluteFill>
      ) : (
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 40%, #3a0006 0%, #120002 70%, #030001 100%)", zIndex: 0 }} />
      )}

      <FloatingParticles theme={theme} count={30} />
      <VintageFilmOverlay theme={theme} />

      {/* Sunburst Rays Rotating Background */}
      <div
        style={{
          position: "absolute",
          top: "40%",
          left: "50%",
          width: 950,
          height: 950,
          transform: `translate(-50%, -50%) rotate(${rayRotation}deg)`,
          background: "conic-gradient(from 0deg, rgba(255, 205, 0, 0.05) 0deg 20deg, transparent 20deg 40deg)",
          borderRadius: "50%",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      {/* Top Header Label */}
      <div style={{ position: "absolute", top: 240, left: 40, right: 40, display: "flex", justifyContent: "center", zIndex: 10 }}>
        <span style={{ color: "#ffcd00", letterSpacing: 3, fontSize: 26, fontWeight: 900, fontFamily: t.fontFamily, background: "rgba(218, 37, 29, 0.9)", border: "2px solid #ffcd00", padding: "8px 24px", borderRadius: 30, boxShadow: "0 0 30px rgba(255, 205, 0, 0.4)", textTransform: "uppercase" }}>
          ⭐ {labelText} ⭐
        </span>
      </div>

      {/* Section Title placed nicely with flexible max height */}
      <div style={{ position: "absolute", top: 315, left: 30, right: 30, display: "flex", justifyContent: "center", zIndex: 10 }}>
        <div style={{ fontSize: 38, fontWeight: 900, color: "#ffffff", letterSpacing: 1.5, fontFamily: t.fontFamily, textAlign: "center", textTransform: "uppercase", textShadow: "0 4px 25px rgba(0,0,0,0.9)", lineHeight: 1.25 }}>
          {titleText}
        </div>
      </div>

      {/* 3 Metric Cards centered vertically starting at top: 460px */}
      <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", boxSizing: "border-box", paddingTop: 460 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, width: "88%", boxSizing: "border-box" }}>
          {featuresList.slice(0, 3).map((feat, index) => {
            const stepFrames = Math.floor((durationInFrames - 40) / 3);
            const cardStartFrame = 10 + index * stepFrames;
            const progress = spring({ frame: frame - cardStartFrame, fps, config: { damping: 15, stiffness: 90 } });
            const cardX = interpolate(progress, [0, 1], [-90, 0]);
            const opacity = interpolate(progress, [0, 1], [0, 1]);

            const isActive = frame >= cardStartFrame && (index === featuresList.length - 1 || frame < 10 + (index + 1) * stepFrames);
            const cardScale = isActive ? 1.03 : 0.98;
            const cardBg = isActive ? "rgba(45, 5, 10, 0.65)" : "rgba(15, 0, 3, 0.4)";
            const cardBorder = isActive ? "2.5px solid #ffcd00" : "1.5px solid rgba(255, 205, 0, 0.35)";
            const cardShadow = isActive ? "0 15px 40px rgba(0, 0, 0, 0.9), 0 0 30px rgba(255, 205, 0, 0.4)" : "0 8px 20px rgba(0, 0, 0, 0.6)";

            return (
              <div
                key={index}
                style={{
                  opacity,
                  transform: `translateX(${cardX}px) scale(${cardScale})`,
                  width: "100%",
                  padding: "18px 24px",
                  borderRadius: 20,
                  background: cardBg,
                  backdropFilter: "blur(14px)",
                  border: cardBorder,
                  boxShadow: cardShadow,
                  display: "flex",
                  alignItems: "center",
                  gap: 20,
                  boxSizing: "border-box",
                }}
              >
                <div style={{ width: 72, height: 72, borderRadius: "50%", background: "rgba(218, 37, 29, 0.5)", border: "2px solid #ffcd00", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, flexShrink: 0 }}>
                  {feat.icon || "🎖️"}
                </div>
                <div style={{ display: "flex", flexDirection: "column", flex: 1, textAlign: "left" }}>
                  <div style={{ fontWeight: 900, fontSize: 40, color: "#ffcd00", fontFamily: t.fontFamily, letterSpacing: 1, lineHeight: 1.15, textShadow: "0 0 15px rgba(255,205,0,0.5)" }}>
                    {feat.title}
                  </div>
                  <div style={{ color: "#ffffff", fontSize: 26, fontWeight: 700, fontFamily: t.fontFamily, lineHeight: 1.3, marginTop: 4 }}>
                    {feat.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

    </AbsoluteFill>
  );
};
