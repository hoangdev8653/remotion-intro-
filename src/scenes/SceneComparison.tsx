import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { themes, ThemeName } from "../styles/themes";
import { AnimatedText } from "../components/AnimatedText";

interface Props {
  durationInFrames?: number;
  data?: {
    label: string;
    title: string;
    oldTitle: string;
    oldDesc: string;
    newTitle: string;
    newDesc: string;
  };
  theme?: ThemeName;
}

export const SceneComparison: React.FC<Props> = ({ 
  data, 
  durationInFrames = 450,
  theme = "modern"
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();

  const labelText = data?.label ?? "ĐẶT VẤN ĐỀ";
  const titleText = data?.title ?? "TẠI SAO PHẢI CODE?";
  const oldTitleText = data?.oldTitle ?? "❌ EDIT THỦ CÔNG TRUYỀN THỐNG";
  const oldDescText = data?.oldDesc ?? "Mất hàng giờ kéo thả, chỉnh sửa click chuột. Rất khó sửa đổi hàng loạt khi cần làm số lượng lớn video.";
  const newTitleText = data?.newTitle ?? "✅ LẬP TRÌNH VỚI REMOTION";
  const newDescText = data?.newDesc ?? "Tự động hóa hoàn toàn. Thay đổi data (ảnh, chữ, giọng đọc) là tạo ngay video mới lập tức.";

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

  // Old way card animations
  const oldCardProgress = spring({
    frame: frame - 25,
    fps,
    config: { damping: 14, stiffness: 90 },
  });
  const oldCardX = interpolate(oldCardProgress, [0, 1], [-80, 0]);
  const oldCardOpacity = interpolate(oldCardProgress, [0, 1], [0, 1]);

  // New way card animations
  const newCardProgress = spring({
    frame: frame - 45,
    fps,
    config: { damping: 14, stiffness: 90 },
  });
  const newCardX = interpolate(newCardProgress, [0, 1], [80, 0]);
  const newCardOpacity = interpolate(newCardProgress, [0, 1], [0, 1]);

  // Smooth Cross-Fade transitions
  const entryOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const exitOpacity = interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const combinedOpacity = entryOpacity * exitOpacity;

  return (
    <AbsoluteFill style={{ opacity: combinedOpacity }}>
      <AbsoluteFill
        style={{
          justifyContent: "flex-start",
          padding: `0 ${width * 0.08}px`,
          paddingTop: 360,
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
          <div style={{ width: 30, height: 3, background: t.labelBarColor }} />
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
          {t.align === "center" && (
            <div style={{ width: 30, height: 3, background: t.labelBarColor }} />
          )}
        </div>

        {/* Title */}
        <div style={{ marginBottom: 40 }}>
          <AnimatedText
            text={titleText}
            type="word-spring"
            startFrame={10}
            fontFamily={t.fontFamily}
            fontSize={72}
            fontWeight={800}
            color={t.titleColor}
            textAlign={t.align}
            lineHeight={1.1}
            highlightText="CODE"
            highlightColor={t.highlightColor}
          />
        </div>

        {/* Comparison Cards Stack */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 30,
          }}
        >
          {/* Old Way Card */}
          <div
            style={{
              opacity: oldCardOpacity,
              transform: `translateX(${oldCardX}px)`,
              background: t.cardOldBg,
              border: t.cardOldBorder,
              borderRadius: t.cardBorderRadius,
              padding: 24,
              backdropFilter: "blur(10px)",
              textAlign: t.align,
            }}
          >
            <div
              style={{
                color: t.cardOldTitle,
                fontSize: 38,
                fontWeight: 700,
                marginBottom: 12,
                fontFamily: t.fontFamily,
              }}
            >
              {oldTitleText}
            </div>
            <div
              style={{
                color: t.cardOldDesc,
                fontSize: 32,
                lineHeight: 1.5,
                fontFamily: t.fontFamily,
              }}
            >
              {oldDescText}
            </div>
          </div>

          {/* New Way Card */}
          <div
            style={{
              opacity: newCardOpacity,
              transform: `translateX(${newCardX}px)`,
              background: t.cardNewBg,
              border: t.cardNewBorder,
              borderRadius: t.cardBorderRadius,
              padding: 24,
              backdropFilter: "blur(10px)",
              boxShadow: "0 10px 30px rgba(0, 0, 254, 0.03)",
              textAlign: t.align,
            }}
          >
            <div
              style={{
                color: t.cardNewTitle,
                fontSize: 38,
                fontWeight: 700,
                marginBottom: 12,
                fontFamily: t.fontFamily,
              }}
            >
              {newTitleText}
            </div>
            <div
              style={{
                color: t.cardNewDesc,
                fontSize: 32,
                lineHeight: 1.5,
                fontFamily: t.fontFamily,
              }}
            >
              {newDescText}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
