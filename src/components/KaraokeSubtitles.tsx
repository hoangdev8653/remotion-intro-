import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { themes, ThemeName } from "../styles/themes";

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
  theme: ThemeName;
}

export const KaraokeSubtitles: React.FC<Props> = ({ subtitles, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;

  const t = themes[theme] || themes.modern;

  // Find the active segment
  const activeSegment = subtitles.find(
    (seg) => currentTime >= seg.start && currentTime <= seg.end
  );

  if (!activeSegment || !Array.isArray(activeSegment.words)) {
    return null;
  }

  // Filter out junk words like timestamp fragments (e.g. ".963")
  const isJunkWord = (txt: string) => /^\.\d+$/.test(txt.trim()) || /^[.,:;!?\s]+$/.test(txt.trim());
  const cleanWords = activeSegment.words.filter((w) => !isJunkWord(w.text));

  if (cleanWords.length === 0) {
    return null;
  }

  // Find index of the currently active word
  const activeWordIdx = cleanWords.findIndex(
    (word) => currentTime >= word.start && currentTime <= word.end
  );

  // If no word is active (e.g. pause), find the last spoken word or default to 0
  const lastSpokenIdx = cleanWords.findLastIndex(
    (word) => currentTime > word.end
  );
  const currentIdx = activeWordIdx !== -1 
    ? activeWordIdx 
    : (lastSpokenIdx !== -1 ? lastSpokenIdx : 0);

  // Group words into chunks of 3 words for punchy modern vertical caption style
  const wordsPerChunk = 3;
  const chunkIndex = Math.floor(currentIdx / wordsPerChunk);
  const chunkWords = cleanWords.slice(
    chunkIndex * wordsPerChunk,
    (chunkIndex + 1) * wordsPerChunk
  );

  return (
    <div
      style={{
        position: "absolute",
        bottom: 230, // Positioned at safe bottom zone below scene content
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
          textAlign: "center",
          maxWidth: "95%",
          lineHeight: 1.6,
          background: "transparent", // Removed the red background card
          border: "none",
          padding: 0,
        }}
      >
        {chunkWords.map((word, idx) => {
          const isActive = currentTime >= word.start && currentTime <= word.end;
          const isSpoken = currentTime > word.end;

          return (
            <span
              key={idx}
              style={{
                fontSize: 54, // Larger size for flash captions
                fontWeight: 900,
                fontFamily: t.fontFamily,
                // Active, spoken, and future words colors mapped from theme config
                color: isActive
                  ? t.subActiveColor
                  : isSpoken
                    ? t.subSpokenColor
                    : t.subFutureColor,
                transform: isActive ? "scale(1.15)" : "scale(1)",
                // Heavy outline/glow to be completely readable on any background image
                textShadow: isActive
                  ? `0 0 25px ${t.subActiveColor}cc, 0 4px 12px rgba(0,0,0,0.95), 0 2px 4px rgba(0,0,0,0.9)`
                  : isSpoken
                    ? `0 0 15px ${t.subSpokenColor}66, 0 4px 12px rgba(0,0,0,0.95), 0 2px 4px rgba(0,0,0,0.9)`
                    : "0 4px 12px rgba(0,0,0,0.95), 0 2px 4px rgba(0,0,0,0.9)",
                display: "inline-block",
                margin: "0 12px",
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
