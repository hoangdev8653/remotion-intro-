import React from "react";
import { AbsoluteFill } from "remotion";

interface SafeZoneWrapperProps {
  children: React.ReactNode;
  style?: React.CSSProperties;
}

export const SafeZoneWrapper: React.FC<SafeZoneWrapperProps> = ({ children, style }) => {
  return (
    <AbsoluteFill
      style={{
        paddingTop: 180,    // HDE Safe Area Top (Clear TikTok search & status bar)
        paddingBottom: 260, // HDE Safe Area Bottom (Clear TikTok bottom controls)
        paddingLeft: 54,    // HDE Safe Area Left (Side margin padding)
        paddingRight: 54,   // HDE Safe Area Right (Side margin padding)
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        alignItems: "center",
        boxSizing: "border-box",
        width: "100%",
        height: "100%",
        ...style,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
