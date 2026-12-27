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
import { FloatingParticles } from "../components/FloatingParticles";
import { VintageFilmOverlay, Perspective3D } from "../components/EffectsLibrary";

interface Props {
  durationInFrames?: number;
  data?: {
    label?: string;
    quoteText?: string;
    desc?: string;
    author?: string;
    quoteAuthor?: string;
    imageUrl?: string;
  };
  theme?: ThemeName;
}

export const SceneQuote: React.FC<Props> = ({
  data,
  durationInFrames = 210,
  theme = "patriotic",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelText = (data?.label ?? "📜 HÀO KHÍ TRÍ TUỆ").replace(/[—–-]/g, "").trim();
  const quoteText = data?.quoteText || data?.desc || "Đánh cho để dài tóc. Đánh cho để đen răng. Đánh cho nó bánh tẩu giáp không hoàn. Đánh cho nó sử biết nước Nam anh hùng là có chủ.";
  const quoteAuthor = data?.author || data?.quoteAuthor || "HOÀNG ĐẾ QUANG TRUNG";
  const imageUrl = data?.imageUrl;

  const t = themes[theme] || themes.patriotic;

  const entryOpacity = interpolate(frame, [0, 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitOpacity = interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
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
                "linear-gradient(to bottom, rgba(15,0,3,0.92) 0%, rgba(15,0,3,0.4) 30%, transparent 55%, rgba(15,0,3,0.65) 75%, rgba(15,0,3,0.95) 100%)",
            }}
          />
        </AbsoluteFill>
      )}

      <FloatingParticles theme={theme} count={30} />
      <VintageFilmOverlay theme={theme} />

      {/* Top Header Badge */}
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
            padding: "10px 32px",
            borderRadius: 30,
            boxShadow: "0 0 30px rgba(255, 205, 0, 0.4)",
            textTransform: "uppercase",
          }}
        >
          📜 {labelText} 📜
        </span>
      </div>

      {/* Hero Quote Card at Center (top: 440px) */}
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
              padding: "36px 30px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.9), 0 0 25px rgba(255, 205, 0, 0.25)",
            }}
          >
            {/* Giant Quote Icon */}
            <div
              style={{
                fontSize: 80,
                fontFamily: "Georgia, serif",
                color: "#ffcd00",
                opacity: 0.85,
                lineHeight: 0.5,
                marginBottom: 20,
                textShadow: "0 0 20px rgba(255, 205, 0, 0.8)",
              }}
            >
              “
            </div>

            {/* Quote Text */}
            <p
              style={{
                fontSize: 38,
                lineHeight: 1.55,
                fontWeight: 700,
                fontFamily: t.fontFamily,
                color: "#ffffff",
                margin: 0,
                fontStyle: "italic",
                textAlign: "center",
                textShadow: "0 3px 15px rgba(0, 0, 0, 0.9)",
              }}
            >
              {quoteText}
            </p>

            {/* Author Name */}
            {quoteAuthor && (
              <div
                style={{
                  marginTop: 28,
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                }}
              >
                <div style={{ width: 40, height: 2, background: "#ffcd00" }} />
                <span
                  style={{
                    fontSize: 26,
                    fontWeight: 900,
                    color: "#ffcd00",
                    fontFamily: t.fontFamily,
                    letterSpacing: 2,
                    textTransform: "uppercase",
                  }}
                >
                  {quoteAuthor}
                </span>
                <div style={{ width: 40, height: 2, background: "#ffcd00" }} />
              </div>
            )}
          </div>
        </Perspective3D>
      </div>

    </AbsoluteFill>
  );
};
