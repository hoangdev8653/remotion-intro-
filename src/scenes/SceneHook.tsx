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
import { AnimatedText } from "../components/AnimatedText";
import { FloatingParticles } from "../components/FloatingParticles";
import { VintageFilmOverlay, Perspective3D } from "../components/EffectsLibrary";

interface Props {
  durationInFrames?: number;
  data?: {
    label?: string;
    title?: string;
    highlight?: string;
    desc?: string;
    imageUrl?: string;
  };
  theme?: ThemeName;
}

export const SceneHook: React.FC<Props> = ({
  data,
  durationInFrames = 180,
  theme = "patriotic",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelText = (data?.label ?? "⚡ BƯỚC NGOẶT LỊCH SỬ").replace(/[—–-]/g, "").trim();
  const titleText = data?.title || "QUYẾT ĐỊNH KHÓ KHĂN NHẤT";
  const highlightText = data?.highlight || titleText;
  const descText = data?.desc ?? "Vì sao chỉ vài giờ trước khi pháo nổ Đại tướng Võ Nguyên Giáp lại đưa ra quyết định khó khăn nhất đời mình";
  const imageUrl = data?.imageUrl;

  const t = themes[theme] || themes.patriotic;

  const entryOpacity = interpolate(frame, [0, 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitOpacity = interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const combinedOpacity = entryOpacity * exitOpacity;

  // Active Sinusoidal Ken Burns Camera Motion
  const kenBurnsScale = interpolate(frame, [0, durationInFrames], [1.05, 1.25], { extrapolateRight: "clamp" });
  const kenBurnsY = Math.sin(frame * 0.04) * 20;
  const kenBurnsX = Math.cos(frame * 0.03) * 15;

  const badgePulse = Math.sin((frame / 18) * Math.PI) * 0.05 + 1.0;
  const rayRotation = (frame * 0.35) % 360;

  // Moving Laser Scanner Beam
  const scannerY = Math.sin(frame * 0.05) * 45 + 50;

  return (
    <AbsoluteFill style={{ opacity: combinedOpacity, backgroundColor: "#0b0002" }}>
      {/* 1. FULL BACKGROUND IMAGE WITH ACTIVE DYNAMIC CAMERA MOTION */}
      {imageUrl && (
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
                "linear-gradient(to bottom, rgba(15,0,3,0.9) 0%, rgba(15,0,3,0.4) 30%, transparent 55%, rgba(15,0,3,0.7) 75%, rgba(15,0,3,0.96) 100%)",
            }}
          />
        </AbsoluteFill>
      )}

      <FloatingParticles theme={theme} count={35} />
      <VintageFilmOverlay theme={theme} />

      {/* Rotating Sunburst Rays */}
      <div
        style={{
          position: "absolute",
          top: "40%",
          left: "50%",
          width: 950,
          height: 950,
          transform: `translate(-50%, -50%) rotate(${rayRotation}deg)`,
          background: "conic-gradient(from 0deg, rgba(255, 205, 0, 0.07) 0deg 20deg, transparent 20deg 40deg)",
          borderRadius: "50%",
          pointerEvents: "none",
          zIndex: 1,
        }}
      />

      {/* Header Badge */}
      <div
        style={{
          position: "absolute",
          top: 250,
          left: 40,
          right: 40,
          display: "flex",
          justifyContent: "center",
          transform: `scale(${badgePulse})`,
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
            background: "rgba(218, 37, 29, 0.9)",
            border: "2px solid #ffcd00",
            padding: "10px 32px",
            borderRadius: 30,
            boxShadow: "0 0 30px rgba(255, 205, 0, 0.5)",
            textTransform: "uppercase",
          }}
        >
          ⭐ {labelText} ⭐
        </span>
      </div>

      {/* Main Title & Story Paragraph Box at Center (top: 440px) */}
      <div
        style={{
          position: "absolute",
          top: 440,
          left: 40,
          right: 40,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 20,
          zIndex: 10,
        }}
      >
        <Perspective3D startFrame={5} depth={120}>
          <div
            style={{
              background: "rgba(15, 0, 3, 0.45)",
              backdropFilter: "blur(14px)",
              border: "2px solid rgba(255, 205, 0, 0.5)",
              borderRadius: 24,
              padding: "28px 24px",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.85), 0 0 25px rgba(255, 205, 0, 0.25)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 16,
            }}
          >
            <AnimatedText
              text={titleText}
              type="word-spring"
              startFrame={8}
              fontFamily={t.fontFamily}
              fontSize={50}
              fontWeight={900}
              color="#ffffff"
              textAlign="center"
              lineHeight={1.2}
              shadow="0 4px 20px rgba(0,0,0,0.9)"
            />

            {/* Story Sentence Reveal */}
            <div
              style={{
                fontSize: 32,
                color: "#ffcd00",
                lineHeight: 1.45,
                fontWeight: 700,
                textAlign: "center",
                fontFamily: t.fontFamily,
                borderTop: "1.5px solid rgba(255, 205, 0, 0.3)",
                paddingTop: 16,
                marginTop: 8,
              }}
            >
              "{descText}"
            </div>
          </div>
        </Perspective3D>
      </div>

    </AbsoluteFill>
  );
};
