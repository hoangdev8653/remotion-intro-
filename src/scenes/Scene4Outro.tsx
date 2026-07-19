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
    cta: string;
    ctaLabel?: string;
  };
  theme?: "modern" | "classic" | "cyberpunk";
}

export const Scene4Outro: React.FC<Props> = ({ 
  data, 
  durationInFrames = 450,
  theme = "modern"
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();

  const labelText = data?.label ?? "HÀNH ĐỘNG NGAY";
  const titleText = data?.title ?? "BẮT ĐẦU VỚI";
  const highlightText = data?.highlight ?? "REMOTION";
  const descText = data?.desc ?? "Hãy để khả năng sáng tạo của bạn được lập trình và tự động hóa dễ dàng.";
  const ctaText = data?.cta ?? "remotion.dev";
  const ctaLabelText = data?.ctaLabel ?? "Theo dõi kênh tại:";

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
  const titleY = interpolate(titleProgress, [0, 1], [30, 0]);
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

  // Call to action box
  const boxProgress = spring({
    frame: frame - 60,
    fps,
    config: { damping: 16 },
  });
  const boxOpacity = interpolate(boxProgress, [0, 1], [0, 1]);
  const boxScale = interpolate(boxProgress, [0, 1], [0.9, 1]);

  // Final black fade out at the very end
  const finalFade = interpolate(frame, [durationInFrames - 30, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: finalFade }}>
      <AbsoluteFill
        style={{
          justifyContent: "flex-start",
          padding: `0 ${width * 0.08}px`,
          paddingTop: 240,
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
            fontSize: 80,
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
            fontSize: 98,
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

        {/* CTA Box */}
        <div
          style={{
            opacity: boxOpacity,
            transform: `scale(${boxScale})`,
            border: t.ctaBoxBorder,
            borderRadius: t.ctaBoxBorderRadius,
            padding: "36px 20px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: t.ctaBoxBg,
            boxShadow: `0 0 30px ${t.ctaLinkColor}0d`,
          }}
        >
          <div
            style={{
              fontSize: 38,
              fontWeight: 600,
              color: t.ctaTitleColor,
              marginBottom: 8,
              fontFamily: t.fontFamily,
            }}
          >
            {ctaLabelText}
          </div>
          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              color: t.ctaLinkColor,
              textShadow: `0 0 15px ${t.ctaLinkColor}80`,
              fontFamily: t.fontFamily,
            }}
          >
            {ctaText}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
