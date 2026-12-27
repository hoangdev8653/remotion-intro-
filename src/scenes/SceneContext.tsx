import React from "react";
import {
  AbsoluteFill,
  interpolate,
  useVideoConfig,
  useCurrentFrame,
  Img,
  staticFile,
} from "remotion";
import { themes, ThemeName } from "../styles/themes";
import { AnimatedText } from "../components/AnimatedText";
import { VintageFilmOverlay, Perspective3D } from "../components/EffectsLibrary";
import { FloatingParticles } from "../components/FloatingParticles";

interface Props {
  durationInFrames?: number;
  data?: {
    label?: string;
    title?: string;
    desc?: string;
    imageUrl?: string;
  };
  theme?: ThemeName;
}

export const SceneContext: React.FC<Props> = ({
  data,
  durationInFrames = 210,
  theme = "patriotic",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelText = (data?.label ?? "📍 BỐI CẢNH CHIẾN TRƯỜNG").replace(/[—–-]/g, "").trim();
  const titleText = data?.title ?? "THỜI ĐIỂM NGHÀN CÂN";
  const descText = data?.desc ?? "Trước giờ G ban đầu quân ta dự định đánh nhanh thắng nhanh trong 3 đêm 2 ngày nhưng tình hình địch đã thay đổi tàn khốc";
  const imageUrl = data?.imageUrl;

  const t = themes[theme] || themes.patriotic;

  const entryOpacity = interpolate(frame, [0, 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitOpacity = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const combinedOpacity = entryOpacity * exitOpacity;

  // Active Pan-and-Scan Camera Motion
  const kenBurnsScale = interpolate(frame, [0, durationInFrames], [1.05, 1.25], { extrapolateRight: "clamp" });
  const kenBurnsY = Math.sin(frame * 0.04) * 16;
  const kenBurnsX = Math.cos(frame * 0.03) * 14;

  const scannerY = Math.sin(frame * 0.045) * 45 + 50;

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
                "linear-gradient(to bottom, rgba(15,0,3,0.92) 0%, rgba(15,0,3,0.35) 30%, transparent 55%, rgba(15,0,3,0.7) 75%, rgba(15,0,3,0.96) 100%)",
            }}
          />
        </AbsoluteFill>
      )}

      <FloatingParticles theme={theme} count={30} />
      <VintageFilmOverlay theme={theme} />

      {/* Top Header Banner */}
      <div
        style={{
          position: "absolute",
          top: 250,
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
            background: "rgba(218, 37, 29, 0.9)",
            border: "2px solid #ffcd00",
            padding: "10px 30px",
            borderRadius: 30,
            boxShadow: "0 0 30px rgba(255, 205, 0, 0.4)",
            textTransform: "uppercase",
          }}
        >
          ⭐ {labelText} ⭐
        </span>
      </div>

      {/* Hero Card at Center (top: 440px) */}
      <div
        style={{
          position: "absolute",
          top: 440,
          left: 40,
          right: 40,
          zIndex: 10,
        }}
      >
        <Perspective3D startFrame={6} depth={110}>
          <div
            style={{
              background: "rgba(15, 0, 3, 0.45)",
              backdropFilter: "blur(14px)",
              border: "2px solid rgba(255, 205, 0, 0.5)",
              borderRadius: 24,
              padding: "30px 24px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 16,
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.85), 0 0 25px rgba(255, 205, 0, 0.25)",
            }}
          >
            <AnimatedText
              text={titleText}
              type="word-spring"
              startFrame={8}
              fontFamily={t.fontFamily}
              fontSize={48}
              fontWeight={900}
              color="#ffffff"
              textAlign="center"
              lineHeight={1.2}
              shadow="0 4px 20px rgba(0,0,0,0.8)"
            />

            {/* Desc Paragraph Text */}
            <div
              style={{
                fontSize: 32,
                color: "#ffcd00",
                lineHeight: 1.45,
                fontWeight: 700,
                textAlign: "center",
                fontFamily: t.fontFamily,
                borderTop: "1.5px solid rgba(255, 205, 0, 0.3)",
                paddingTop: 14,
                marginTop: 6,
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
