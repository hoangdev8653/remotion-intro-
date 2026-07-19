import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { themes } from "../styles/themes";

interface Props {
  durationInFrames?: number;
  data?: {
    label: string;
    title: string;
    highlight: string;
    desc: string;
  };
  theme?: "modern" | "classic" | "cyberpunk";
}

export const Scene1Intro: React.FC<Props> = ({ 
  data, 
  durationInFrames = 300,
  theme = "modern"
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();

  const labelText = data?.label ?? "XU HƯỚNG MỚI";
  const titleText = data?.title ?? "LÀM VIDEO";
  const highlightText = data?.highlight ?? "BẰNG CODE?";
  const descText = data?.desc ?? "Tự động hóa hoàn toàn quy trình sản xuất video ngắn chất lượng cao bằng lập trình.";

  // Get current theme styling
  const t = themes[theme] || themes.modern;

  // Animations
  const labelOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateRight: "clamp",
  });

  const titleProgress = spring({
    frame: frame - 10,
    fps,
    config: { damping: 15, stiffness: 100 },
  });
  const titleY = interpolate(titleProgress, [0, 1], [40, 0]);
  const titleOpacity = interpolate(titleProgress, [0, 1], [0, 1]);

  const highlightProgress = spring({
    frame: frame - 25,
    fps,
    config: { damping: 12, stiffness: 120 },
  });
  const highlightScale = interpolate(highlightProgress, [0, 1], [0.8, 1]);
  const highlightOpacity = interpolate(highlightProgress, [0, 1], [0, 1]);

  const subtitleOpacity = interpolate(frame, [45, 65], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const subtitleY = interpolate(frame, [45, 65], [20, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Floating React brackets graphic
  const bracketProgress = spring({
    frame: frame - 60,
    fps,
    config: { damping: 12 },
  });
  const bracketScale = interpolate(bracketProgress, [0, 1], [0, 1]);
  const bracketRotate = interpolate(frame, [0, 300], [0, 360]);

  // Scene exit fade out
  const exitOpacity = interpolate(frame, [durationInFrames - 30, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: exitOpacity }}>
      <AbsoluteFill
        style={{
          justifyContent: "flex-start",
          padding: `0 ${width * 0.08}px`,
          paddingTop: 300,
        }}
      >
        {/* Label */}
        <div
          style={{
            opacity: labelOpacity,
            display: "flex",
            alignItems: "center",
            justifyContent: t.align === "center" ? "center" : "flex-start",
            gap: 12,
            marginBottom: 20,
          }}
        >
          {t.align !== "center" && (
            <div style={{ width: 30, height: 3, background: t.labelBarColor }} />
          )}
          <span
            style={{
              color: t.labelColor,
              letterSpacing: 4,
              fontSize: 32,
              fontWeight: 700,
              fontFamily: t.fontFamily,
            }}
          >
            {labelText}
          </span>
        </div>

        {/* Title */}
        <div
          style={{
            fontSize: 84,
            fontWeight: 800,
            lineHeight: 1.1,
            color: t.titleColor,
            opacity: titleOpacity,
            transform: `translateY(${titleY}px)`,
            fontFamily: t.fontFamily,
            textAlign: t.align,
          }}
        >
          {titleText}
        </div>

        {/* Highlight */}
        <div
          style={{
            fontSize: 104,
            fontWeight: 900,
            color: t.highlightColor,
            lineHeight: 1.1,
            textShadow: `0 0 20px ${t.highlightColor}44`,
            opacity: highlightOpacity,
            transform: `scale(${highlightScale})`,
            marginBottom: 24,
            fontFamily: t.fontFamily,
            textAlign: t.align,
          }}
        >
          {highlightText}
        </div>

        {/* Subtitle */}
        <div
          style={{
            fontSize: 38,
            color: t.descColor,
            lineHeight: 1.5,
            opacity: subtitleOpacity,
            transform: `translateY(${subtitleY}px)`,
            marginBottom: 60,
            fontFamily: t.fontFamily,
            textAlign: t.align,
          }}
        >
          {descText}
        </div>

        {/* Floating Graphics / Brackets */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            marginTop: 40,
            transform: `scale(${bracketScale})`,
            opacity: bracketProgress,
          }}
        >
          <div
            style={{
              width: 180,
              height: 180,
              borderRadius: "50%",
              border: `3px dashed ${t.labelBarColor}66`,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              transform: `rotate(${bracketRotate}deg)`,
              position: "relative",
            }}
          >
            <div
              style={{
                fontSize: 48,
                fontWeight: 900,
                color: t.labelBarColor,
                transform: `rotate(-${bracketRotate}deg)`,
                textShadow: `0 0 15px ${t.labelBarColor}aa`,
                fontFamily: t.fontFamily,
              }}
            >
              {"{ ; }"}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
