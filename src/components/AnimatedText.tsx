import React from "react";
import { spring, useCurrentFrame, useVideoConfig, interpolate } from "remotion";

interface AnimatedTextProps {
  text: string;
  type?: "word-spring" | "typewriter";
  startFrame?: number;
  staggerFrames?: number;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string | number;
  color?: string;
  textAlign?: "left" | "center" | "right";
  lineHeight?: number;
  highlightText?: string;
  highlightColor?: string;
  shadow?: string;
}

export const AnimatedText: React.FC<AnimatedTextProps> = ({
  text,
  type = "word-spring",
  startFrame = 10,
  staggerFrames = 3,
  fontFamily,
  fontSize,
  fontWeight,
  color,
  textAlign = "center",
  lineHeight = 1.2,
  highlightText,
  highlightColor,
  shadow,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Highlight helper: splits the text to apply highlight styles to specific words
  const renderTextContent = (word: string, isHighlighted: boolean) => {
    return (
      <span style={{ color: isHighlighted && highlightColor ? highlightColor : undefined }}>
        {word}
      </span>
    );
  };

  if (type === "typewriter") {
    // Typewriter reveal: 1 character every 2 frames
    const charsShown = Math.min(
      text.length,
      Math.max(0, Math.floor((frame - startFrame) / 2))
    );
    const visibleText = text.slice(0, charsShown);
    const showCursor = Math.floor(frame / 10) % 2 === 0;

    return (
      <div
        style={{
          fontFamily,
          fontSize,
          fontWeight,
          color,
          textAlign,
          lineHeight,
          textShadow: shadow,
        }}
      >
        {visibleText}
        <span
          style={{
            opacity: showCursor ? 1 : 0,
            color: highlightColor || color,
            marginLeft: 2,
            fontWeight: "bold",
          }}
        >
          ▋
        </span>
      </div>
    );
  }

  // Fallback / default: Staggered spring word reveal
  const words = text.split(" ");

  return (
    <div
      style={{
        fontFamily,
        fontSize,
        fontWeight,
        color,
        textAlign,
        lineHeight,
        textShadow: shadow,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: textAlign === "center" ? "center" : textAlign === "right" ? "flex-end" : "flex-start",
      }}
    >
      {words.map((word, idx) => {
        // Calculate the spring progress for each word with a stagger delay
        const wordStartFrame = startFrame + idx * staggerFrames;
        const progress = spring({
          frame: frame - wordStartFrame,
          fps,
          config: { damping: 12, stiffness: 120 }, // Punchy bouncy physics
        });

        // Translate up slightly (30px -> 0px) and scale up (0.8 -> 1.0)
        const y = interpolate(progress, [0, 1], [30, 0]);
        const scale = interpolate(progress, [0, 1], [0.8, 1]);
        const opacity = interpolate(progress, [0, 1], [0, 1]);

        // Clean up punctuation to check for highlight matches
        const cleanWord = word.replace(/[.,/#!$%^&*;:{}=\-_`~()?"']/g, "").toLowerCase();
        const cleanHighlight = highlightText ? highlightText.replace(/[.,/#!$%^&*;:{}=\-_`~()?"']/g, "").toLowerCase() : "";
        const isHighlighted = cleanHighlight && (cleanWord.includes(cleanHighlight) || cleanHighlight.includes(cleanWord));

        return (
          <span
            key={idx}
            style={{
              display: "inline-block",
              transform: `translateY(${y}px) scale(${scale})`,
              opacity,
              marginRight: "0.25em",
              transformOrigin: "center center",
            }}
          >
            {renderTextContent(word, !!isHighlighted)}
          </span>
        );
      })}
    </div>
  );
};
