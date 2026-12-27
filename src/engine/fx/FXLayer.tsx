import React from "react";
import { useCurrentFrame, interpolate } from "remotion";
import { FXType } from "../types";

interface FXLayerProps {
  effects: FXType[];
  intensity?: "low" | "medium" | "high";
  themeColor?: string;
}

export const FXLayer: React.FC<FXLayerProps> = ({
  effects,
  intensity = "low",
  themeColor = "#ffffff",
}) => {
  const frame = useCurrentFrame();

  const multiplier = intensity === "high" ? 1.6 : intensity === "medium" ? 1.15 : 0.65;

  return (
    <>
      {/* Vignette - radial lens shadow */}
      {effects.includes("vignette") && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(circle, transparent 55%, rgba(0,0,0,0.85) 120%)",
            opacity: 0.7 * multiplier,
            pointerEvents: "none",
            zIndex: 10,
          }}
        />
      )}

      {/* Film Grain - vintage film noise */}
      {effects.includes("film_grain") && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
            opacity: 0.05 * multiplier,
            pointerEvents: "none",
            mixBlendMode: "overlay",
            transform: `translate(${(Math.sin(frame * 1.8) * 12).toFixed(1)}px, ${(Math.cos(frame * 2.3) * 12).toFixed(1)}px)`,
            zIndex: 11,
          }}
        />
      )}

      {/* Paper Texture - vintage look */}
      {effects.includes("paper_texture") && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Cfilter id='paper'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.04' numOctaves='5' result='noise'/%3E%3CfeColorMatrix type='matrix' values='0.9 0 0 0 0.05 0 0.85 0 0 0.05 0 0 0.75 0 0.05 0 0 0 1 0' in='noise'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23paper)'/%3E%3C/svg%3E")`,
            opacity: 0.08 * multiplier,
            pointerEvents: "none",
            mixBlendMode: "multiply",
            zIndex: 9,
          }}
        />
      )}

      {/* Light Leak - colorful lens reflection */}
      {effects.includes("light_leak") && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(circle at 15% 15%, ${themeColor}55 0%, transparent 60%)`,
            mixBlendMode: "screen",
            opacity: interpolate(Math.sin(frame * 0.04), [-1, 1], [0.08, 0.35]) * multiplier,
            pointerEvents: "none",
            zIndex: 12,
          }}
        />
      )}

      {/* Fog - smoky white atmosphere */}
      {effects.includes("fog") && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(to top, rgba(200,200,205,0.18) 0%, transparent 70%)",
            opacity: interpolate(Math.sin(frame * 0.02), [-1, 1], [0.4, 0.9]) * multiplier,
            pointerEvents: "none",
            filter: "blur(20px)",
            zIndex: 8,
          }}
        />
      )}

      {/* Glow - soft radial glow bloom */}
      {effects.includes("glow") && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            boxShadow: `inset 0 0 80px ${themeColor}22`,
            pointerEvents: "none",
            opacity: interpolate(Math.sin(frame * 0.08), [-1, 1], [0.3, 0.7]) * multiplier,
            zIndex: 7,
          }}
        />
      )}

      {/* Noise - digital screen static */}
      {effects.includes("noise") && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "rgba(0, 0, 0, 0.15)",
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='1'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23f)'/%3E%3C/svg%3E")`,
            opacity: 0.12 * multiplier,
            mixBlendMode: "color-burn",
            transform: `scale(${1 + Math.sin(frame * 5) * 0.01})`,
            pointerEvents: "none",
            zIndex: 11,
          }}
        />
      )}

      {/* Smoke - floating dynamic clouds */}
      {effects.includes("smoke") && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(ellipse at bottom, rgba(80,80,80,0.2) 0%, transparent 60%)",
            transform: `translateY(${(-frame * 1.5) % 200}px) scale(${1 + (frame * 0.002)})`,
            filter: "blur(30px)",
            opacity: 0.8 * multiplier,
            pointerEvents: "none",
            zIndex: 8,
          }}
        />
      )}

      {/* Dust Particles - floating bokeh seeds */}
      {(effects.includes("dust") || effects.includes("particle_field")) && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            zIndex: 13,
            opacity: multiplier,
          }}
        >
          {Array.from({ length: effects.includes("particle_field") ? 32 : 14 }).map((_, i) => {
            const size = ((i * 3) % 12) + 4;
            // Deterministic path calculations
            const xSeed = Math.sin(i * 1.45) * 540 + 540;
            const ySeed = ((frame * (1.1 + (i % 3) * 0.3) + i * 85) % 1920);
            
            const sway = Math.sin(frame * 0.03 + i) * 20;
            const pOpacity = interpolate(ySeed, [0, 200, 1720, 1920], [0, 0.45, 0.45, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });

            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: xSeed + sway,
                  bottom: ySeed,
                  width: size,
                  height: size,
                  borderRadius: "50%",
                  backgroundColor: themeColor,
                  opacity: pOpacity,
                  filter: effects.includes("particle_field") ? `blur(${size / 4}px)` : `blur(1.5px)`,
                  boxShadow: `0 0 6px ${themeColor}77`,
                }}
              />
            );
          })}
        </div>
      )}
    </>
  );
};
