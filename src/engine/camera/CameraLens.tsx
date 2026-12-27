import React from "react";
import { useCurrentFrame, interpolate, spring, Easing } from "remotion";
import { CameraPresetName } from "../types";

interface CameraLensProps {
  preset: CameraPresetName;
  durationInFrames: number;
  fps: number;
  children: React.ReactNode;
}

export const CameraLens: React.FC<CameraLensProps> = ({
  preset,
  durationInFrames,
  fps,
  children,
}) => {
  const frame = useCurrentFrame();

  let zoom = 1.0;
  let translateX = 0;
  let translateY = 0;
  let rotate = 0;
  let transformOrigin = "center center";

  // Easing helper options
  const easeInOut = Easing.bezier(0.25, 0.1, 0.25, 1);
  const easeOutCubic = Easing.out(Easing.cubic);
  const easeInCubic = Easing.in(Easing.cubic);

  switch (preset) {
    case "SlowPush":
      zoom = interpolate(frame, [0, durationInFrames], [1.0, 1.06], {
        easing: easeInOut,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      break;

    case "DramaticPush":
      zoom = interpolate(frame, [0, durationInFrames], [1.0, 1.10], {
        easing: easeOutCubic,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      break;

    case "SlowPull":
      zoom = interpolate(frame, [0, durationInFrames], [1.08, 1.00], {
        easing: easeInOut,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      break;

    case "PanLeft":
      translateX = interpolate(frame, [0, durationInFrames], [30, -30], {
        easing: easeInOut,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      zoom = 1.04;
      break;

    case "PanRight":
      translateX = interpolate(frame, [0, durationInFrames], [-30, 30], {
        easing: easeInOut,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      zoom = 1.04;
      break;

    case "PanUp":
      translateY = interpolate(frame, [0, durationInFrames], [20, -20], {
        easing: easeInOut,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      zoom = 1.04;
      break;

    case "PanDown":
      translateY = interpolate(frame, [0, durationInFrames], [-20, 20], {
        easing: easeInOut,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      zoom = 1.04;
      break;

    case "CornerReveal":
      // Slide diagonally and scale down slowly
      translateX = interpolate(frame, [0, durationInFrames], [-30, 0], { easing: easeInOut });
      translateY = interpolate(frame, [0, durationInFrames], [-30, 0], { easing: easeInOut });
      zoom = interpolate(frame, [0, durationInFrames], [1.08, 1.02], { easing: easeInOut });
      break;

    case "PortraitFocus":
      // Focus on the face (shift origin up)
      transformOrigin = "center 30%";
      zoom = interpolate(frame, [0, durationInFrames], [1.00, 1.08], {
        easing: easeInOut,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      break;

    case "MapJourney":
      // Zoom in deeply towards the center
      zoom = interpolate(frame, [0, durationInFrames], [1.0, 1.12], {
        easing: easeOutCubic,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      break;

    case "TimelineFollow":
      // Slide left slowly as timeline entries emerge
      translateX = interpolate(frame, [0, durationInFrames], [0, -20], {
        easing: easeInOut,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      break;

    case "QuoteFocus":
      zoom = interpolate(frame, [0, durationInFrames], [1.0, 1.04], {
        easing: easeInOut,
      });
      break;

    case "StatisticReveal":
      // Zoom push onto the center
      zoom = interpolate(frame, [0, durationInFrames], [0.99, 1.06], {
        easing: easeOutCubic,
      });
      break;

    case "SlowOrbit":
      // Rotates very subtle
      rotate = interpolate(frame, [0, durationInFrames], [-0.5, 0.5], {
        easing: Easing.linear,
      });
      zoom = 1.04;
      break;

    case "Handheld":
      // High-frequency natural sway vibration (deterministic sin noise)
      translateX = Math.sin(frame * 0.16) * 3 + Math.cos(frame * 0.36) * 1.5;
      translateY = Math.cos(frame * 0.13) * 3 + Math.sin(frame * 0.29) * 1.5;
      rotate = Math.sin(frame * 0.07) * 0.25;
      zoom = 1.03; // Padding zoom
      break;

    case "ShockZoom":
      // Fast zoom in 8 frames
      const zoomProgress = spring({
        frame,
        fps,
        config: { damping: 12, stiffness: 130 },
      });
      zoom = interpolate(zoomProgress, [0, 1], [1.0, 1.10]);
      break;

    case "Freeze":
    case "Hold":
    default:
      zoom = 1.0;
      translateX = 0;
      translateY = 0;
      rotate = 0;
      break;
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        transform: `scale(${zoom}) translateX(${translateX}px) translateY(${translateY}px) rotate(${rotate}deg)`,
        transformOrigin,
        boxSizing: "border-box",
      }}
    >
      {children}
    </div>
  );
};
