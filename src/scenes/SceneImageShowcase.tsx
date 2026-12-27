import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { themes, ThemeName } from "../styles/themes";
import { AnimatedText } from "../components/AnimatedText";

interface Props {
  durationInFrames?: number;
  data?: {
    label: string;
    caption: string;
    desc: string;
    imageUrl: string;
  };
  theme?: ThemeName;
}

export const SceneImageShowcase: React.FC<Props> = ({
  data,
  durationInFrames = 270, // ~9s default
  theme = "modern",
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();

  const labelText = data?.label ?? "ẢNH TƯ LIỆU";
  const captionText = data?.caption ?? "Cận cảnh khoảnh khắc đi vào lịch sử.";
  const descText = data?.desc ?? "Hình ảnh tư liệu lịch sử được ghi lại.";
  const imageUrl = data?.imageUrl ?? "";

  const t = themes[theme] || themes.modern;

  // Smooth Cross-Fade transitions
  const entryOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const exitOpacity = interpolate(
    frame,
    [durationInFrames - 15, durationInFrames],
    [1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  const combinedOpacity = entryOpacity * exitOpacity;

  const labelOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateRight: "clamp",
  });

  // Slow zoom Ken Burns effect for image
  const zoom = interpolate(frame, [0, durationInFrames], [1, 1.15], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Slide-down entry for the top caption card
  const cardProgress = spring({
    frame: frame - 10,
    fps,
    config: { damping: 15, stiffness: 90 },
  });
  const cardY = interpolate(cardProgress, [0, 1], [-50, 0]);
  const cardOpacity = interpolate(cardProgress, [0, 1], [0, 1]);

  return (
    <AbsoluteFill style={{ opacity: combinedOpacity }}>
      {/* Background/Full-Frame Image */}
      {imageUrl && (
        <AbsoluteFill style={{ overflow: "hidden" }}>
          <img
            src={imageUrl.startsWith("http") ? imageUrl : staticFile(imageUrl)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${zoom})`,
            }}
          />
          {/* Top Dark Vignette overlay for text readability at the top */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: "40%",
              background: "linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.4) 60%, transparent 100%)",
            }}
          />
        </AbsoluteFill>
      )}

      {/* Content Overlay - Placed at the top to clear subtitles at the bottom */}
      <AbsoluteFill
        style={{
          justifyContent: "flex-start",
          padding: `260px ${width * 0.08}px 0`,
          alignItems: t.align === "center" ? "center" : "flex-start",
        }}
      >
        {/* Top Label */}
        <div
          style={{
            opacity: labelOpacity,
            display: "flex",
            alignItems: "center",
            justifyContent: t.align === "center" ? "center" : "flex-start",
            gap: 12,
            backgroundColor: "rgba(0,0,0,0.6)",
            padding: "10px 20px",
            borderRadius: 20,
            alignSelf: t.align === "center" ? "center" : "flex-start",
            border: `1px solid ${t.labelBarColor}44`,
            marginBottom: 20,
          }}
        >
          <span
            style={{
              color: t.labelColor,
              letterSpacing: 4,
              fontSize: 28,
              fontWeight: 700,
              fontFamily: t.fontFamily,
            }}
          >
            {labelText}
          </span>
        </div>

        {/* Top Header Caption Card */}
        <div
          style={{
            opacity: cardOpacity,
            transform: `translateY(${cardY}px)`,
            backgroundColor: "rgba(15, 0, 3, 0.45)",
            backdropFilter: "blur(14px)",
            border: "2px solid rgba(255, 205, 0, 0.5)",
            borderRadius: 24,
            padding: "24px 32px",
            width: "100%",
            boxShadow: "0 20px 50px rgba(0, 0, 0, 0.85), 0 0 25px rgba(255, 205, 0, 0.25)",
          }}
        >
          <div style={{ marginBottom: 10 }}>
            <AnimatedText
              text={captionText}
              type="word-spring"
              startFrame={15}
              fontFamily={t.fontFamily}
              fontSize={44}
              fontWeight={800}
              color={t.highlightColor}
              textAlign={t.align}
              lineHeight={1.2}
            />
          </div>
          <p
            style={{
              fontFamily: t.fontFamily,
              fontSize: 34,
              color: "#ffffff",
              lineHeight: 1.5,
              margin: 0,
              textAlign: t.align,
            }}
          >
            {descText}
          </p>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
