import React from "react";
import { spring, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { ThemeName } from "../styles/themes";

// ==========================================
// 1. DYNAMIC NUMBER COUNTER (Đồng hồ số chạy)
// ==========================================
interface DynamicCounterProps {
  from: number;
  to: number;
  startFrame?: number;
  fontStyle?: React.CSSProperties;
  prefix?: string;
  suffix?: string;
}

export const DynamicCounter: React.FC<DynamicCounterProps> = ({
  from,
  to,
  startFrame = 15,
  fontStyle,
  prefix = "",
  suffix = "",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 15, stiffness: 90 },
  });

  const currentValue = interpolate(progress, [0, 1], [from, to]);
  const formattedValue = Math.round(currentValue).toLocaleString("vi-VN");

  return (
    <span style={{ display: "inline-block", ...fontStyle }}>
      {prefix}
      {formattedValue}
      {suffix}
    </span>
  );
};

// ==========================================
// 2. AUDIO REACTIVE WAVE MOCK (Sóng âm nhảy múa)
// ==========================================
interface AudioVisualizerProps {
  barCount?: number;
  barColor?: string;
  maxHeight?: number;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  barCount = 28,
  barColor = "#ffcc00",
  maxHeight = 90,
}) => {
  const frame = useCurrentFrame();

  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        gap: 6,
        height: maxHeight,
        width: "100%",
        opacity: 0.85,
      }}
    >
      {Array.from({ length: barCount }).map((_, i) => {
        const speed = 0.15;
        const wave1 = Math.sin(frame * speed + i * 0.4) * 0.4;
        const wave2 = Math.cos(frame * (speed * 1.5) - i * 0.2) * 0.3;
        const wave3 = Math.sin(frame * 0.4 + i) * 0.3;
        const noise = wave1 + wave2 + wave3;

        const heightPercent = interpolate(noise, [-1, 1], [15, 100], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

        const barHeight = (heightPercent / 100) * maxHeight;

        return (
          <div
            key={i}
            style={{
              width: 8,
              height: barHeight,
              backgroundColor: barColor,
              borderRadius: 4,
              boxShadow: `0 0 10px ${barColor}44`,
            }}
          />
        );
      })}
    </div>
  );
};

// ==========================================
// 3. CYBER GLITCH TEXT (Hiệu ứng nhiễu kỹ thuật số)
// ==========================================
interface GlitchTextProps {
  text: string;
  fontStyle?: React.CSSProperties;
  color?: string;
  glitchColor1?: string;
  glitchColor2?: string;
}

export const GlitchText: React.FC<GlitchTextProps> = ({
  text,
  fontStyle,
  color = "#ffffff",
  glitchColor1 = "#ff007f",
  glitchColor2 = "#00f2fe",
}) => {
  const frame = useCurrentFrame();

  const hasGlitch = frame % 15 === 0 || frame % 16 === 0 || frame % 22 === 0;
  const shiftX1 = hasGlitch ? Math.sin(frame * 2.3) * 6 : 0;
  const shiftY1 = hasGlitch ? Math.cos(frame * 1.7) * 3 : 0;
  const shiftX2 = hasGlitch ? Math.cos(frame * 3.1) * -6 : 0;
  const shiftY2 = hasGlitch ? Math.sin(frame * 1.1) * -3 : 0;

  return (
    <div
      style={{
        position: "relative",
        display: "inline-block",
        color,
        ...fontStyle,
      }}
    >
      {hasGlitch && (
        <span
          style={{
            position: "absolute",
            left: shiftX1,
            top: shiftY1,
            color: glitchColor2,
            opacity: 0.75,
            width: "100%",
            zIndex: -1,
          }}
        >
          {text}
        </span>
      )}

      <span>{text}</span>

      {hasGlitch && (
        <span
          style={{
            position: "absolute",
            left: shiftX2,
            top: shiftY2,
            color: glitchColor1,
            opacity: 0.75,
            width: "100%",
            zIndex: -2,
          }}
        >
          {text}
        </span>
      )}
    </div>
  );
};

// ==========================================
// 4. PERSPECTIVE 3D WRAPPER (Hiệu ứng lật thẻ 3D)
// ==========================================
interface Perspective3DProps {
  children: React.ReactNode;
  startFrame?: number;
  depth?: number;
}

export const Perspective3D: React.FC<Perspective3DProps> = ({
  children,
  startFrame = 20,
  depth = 150,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 14, stiffness: 85 },
  });

  const rotateY = interpolate(progress, [0, 1], [30, 0]);
  const rotateX = interpolate(progress, [0, 1], [-12, 0]);
  const translateZ = interpolate(progress, [0, 1], [-depth, 0]);
  const scale = interpolate(progress, [0, 1], [0.92, 1]);

  return (
    <div
      style={{
        transform: `perspective(1200px) rotateY(${rotateY}deg) rotateX(${rotateX}deg) translateZ(${translateZ}px) scale(${scale})`,
        transformStyle: "preserve-3d",
        width: "100%",
        height: "100%",
      }}
    >
      {children}
    </div>
  );
};

// ==========================================
// 5. VINTAGE FILM GRAIN & LIGHT LEAK OVERLAY
// ==========================================
export const VintageFilmOverlay: React.FC<{ theme?: ThemeName }> = ({ theme = "classic" }) => {
  const frame = useCurrentFrame();

  // Moving Light Leak sweep across top right
  const leakX = Math.sin(frame * 0.04) * 20 + 75;
  const leakY = Math.cos(frame * 0.03) * 15 + 20;
  const leakOpacity = Math.sin(frame * 0.06) * 0.05 + 0.08;

  const leakColor = theme === "classic" || theme === "patriotic"
    ? "rgba(255, 180, 80, 0.18)"
    : "rgba(0, 242, 254, 0.15)";

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 4,
        overflow: "hidden",
      }}
    >
      {/* Light Leak Glow Sweep */}
      <div
        style={{
          position: "absolute",
          left: `${leakX}%`,
          top: `${leakY}%`,
          width: 500,
          height: 500,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${leakColor} 0%, transparent 70%)`,
          opacity: leakOpacity,
          filter: "blur(45px)",
          transform: "translate(-50%, -50%)",
        }}
      />

      {/* Film Grain Vignette Edge */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          boxShadow: "inset 0 0 120px rgba(0, 0, 0, 0.75)",
          opacity: 0.8,
        }}
      />
    </div>
  );
};
