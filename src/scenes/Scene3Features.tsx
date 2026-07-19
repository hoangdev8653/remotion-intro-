import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { themes } from "../styles/themes";

interface FeatureItem {
  title: string;
  desc: string;
  icon: string;
}

interface Props {
  durationInFrames?: number;
  data?: {
    label: string;
    title: string;
    features: FeatureItem[];
  };
  theme?: "modern" | "classic" | "cyberpunk";
}

export const Scene3Features: React.FC<Props> = ({ 
  data, 
  durationInFrames = 600,
  theme = "modern"
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();

  const labelText = data?.label ?? "TÍNH NĂNG CHÍNH";
  const titleText = data?.title ?? "SỨC MẠNH CỦA REACT";
  const featuresList = data?.features ?? [
    {
      title: "Full HTML & CSS & WebGL",
      desc: "Tận dụng CSS Grid, Flexbox, Canvas 2D hay Three.js để thiết kế hiệu ứng hoạt hình không giới hạn.",
      icon: "🎨",
    },
    {
      title: "Dynamic Data & APIs",
      desc: "Kết nối với các API, tải hình ảnh, dữ liệu JSON để tự động tùy biến video phù hợp cho từng cá nhân.",
      icon: "🌐",
    },
    {
      title: "Fast CLI Rendering",
      desc: "Kết xuất video qua lệnh Command Line siêu nhanh. Có thể triển khai trên Cloud (AWS Lambda).",
      icon: "⚡",
    },
  ];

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

  // Staggered features sync with voiceover timeline
  const feature1Progress = spring({
    frame: frame - 10,
    fps,
    config: { damping: 15 },
  });
  const feature1Y = interpolate(feature1Progress, [0, 1], [40, 0]);
  const feature1Opacity = interpolate(feature1Progress, [0, 1], [0, 1]);

  const feature2Progress = spring({
    frame: frame - 433, // 38.44s - 24.0s = 14.44s * 30 fps
    fps,
    config: { damping: 15 },
  });
  const feature2Y = interpolate(feature2Progress, [0, 1], [40, 0]);
  const feature2Opacity = interpolate(feature2Progress, [0, 1], [0, 1]);

  const feature3Progress = spring({
    frame: frame - 767, // 49.58s - 24.0s = 25.58s * 30 fps
    fps,
    config: { damping: 15 },
  });
  const feature3Y = interpolate(feature3Progress, [0, 1], [40, 0]);
  const feature3Opacity = interpolate(feature3Progress, [0, 1], [0, 1]);

  // Scene exit fade out
  const exitOpacity = interpolate(frame, [durationInFrames - 30, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const getProgress = (index: number) => {
    if (index === 0) return { opacity: feature1Opacity, y: feature1Y };
    if (index === 1) return { opacity: feature2Opacity, y: feature2Y };
    return { opacity: feature3Opacity, y: feature3Y };
  };

  const getIconColor = (index: number) => {
    if (t.featIconBgs && t.featIconBgs[index]) {
      return t.featIconBgs[index];
    }
    return "rgba(255, 255, 255, 0.15)";
  };

  return (
    <AbsoluteFill style={{ opacity: exitOpacity }}>
      <AbsoluteFill
        style={{
          justifyContent: "flex-start",
          padding: `0 ${width * 0.08}px`,
          paddingTop: 200,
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
            fontSize: 72,
            fontWeight: 800,
            lineHeight: 1.1,
            color: t.titleColor,
            opacity: titleOpacity,
            transform: `translateY(${titleY}px)`,
            marginBottom: 40,
            fontFamily: t.fontFamily,
            textAlign: t.align,
          }}
        >
          {titleText.includes("REACT") ? (
            <>
              {titleText.split("REACT")[0]}
              <span style={{ color: t.highlightColor }}>REACT</span>
              {titleText.split("REACT")[1]}
            </>
          ) : (
            titleText
          )}
        </div>

        {/* Feature list */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 24,
          }}
        >
          {featuresList.slice(0, 3).map((feat, index) => {
            const { opacity, y } = getProgress(index);
            const iconBg = getIconColor(index);

            return (
              <div
                key={index}
                style={{
                  opacity,
                  transform: `translateY(${y}px)`,
                  background: t.featItemBg,
                  border: t.featItemBorder,
                  borderRadius: t.cardBorderRadius,
                  padding: 20,
                  display: "flex",
                  gap: 20,
                  alignItems: "flex-start",
                  textAlign: t.align,
                  flexDirection: t.align === "center" ? "column" : "row",
                }}
              >
                <div
                  style={{
                    background: iconBg,
                    width: 65,
                    height: 65,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 32,
                    flexShrink: 0,
                    alignSelf: t.align === "center" ? "center" : "flex-start",
                  }}
                >
                  {feat.icon}
                </div>
                <div>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 34,
                      color: t.featItemTitle,
                      marginBottom: 6,
                      fontFamily: t.fontFamily,
                    }}
                  >
                    {feat.title}
                  </div>
                  <div
                    style={{
                      color: t.featItemDesc,
                      fontSize: 28,
                      lineHeight: 1.4,
                      fontFamily: t.fontFamily,
                    }}
                  >
                    {feat.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
