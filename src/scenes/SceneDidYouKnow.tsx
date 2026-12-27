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
import { VintageFilmOverlay } from "../components/EffectsLibrary";
import { FloatingParticles } from "../components/FloatingParticles";

interface Props {
  durationInFrames?: number;
  data?: {
    label?: string;
    fact?: string;
    desc?: string;
    imageUrl?: string;
  };
  theme?: ThemeName;
}

export const SceneDidYouKnow: React.FC<Props> = ({
  data,
  durationInFrames = 210,
  theme = "patriotic",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelText = (data?.label ?? "THÔNG ĐIỆP Ý NGHĨA").replace(/[—–-]/g, "").trim();
  const factText = data?.fact || data?.desc || "Đằng sau hòa bình hôm nay là máu và nước mắt của bao thế hệ đi trước. Hãy luôn trân trọng từng phút giây bình yên ta đang có.";
  const imageUrl = data?.imageUrl;

  const t = themes[theme] || themes.patriotic;

  const entryOpacity = interpolate(frame, [0, 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitOpacity = interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const combinedOpacity = entryOpacity * exitOpacity;

  const cardProgress = spring({ frame: frame - 12, fps, config: { damping: 15, stiffness: 90 } });
  const cardScale = interpolate(cardProgress, [0, 1], [0.92, 1]);
  const cardOpacity = interpolate(cardProgress, [0, 1], [0, 1]);

  const kenBurnsScale = interpolate(frame, [0, durationInFrames], [1.05, 1.25], { extrapolateRight: "clamp" });
  const kenBurnsY = Math.sin(frame * 0.04) * 16;
  const kenBurnsX = Math.cos(frame * 0.03) * 14;

  const rayRotation = (frame * 0.2) % 360;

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
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 40%, #1c0507 0%, #0c0203 70%, #030001 100%)", zIndex: 0 }} />
      )}

      <FloatingParticles theme={theme} count={30} />
      <VintageFilmOverlay theme={theme} />

      {/* Rotating Sunburst Rays Ambient Overlay */}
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

      {/* Top Header Badge */}
      <div
        style={{
          position: "absolute",
          top: 260,
          left: 40,
          right: 40,
          display: "flex",
          justifyContent: "center",
          zIndex: 10,
        }}
      >
        <span
          style={{
            color: "#ffcd00",
            letterSpacing: 4,
            fontSize: 28,
            fontWeight: 900,
            fontFamily: t.fontFamily,
            background: "rgba(218, 37, 29, 0.85)",
            border: "2px solid #ffcd00",
            padding: "10px 30px",
            borderRadius: 30,
            boxShadow: "0 0 30px rgba(255, 205, 0, 0.4)",
            textTransform: "uppercase",
          }}
        >
          💡 {labelText} 💡
        </span>
      </div>

      {/* Compact Translucent Glassmorphism Content Card fit-to-text at Center (top: 480px) */}
      <div
        style={{
          position: "absolute",
          top: 480,
          left: 40,
          right: 40,
          opacity: cardOpacity,
          transform: `scale(${cardScale})`,
          background: "rgba(15, 0, 3, 0.45)",
          backdropFilter: "blur(14px)",
          border: "2px solid rgba(255, 205, 0, 0.5)",
          borderRadius: 24,
          padding: "32px 28px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 16,
          zIndex: 10,
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.85), 0 0 25px rgba(255, 205, 0, 0.25)",
        }}
      >
        <div style={{ fontSize: 44 }}>💡</div>
        <p
          style={{
            fontSize: 36,
            lineHeight: 1.5,
            fontWeight: 700,
            color: "#ffffff",
            fontFamily: t.fontFamily,
            textAlign: "center",
            margin: 0,
            textShadow: "0 4px 20px rgba(0, 0, 0, 0.95)",
          }}
        >
          {factText}
        </p>
      </div>
    </AbsoluteFill>
  );
};
