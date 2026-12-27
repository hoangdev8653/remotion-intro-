import React from "react";
import { ThemeName } from "../styles/themes";

interface ThemedIconProps {
  theme: ThemeName;
  variantIndex?: number;
  size?: number;
  color?: string;
  glowColor?: string;
}

export const ThemedIcon: React.FC<ThemedIconProps> = ({
  theme,
  variantIndex = 0,
  size = 120,
  color,
  glowColor,
}) => {
  const iconStyle: React.CSSProperties = {
    width: size,
    height: size,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    filter: `drop-shadow(0 0 16px ${glowColor || color || "rgba(255, 204, 0, 0.6)"})`,
  };

  // Helper for patriotic SVG Star
  if (theme === "patriotic") {
    const activeColor = color || "#ffcc00";
    const subColor = glowColor || "#e63946";
    const idx = variantIndex % 4;

    if (idx === 0) {
      // Imperial Golden Star
      return (
        <div style={iconStyle}>
          <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            <circle cx="50" cy="50" r="46" stroke={subColor} strokeWidth="2.5" strokeDasharray="6 4" opacity="0.6" />
            <path
              d="M50 12 L61 38 L88 38 L66 54 L75 80 L50 64 L25 80 L34 54 L12 38 L39 38 Z"
              fill={activeColor}
              stroke="#ffffff"
              strokeWidth="2"
            />
          </svg>
        </div>
      );
    }
    if (idx === 1) {
      // Dong Son Bronze Drum Motif
      return (
        <div style={iconStyle}>
          <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            <circle cx="50" cy="50" r="44" stroke={activeColor} strokeWidth="3" />
            <circle cx="50" cy="50" r="32" stroke={activeColor} strokeWidth="1.5" strokeDasharray="4 3" />
            <circle cx="50" cy="50" r="14" fill={subColor} opacity="0.8" />
            <path d="M50 18 L50 82 M18 50 L82 50" stroke={activeColor} strokeWidth="2" opacity="0.5" />
          </svg>
        </div>
      );
    }
    if (idx === 2) {
      // Historical Shield
      return (
        <div style={iconStyle}>
          <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            <path
              d="M50 14 L82 24 V50 C82 70 50 86 50 86 C50 86 18 70 18 50 V24 L50 14 Z"
              fill="rgba(230, 57, 70, 0.25)"
              stroke={activeColor}
              strokeWidth="3.5"
            />
            <path d="M50 28 L57 44 L73 44 L60 54 L65 70 L50 60 L35 70 L40 54 L27 44 L43 44 Z" fill={activeColor} />
          </svg>
        </div>
      );
    }
    // Victory Banner / Flag
    return (
      <div style={iconStyle}>
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <path d="M24 16 V84" stroke={activeColor} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M24 20 C40 14 60 30 78 22 V54 C60 62 40 46 24 52 Z" fill={subColor} opacity="0.85" stroke={activeColor} strokeWidth="2" />
        </svg>
      </div>
    );
  }

  if (theme === "classic") {
    const activeColor = color || "#d4af37";
    const idx = variantIndex % 4;

    if (idx === 0) {
      // Elegant Hourglass
      return (
        <div style={iconStyle}>
          <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            <path d="M26 18 H74 M26 82 H74 M32 18 L50 48 L68 18 M32 82 L50 52 L68 82" stroke={activeColor} strokeWidth="3.5" strokeLinejoin="round" />
            <circle cx="50" cy="50" r="4" fill={activeColor} />
          </svg>
        </div>
      );
    }
    if (idx === 1) {
      // Vintage Scroll / Parchment
      return (
        <div style={iconStyle}>
          <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            <rect x="22" y="24" width="56" height="52" rx="4" fill="rgba(212, 175, 55, 0.15)" stroke={activeColor} strokeWidth="3" />
            <path d="M30 36 H70 M30 50 H62 M30 64 H54" stroke={activeColor} strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>
      );
    }
    if (idx === 2) {
      // Royal Crown
      return (
        <div style={iconStyle}>
          <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            <path d="M18 74 L26 34 L42 54 L50 26 L58 54 L74 34 L82 74 Z" fill="rgba(212, 175, 55, 0.2)" stroke={activeColor} strokeWidth="3.5" strokeLinejoin="round" />
            <circle cx="26" cy="28" r="4" fill={activeColor} />
            <circle cx="50" cy="20" r="5" fill={activeColor} />
            <circle cx="74" cy="28" r="4" fill={activeColor} />
          </svg>
        </div>
      );
    }
    // Torch of Knowledge
    return (
      <div style={iconStyle}>
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <path d="M42 50 L46 84 H54 L58 50 Z" stroke={activeColor} strokeWidth="3" fill="rgba(212, 175, 55, 0.2)" />
          <path d="M50 16 C40 30 54 36 50 50 C58 40 60 26 50 16 Z" fill="#e63946" stroke={activeColor} strokeWidth="2" />
        </svg>
      </div>
    );
  }

  if (theme === "cyberpunk") {
    const activeColor = color || "#ccff00";
    const subColor = glowColor || "#ff007f";
    const idx = variantIndex % 4;

    if (idx === 0) {
      // Cyber Orbit / Planet
      return (
        <div style={iconStyle}>
          <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            <circle cx="50" cy="50" r="22" stroke={activeColor} strokeWidth="3" fill="rgba(204, 255, 0, 0.15)" />
            <ellipse cx="50" cy="50" rx="42" ry="14" stroke={subColor} strokeWidth="2.5" transform="rotate(-25 50 50)" />
          </svg>
        </div>
      );
    }
    if (idx === 1) {
      // Atom Orbital Nucleus
      return (
        <div style={iconStyle}>
          <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            <circle cx="50" cy="50" r="7" fill={subColor} />
            <ellipse cx="50" cy="50" rx="40" ry="12" stroke={activeColor} strokeWidth="2" transform="rotate(30 50 50)" />
            <ellipse cx="50" cy="50" rx="40" ry="12" stroke={activeColor} strokeWidth="2" transform="rotate(-30 50 50)" />
            <ellipse cx="50" cy="50" rx="40" ry="12" stroke={subColor} strokeWidth="2" transform="rotate(90 50 50)" />
          </svg>
        </div>
      );
    }
    if (idx === 2) {
      // Neon Lightning
      return (
        <div style={iconStyle}>
          <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            <path d="M54 12 L22 52 H48 L42 88 L78 44 H52 Z" fill={activeColor} stroke={subColor} strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
        </div>
      );
    }
    // Chipset Node
    return (
      <div style={iconStyle}>
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <rect x="26" y="26" width="48" height="48" rx="8" stroke={activeColor} strokeWidth="3" fill="rgba(255, 0, 127, 0.15)" />
          <path d="M50 10 V26 M50 74 V90 M10 50 H26 M74 50 H90 M34 10 V26 M66 10 V26 M10 34 H26 M10 66 H26" stroke={subColor} strokeWidth="2.5" />
        </svg>
      </div>
    );
  }

  // Modern default theme
  const activeColor = color || "#00f2fe";
  const subColor = glowColor || "#ff7a00";
  const idx = variantIndex % 4;

  if (idx === 0) {
    // Trophy
    return (
      <div style={iconStyle}>
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <path d="M30 24 H70 V46 C70 57 61 66 50 66 C39 66 30 57 30 46 Z" fill="rgba(0, 242, 254, 0.15)" stroke={activeColor} strokeWidth="3.5" />
          <path d="M50 66 V82 M34 82 H66" stroke={activeColor} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M30 30 H18 C18 42 28 44 30 44 M70 30 H82 C82 42 72 44 70 44" stroke={subColor} strokeWidth="3" />
        </svg>
      </div>
    );
  }
  if (idx === 1) {
    // Growth Chart
    return (
      <div style={iconStyle}>
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <path d="M18 80 H82 M18 80 V20" stroke={activeColor} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M26 68 L44 48 L60 56 L80 28" stroke={subColor} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M66 28 H80 V42" stroke={subColor} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    );
  }
  if (idx === 2) {
    // Medal Badge
    return (
      <div style={iconStyle}>
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="62" r="22" stroke={activeColor} strokeWidth="3.5" fill="rgba(0, 242, 254, 0.2)" />
          <path d="M36 18 L44 42 M64 18 L56 42" stroke={subColor} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M50 50 L54 58 L62 58 L55 63 L58 71 L50 66 L42 71 L45 63 L38 58 L46 58 Z" fill={activeColor} />
        </svg>
      </div>
    );
  }
  // Energy Flame
  return (
    <div style={iconStyle}>
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
        <path d="M50 14 C35 34 26 50 26 66 C26 79 37 88 50 88 C63 88 74 79 74 66 C74 50 65 34 50 14 Z" fill="rgba(255, 122, 0, 0.25)" stroke={subColor} strokeWidth="3.5" />
        <path d="M50 42 C44 54 40 62 40 70 C40 76 44 80 50 80 C56 80 60 76 60 70 C60 62 56 54 50 42 Z" fill={activeColor} />
      </svg>
    </div>
  );
};
