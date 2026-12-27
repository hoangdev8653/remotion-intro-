import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  Img,
} from "remotion";
import { themes, ThemeName } from "../styles/themes";
import { VintageFilmOverlay } from "../components/EffectsLibrary";
import { FloatingParticles } from "../components/FloatingParticles";

interface Props {
  durationInFrames?: number;
  data?: {
    label?: string;
    title?: string;
    highlight?: string;
    desc?: string;
    cta?: string;
    ctaLabel?: string;
    imageUrl?: string;
  };
  theme?: ThemeName;
}

export const SceneOutro: React.FC<Props> = ({ 
  data, 
  durationInFrames = 450,
  theme = "modern"
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelText = (data?.label ?? "HÔM NAY CÓ GÌ").replace(/[—–-]/g, "").trim();
  const ctaText = data?.cta ?? "Theo dõi Hôm Nay Có Gì để không bỏ lỡ những điều thú vị mỗi ngày nhé.";
  const ctaLabelText = data?.ctaLabel ?? "Theo dõi ngay";
  const imageUrl = data?.imageUrl;

  const t = themes[theme] || themes.modern;

  const boxProgress = spring({ frame: frame - 12, fps, config: { damping: 15 } });
  const boxOpacity = interpolate(boxProgress, [0, 1], [0, 1]);
  const boxScale = interpolate(boxProgress, [0, 1], [0.94, 1]);

  const entryOpacity = interpolate(frame, [0, 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exitOpacity = interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const combinedOpacity = entryOpacity * exitOpacity;

  const kenBurnsScale = interpolate(frame, [0, durationInFrames], [1.05, 1.25], { extrapolateRight: "clamp" });
  const kenBurnsY = Math.sin(frame * 0.04) * 16;
  const kenBurnsX = Math.cos(frame * 0.03) * 14;

  // Bell wiggle micro-animation
  const relativeFrame = frame % 60;
  const bellWigglePeriod = 30;
  let bellRotate = 0;
  if (relativeFrame < bellWigglePeriod) {
    bellRotate = Math.sin((relativeFrame / bellWigglePeriod) * Math.PI * 4) * 12;
  }

  // Button heartbeat/pulse scale micro-animation
  const buttonPulse = Math.sin((frame / 25) * Math.PI) * 0.03 + 1.0;

  return (
    <AbsoluteFill style={{ opacity: combinedOpacity, backgroundColor: "#0b0002" }}>
      {/* FULL BACKGROUND IMAGE WITH ACTIVE DYNAMIC CAMERA MOTION */}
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
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-start", // Flow downwards
          paddingTop: 260, // Safe top margin
          paddingBottom: 200, // Safe bottom margin
          gap: 55, // Moderate balanced spacing
          paddingLeft: 40,
          paddingRight: 40,
          textAlign: "center",
          boxSizing: "border-box",
        }}
      >
        {/* Clean Borderless Floating Hero CTA (NO box container, NO border line!) */}
        <div
          style={{
            opacity: boxOpacity,
            transform: `scale(${boxScale})`,
            width: "80%", // Enforce 80% container width
            maxWidth: "80%",
            margin: "0 auto",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            boxSizing: "border-box",
          }}
        >
          {/* Round Channel Avatar Logo */}
          <div
            style={{
              width: 140,
              height: 140,
              borderRadius: "50%",
              overflow: "hidden",
              border: `3.5px solid ${t.labelColor}`,
              boxShadow: `0 0 35px ${t.labelColor}55`,
              marginBottom: 24,
            }}
          >
            <img
              src={staticFile("logo.jpg")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
              onError={(e) => {
                e.currentTarget.src = "https://ui-avatars.com/api/?name=Hom+Nay+Co+Gi&background=ffcc00&color=000&bold=true";
              }}
            />
          </div>

          {/* Channel Name */}
          <div
            style={{
              fontSize: 48,
              fontWeight: 900,
              color: t.titleColor,
              fontFamily: t.fontFamily,
              letterSpacing: 2,
              marginBottom: 16,
              textShadow: `0 0 15px ${t.labelColor}66`,
            }}
          >
            {labelText}
          </div>

          {/* Sentence / CTA Text */}
          <div
            style={{
              fontSize: 34,
              color: t.descColor,
              lineHeight: 1.5,
              textAlign: "center",
              marginBottom: 35,
              fontFamily: t.fontFamily,
              maxWidth: 780,
            }}
          >
            {ctaText}
          </div>

          {/* Glowing Action Button */}
          <div
            style={{
              background: `linear-gradient(90deg, ${t.labelColor}, ${t.highlightColor})`,
              padding: "20px 58px",
              borderRadius: "44px",
              boxShadow: `0 10px 35px ${t.highlightColor}66`,
              display: "flex",
              alignItems: "center",
              gap: 14,
              transform: `scale(${buttonPulse})`,
            }}
          >
            <span style={{ fontSize: 36, display: "inline-block", transform: `rotate(${bellRotate}deg)`, transformOrigin: "top center" }}>🔔</span>
            <span
              style={{
                fontSize: 36,
                fontWeight: 900,
                color: "#ffffff",
                fontFamily: t.fontFamily,
                textTransform: "uppercase",
                letterSpacing: 2,
              }}
            >
              {ctaLabelText}
            </span>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
