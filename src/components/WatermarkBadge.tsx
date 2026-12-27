import React from "react";
import { staticFile } from "remotion";
import { themes, ThemeName } from "../styles/themes";

interface WatermarkBadgeProps {
  channelName?: string;
  theme?: ThemeName;
  themeColor?: string;
  opacity?: number;
}

export const WatermarkBadge: React.FC<WatermarkBadgeProps> = ({
  channelName = "HÔM NAY CÓ GÌ",
  theme = "patriotic",
  themeColor,
  opacity = 0.9,
}) => {
  const badgeColor = themeColor || (themes[theme] ? themes[theme].labelColor : "#ffcc00");

  return (
    <div
      style={{
        position: "absolute",
        top: 135, // Positioned in mobile safe area below TikTok status bar
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 90,
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "10px 26px",
        borderRadius: 36,
        background: "rgba(18, 12, 16, 0.75)",
        backdropFilter: "blur(14px)",
        border: `1.5px solid ${badgeColor}55`,
        opacity,
        boxShadow: `0 8px 30px rgba(0, 0, 0, 0.6), 0 0 20px ${badgeColor}22`,
      }}
    >
      {/* Mini Channel Logo Avatar instead of clock icon */}
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          overflow: "hidden",
          border: `2px solid ${badgeColor}`,
          boxShadow: `0 0 10px ${badgeColor}66`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <img
          src={staticFile("logo.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          onError={(e) => {
            e.currentTarget.src = "https://ui-avatars.com/api/?name=H&background=ffcc00&color=000&bold=true";
          }}
        />
      </div>

      <div
        style={{
          fontSize: 26, // Large clear font for phone screens
          fontWeight: 800,
          color: "#ffffff",
          letterSpacing: 2,
          textTransform: "uppercase",
          textShadow: `0 0 12px ${badgeColor}aa`,
        }}
      >
        {channelName}
      </div>
    </div>
  );
};
