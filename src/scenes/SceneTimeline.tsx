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

interface TimelineEvent {
  time: string;
  title?: string;
  desc: string;
  icon?: string;
  imageUrl?: string;
}

interface Props {
  durationInFrames?: number;
  data?: {
    label: string;
    title: string;
    events: TimelineEvent[];
  };
  theme?: ThemeName;
}

export const SceneTimeline: React.FC<Props> = ({
  data,
  durationInFrames = 330, // ~11s default
  theme = "modern",
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const labelText = data?.label ?? "TIẾN TRÌNH LỊCH SỬ";
  const titleText = data?.title ?? "MỐC THỜI GIAN CHÍNH";
  const events = data?.events ?? [
    { time: "Mốc 1", desc: "Mô tả sự kiện diễn ra ở mốc 1." },
    { time: "Mốc 2", desc: "Mô tả sự kiện diễn ra ở mốc 2." },
  ];

  const t = themes[theme] || themes.modern;

  // Animations for header
  const labelOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateRight: "clamp",
  });

  const titleProgress = spring({
    frame: frame - 12,
    fps,
    config: { damping: 15 },
  });
  const titleY = interpolate(titleProgress, [0, 1], [30, 0]);
  const titleOpacity = interpolate(titleProgress, [0, 1], [0, 1]);

  // Timeline line drawing animation
  const lineProgress = spring({
    frame: frame - 25,
    fps,
    config: { damping: 20, stiffness: 80 },
  });
  const lineHeightPercent = interpolate(lineProgress, [0, 1], [0, 100]);

  // Scene exit fade out
  const exitOpacity = interpolate(
    frame,
    [durationInFrames - 20, durationInFrames],
    [1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  return (
    <AbsoluteFill style={{ opacity: exitOpacity }}>
      <AbsoluteFill
        style={{
          justifyContent: "flex-start",
          padding: `0 ${width * 0.08}px`,
          paddingTop: 260,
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
        <div style={{ marginBottom: 60 }}>
          <AnimatedText
            text={titleText}
            type="word-spring"
            startFrame={10}
            fontFamily={t.fontFamily}
            fontSize={72}
            fontWeight={800}
            color={t.titleColor}
            textAlign={t.align}
            lineHeight={1.2}
          />
        </div>

        {/* Timeline Container without harsh vertical line */}
        <div style={{ position: "relative", width: "100%", flex: 1 }}>
          {/* Events Loop */}
          {events.map((event, index) => {
            const stepFrames = Math.floor((durationInFrames - 50) / Math.max(1, events.length));
            const itemStartFrame = 20 + index * stepFrames;
            const itemProgress = spring({
              frame: frame - itemStartFrame,
              fps,
              config: { damping: 15, stiffness: 90 },
            });

            const scale = interpolate(itemProgress, [0, 1], [0.94, 1]);
            const opacity = interpolate(itemProgress, [0, 1], [0, 1]);
            const x = interpolate(itemProgress, [0, 1], [-80, 0]);

            const isActive = frame >= itemStartFrame && (index === events.length - 1 || frame < 20 + (index + 1) * stepFrames);
            const cardBg = isActive ? "rgba(45, 5, 10, 0.65)" : "rgba(15, 0, 3, 0.4)";
            const cardBorder = isActive ? "2.5px solid #ffcd00" : "1.5px solid rgba(255, 205, 0, 0.35)";

            return (
              <div
                key={index}
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: 36,
                  opacity,
                  transform: `translateX(${x}px) scale(${scale})`,
                  position: "relative",
                }}
              >
                {/* Event text card */}
                <div
                  style={{
                    backgroundColor: cardBg,
                    border: cardBorder,
                    backdropFilter: "blur(14px)",
                    boxShadow: isActive ? "0 15px 40px rgba(0, 0, 0, 0.9), 0 0 25px rgba(255, 205, 0, 0.4)" : "0 8px 20px rgba(0, 0, 0, 0.6)",
                    borderRadius: 20,
                    padding: "20px 24px",
                    width: "100%",
                    display: "flex",
                    gap: 20,
                    alignItems: "center",
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                      <span style={{ fontSize: 28 }}>{event.icon || (index === 0 ? "🚩" : index === 1 ? "🧧" : "🏆")}</span>
                      <span
                        style={{
                          fontFamily: t.fontFamily,
                          fontWeight: 900,
                          fontSize: 34,
                          color: "#ffcd00",
                          letterSpacing: 1,
                        }}
                      >
                        {event.time}
                      </span>
                    </div>
                    <p
                      style={{
                        fontFamily: t.fontFamily,
                        fontSize: 28,
                        color: "#ffffff",
                        fontWeight: 700,
                        lineHeight: 1.4,
                        margin: 0,
                      }}
                    >
                      {event.desc}
                    </p>
                  </div>

                  {/* Optional Timeline Image Thumbnail */}
                  {event.imageUrl && (
                    <div
                      style={{
                        width: 130,
                        height: 130,
                        borderRadius: 14,
                        overflow: "hidden",
                        border: "2px solid #ffcd00",
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src={event.imageUrl.startsWith("http") ? event.imageUrl : staticFile(event.imageUrl)}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
