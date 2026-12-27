import React from "react";
import { staticFile, useCurrentFrame, interpolate, OffthreadVideo } from "remotion";

interface ImageMockupProps {
  imageUrl: string;
  type?: "browser" | "social" | "standard";
  title?: string;
  subtitle?: string;
  profileName?: string;
  profileHandle?: string;
  themeColor?: string;
}

export const ImageMockup: React.FC<ImageMockupProps> = ({
  imageUrl,
  themeColor = "#d4af37",
}) => {
  const frame = useCurrentFrame();
  const resolvedSrc = imageUrl.startsWith("http") ? imageUrl : staticFile(imageUrl);
  const isVideo = imageUrl.match(/\.(mp4|webm|mov|mkv)$/i);

  // Highly visible, smooth, continuous Ken Burns scale zoom effect (1.0 to 1.15) for static images
  const kbScale = interpolate(frame, [0, 300], [1.0, 1.15], { extrapolateRight: "clamp" });
  
  // Subtle vertical floating motion to make the image feel alive
  const kbTranslateY = Math.sin(frame / 20) * 8;

  const mediaStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    transform: isVideo ? "none" : `scale(${kbScale})`,
  };

  return (
    <div
      style={{
        width: "84%", // 84% width for impactful visual presence
        maxWidth: "84%",
        height: "100%",
        margin: "0 auto", // Centered horizontally
        borderRadius: 24,
        overflow: "hidden",
        position: "relative",
        transform: `translateY(${kbTranslateY}px)`, // Floating motion
        background: "#0c0d10",
        border: `1.5px solid ${themeColor}66`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxSizing: "border-box",
        boxShadow: `0 25px 50px rgba(0, 0, 0, 0.8), 0 0 35px ${themeColor}25, inset 0 1px 1px rgba(255, 255, 255, 0.2)`,
      }}
    >
      {isVideo ? (
        <OffthreadVideo
          src={resolvedSrc}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          muted
        />
      ) : (
        <img src={resolvedSrc} style={mediaStyle} />
      )}
      
      {/* Dynamic Top Edge Shimmer Accent */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: `linear-gradient(90deg, transparent, ${themeColor}, transparent)`,
        }}
      />

      {/* Subtle Inner Glow Vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          borderRadius: 24,
          boxShadow: "inset 0 0 45px rgba(0,0,0,0.65)",
        }}
      />
    </div>
  );
};
