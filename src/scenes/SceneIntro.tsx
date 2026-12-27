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
import { VintageFilmOverlay, Perspective3D } from "../components/EffectsLibrary";
import { FloatingParticles } from "../components/FloatingParticles";

interface Props {
  durationInFrames?: number;
  data?: {
    label?: string;
    title?: string;
    dateText?: string;
    highlight?: string;
    desc?: string;
    imageUrl?: string;
  };
  theme?: ThemeName;
}

export const SceneIntro: React.FC<Props> = ({
  data,
  durationInFrames = 300,
  theme = "patriotic",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelText = (data?.label ?? "HÔM NAY CÓ GÌ").replace(/[—–-]/g, "").trim();
  const dateText = data?.dateText || data?.highlight || "26 THÁNG 1 NĂM 1954";
  const titleText = data?.title ?? "ĐIỆN BIÊN PHỦ 1954";
  const descText = data?.desc ?? "Hôm nay cùng Hôm Nay Có Gì khám phá bước ngoặt thay đổi cục diện chiến dịch Điện Biên Phủ năm 1954";
  const imageUrl = data?.imageUrl;

  const t = themes[theme] || themes.patriotic;

  const entryOpacity = interpolate(frame, [0, 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitOpacity = interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const combinedOpacity = entryOpacity * exitOpacity;

  // Active Pan-and-Scan Ken Burns Motion
  const kenBurnsScale = interpolate(frame, [0, durationInFrames], [1.05, 1.25], { extrapolateRight: "clamp" });
  const kenBurnsY = Math.cos(frame * 0.035) * 18;
  const kenBurnsX = Math.sin(frame * 0.045) * 12;

  const scannerY = Math.sin(frame * 0.04) * 45 + 50;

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
                "linear-gradient(to bottom, rgba(15,0,3,0.92) 0%, rgba(15,0,3,0.4) 30%, transparent 55%, rgba(15,0,3,0.7) 75%, rgba(15,0,3,0.96) 100%)",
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
            padding: "10px 30px",
            borderRadius: 30,
            boxShadow: "0 0 30px rgba(255, 205, 0, 0.4)",
            textTransform: "uppercase",
          }}
        >
          🇻🇳 {labelText} 🇻🇳
        </span>
      </div>

      {/* Glassmorphic Date & Event Hero Card at Center (top: 440px) */}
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
              padding: "32px 26px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 16,
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.85), 0 0 25px rgba(255, 205, 0, 0.25)",
            }}
          >
            <div
              style={{
                padding: "8px 24px",
                background: "rgba(218, 37, 29, 0.5)",
                border: "1.5px solid #da251d",
                borderRadius: 20,
                color: "#ffcd00",
                fontSize: 26,
                fontWeight: 900,
                letterSpacing: 3,
                fontFamily: t.fontFamily,
              }}
            >
              {dateText}
            </div>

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

            {/* Desc Paragraph Reveal */}
            <div
              style={{
                fontSize: 30,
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
              {descText}
            </div>
          </div>
        </Perspective3D>
      </div>

    </AbsoluteFill>
  );
};
