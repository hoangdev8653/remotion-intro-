import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import { ThemeName, themes } from "../styles/themes";

interface Particle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  opacity: number;
}

export const FloatingParticles: React.FC<{ theme?: ThemeName; count?: number }> = ({
  theme = "patriotic",
  count = 30,
}) => {
  const frame = useCurrentFrame();
  const t = themes[theme] || themes.patriotic;
  const particleColor = t.labelColor || "#ffcc00";

  // Generate deterministic particles based on index seed
  const particles = useMemo(() => {
    const list: Particle[] = [];
    for (let i = 0; i < count; i++) {
      const pseudoRand1 = Math.sin(i * 9999 + 1) * 0.5 + 0.5;
      const pseudoRand2 = Math.cos(i * 8888 + 2) * 0.5 + 0.5;
      const pseudoRand3 = Math.sin(i * 7777 + 3) * 0.5 + 0.5;

      list.push({
        x: pseudoRand1 * 100,
        y: pseudoRand2 * 100,
        size: Math.floor(pseudoRand3 * 6) + 3,
        speedY: (pseudoRand1 * 0.6 + 0.2) * -1,
        speedX: (pseudoRand2 - 0.5) * 0.3,
        opacity: pseudoRand3 * 0.5 + 0.25,
      });
    }
    return list;
  }, [count]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        pointerEvents: "none",
        zIndex: 1,
      }}
    >
      {particles.map((p, i) => {
        const currentY = (p.y + (frame * p.speedY * 0.12) % 100 + 100) % 100;
        const currentX = (p.x + Math.sin(frame * 0.03 + i) * 1.5 + 100) % 100;
        const currentOpacity = (Math.sin(frame * 0.05 + i * 2) * 0.3 + 0.7) * p.opacity;

        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${currentX}%`,
              top: `${currentY}%`,
              width: p.size,
              height: p.size,
              borderRadius: "50%",
              backgroundColor: particleColor,
              opacity: currentOpacity,
              boxShadow: `0 0 ${p.size * 2.5}px ${particleColor}`,
              filter: `blur(${p.size > 5 ? 1 : 0}px)`,
            }}
          />
        );
      })}
    </div>
  );
};
