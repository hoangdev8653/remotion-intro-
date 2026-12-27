import React from "react";
import { useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { loadFont } from "@remotion/google-fonts/Merriweather";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";

const { fontFamily: headingFont } = loadFont();
const { fontFamily: bodyFont } = loadInter();
const { fontFamily: statFont } = loadMontserrat();

export type TextType = "H1" | "H2" | "H3" | "Body" | "Quote" | "Statistic" | "Badge";
export type TextAnimation = 
  | "FadeUp" 
  | "FadeDown" 
  | "FadeLeft" 
  | "FadeRight" 
  | "SoftScale" 
  | "Typewriter" 
  | "Counter" 
  | "Underline";

interface TextRendererProps {
  text: string;
  type: TextType;
  animation: TextAnimation;
  startFrame?: number;
  themeStyles: any;
  highlightText?: string;
  customData?: any;
}

export const TextRenderer: React.FC<TextRendererProps> = ({
  text,
  type,
  animation,
  startFrame = 12,
  themeStyles,
  highlightText,
  customData,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // 1. Text Styling Hierarchy
  let fontStyle: React.CSSProperties = {
    lineHeight: 1.25,
    boxSizing: "border-box",
  };

  if (type === "H1") {
    fontStyle.fontFamily = headingFont;
    fontStyle.fontSize = 82;
    fontStyle.fontWeight = 900;
    fontStyle.color = themeStyles.titleColor || "#ffffff";
    fontStyle.textShadow = `0 4px 15px rgba(0,0,0,0.4)`;
  } else if (type === "H2") {
    fontStyle.fontFamily = headingFont;
    fontStyle.fontSize = 58;
    fontStyle.fontWeight = 800;
    fontStyle.color = themeStyles.primaryColor || "#ffcc00";
  } else if (type === "H3" || type === "Body") {
    fontStyle.fontFamily = bodyFont;
    fontStyle.fontSize = 28;
    fontStyle.fontWeight = 400;
    fontStyle.color = "#ececec";
  } else if (type === "Statistic") {
    fontStyle.fontFamily = statFont;
    fontStyle.fontSize = 110;
    fontStyle.fontWeight = 900;
    fontStyle.color = themeStyles.highlightColor || "#00f2fe";
  } else if (type === "Quote") {
    fontStyle.fontFamily = headingFont;
    fontStyle.fontStyle = "italic";
    fontStyle.fontSize = 44;
    fontStyle.color = "#f3f4f6";
  } else if (type === "Badge") {
    fontStyle.fontFamily = bodyFont;
    fontStyle.fontSize = 22;
    fontStyle.fontWeight = 700;
    fontStyle.color = themeStyles.primaryColor || "#ffcc00";
    fontStyle.textTransform = "uppercase";
    fontStyle.letterSpacing = 2;
  }

  // 2. Animated Spring Entry Calculations
  const animProgress = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 15, stiffness: 95 },
  });

  let opacity = interpolate(animProgress, [0, 1], [0, 1]);
  let transform = "none";

  switch (animation) {
    case "FadeUp":
      const yUp = interpolate(animProgress, [0, 1], [30, 0]);
      transform = `translateY(${yUp}px)`;
      break;

    case "FadeDown":
      const yDown = interpolate(animProgress, [0, 1], [-20, 0]);
      transform = `translateY(${yDown}px)`;
      break;

    case "FadeLeft":
      const xLeft = interpolate(animProgress, [0, 1], [35, 0]);
      transform = `translateX(${xLeft}px)`;
      break;

    case "FadeRight":
      const xRight = interpolate(animProgress, [0, 1], [-35, 0]);
      transform = `translateX(${xRight}px)`;
      break;

    case "SoftScale":
      const scaleVal = interpolate(animProgress, [0, 1], [0.96, 1.00]);
      transform = `scale(${scaleVal})`;
      break;

    case "Counter":
      // Handled inline below for rendering digits
      break;

    default:
      break;
  }

  // 3. Highlight text mapping helper
  const renderHighlightedWords = (textStr: string) => {
    if (!highlightText) return <span>{textStr}</span>;

    const words = textStr.split(" ");
    const cleanHighlight = highlightText.replace(/[.,/#!$%^&*;:{}=\-_`~()?"']/g, "").toLowerCase();

    return (
      <>
        {words.map((w, idx) => {
          const cleanW = w.replace(/[.,/#!$%^&*;:{}=\-_`~()?"']/g, "").toLowerCase();
          const isHighlighted = cleanW.includes(cleanHighlight) || cleanHighlight.includes(cleanW);

          return (
            <span
              key={idx}
              style={{
                color: isHighlighted ? themeStyles.highlightColor || "#ffcc00" : undefined,
                marginRight: "0.25em",
                display: "inline-block",
              }}
            >
              {w}
            </span>
          );
        })}
      </>
    );
  };

  // Render Typewriter Effect
  if (animation === "Typewriter") {
    const charsShown = Math.min(
      text.length,
      Math.max(0, Math.floor((frame - startFrame) / 1.5))
    );
    const visibleText = text.slice(0, charsShown);
    const showCursor = Math.floor(frame / 8) % 2 === 0;

    return (
      <div style={{ ...fontStyle }}>
        {visibleText}
        {charsShown < text.length && (
          <span style={{ color: themeStyles.highlightColor || "#ffcc00", marginLeft: 2 }}>▋</span>
        )}
      </div>
    );
  }

  // Render Counter (Statistics)
  if (animation === "Counter") {
    // Parse numeric characters out
    const digitsOnly = text.replace(/[^\d]/g, "");
    const targetValue = digitsOnly ? parseInt(digitsOnly, 10) : 100;
    const fromValue: number = Number(customData?.fromValue || 0);

    const currentValue = interpolate(animProgress, [0, 1], [fromValue, targetValue]);
    const formatted = Math.round(currentValue).toLocaleString("vi-VN");
    
    // Put back any non-numeric symbols (like "+", "%" or " triệu")
    const nonDigits = text.replace(/[\d]/g, "");

    return (
      <div style={{ ...fontStyle, opacity, transform }}>
        {formatted}
        <span style={{ fontSize: "0.6em", marginLeft: 4 }}>{nonDigits}</span>
      </div>
    );
  }

  // Render Underline drawing effect
  if (animation === "Underline") {
    const lineWidth = interpolate(animProgress, [0, 1], [0, 100]);
    return (
      <div style={{ position: "relative", display: "inline-block", ...fontStyle, opacity }}>
        {renderHighlightedWords(text)}
        <div
          style={{
            position: "absolute",
            bottom: -8,
            left: 0,
            height: 4,
            width: `${lineWidth}%`,
            background: themeStyles.primaryColor || "#ffcc00",
            borderRadius: 2,
            boxShadow: `0 0 8px ${(themeStyles.primaryColor || "#ffcc00")}aa`,
          }}
        />
      </div>
    );
  }

  return (
    <div style={{ ...fontStyle, opacity, transform }}>
      {renderHighlightedWords(text)}
    </div>
  );
};
