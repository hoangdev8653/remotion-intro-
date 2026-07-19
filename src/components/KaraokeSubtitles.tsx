import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";

export interface Word {
  text: string;
  start: number;
  end: number;
}

export interface SubtitleSegment {
  start: number;
  end: number;
  words: Word[];
}

interface Props {
  subtitles: SubtitleSegment[];
}

export const KaraokeSubtitles: React.FC<Props> = ({ subtitles }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;

  // Find the active segment
  const activeSegment = subtitles.find(
    (seg) => currentTime >= seg.start && currentTime <= seg.end
  );

  if (!activeSegment) {
    return null;
  }

  return (
    <div
      style={{
        position: "absolute",
        bottom: 340, // Positioned higher up to avoid social media UI overlap
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "0 40px",
        zIndex: 50,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "12px 18px",
          maxWidth: "90%",
          background: "rgba(0, 0, 0, 0.35)",
          backdropFilter: "blur(8px)",
          padding: "16px 28px",
          borderRadius: "20px",
          border: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        {activeSegment.words.map((word, idx) => {
          const isActive = currentTime >= word.start && currentTime <= word.end;
          const isSpoken = currentTime > word.end;

          return (
            <span
              key={idx}
              style={{
                fontSize: 42,
                fontWeight: 900,
                fontFamily: "Outfit, Inter, Arial, sans-serif",
                transition: "all 0.08s ease-in-out",
                // Active word is yellow/gold and scaled up; spoken words are light cyan; future words are white
                color: isActive
                  ? "#ff7a00"
                  : isSpoken
                    ? "#00f2fe"
                    : "#ffffff",
                transform: isActive ? "scale(1.18)" : "scale(1)",
                textShadow: isActive
                  ? "0 0 20px rgba(255, 122, 0, 0.7), 0 2px 4px rgba(0,0,0,0.5)"
                  : isSpoken
                    ? "0 0 10px rgba(0, 242, 254, 0.3), 0 2px 4px rgba(0,0,0,0.5)"
                    : "0 2px 4px rgba(0,0,0,0.5)",
                display: "inline-block",
              }}
            >
              {word.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
