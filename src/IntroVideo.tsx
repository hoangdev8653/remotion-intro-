import React from "react";
import { AbsoluteFill, Sequence, Audio, staticFile, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { SceneHook } from "./scenes/SceneHook";
import { SceneIntro } from "./scenes/SceneIntro";
import { SceneContext } from "./scenes/SceneContext";
import { SceneTimeline } from "./scenes/SceneTimeline";
import { SceneImageShowcase } from "./scenes/SceneImageShowcase";
import { SceneQuote } from "./scenes/SceneQuote";
import { SceneComparison } from "./scenes/SceneComparison";
import { SceneFeatures } from "./scenes/SceneFeatures";
import { SceneDidYouKnow } from "./scenes/SceneDidYouKnow";
import { SceneOutro } from "./scenes/SceneOutro";
import { KaraokeSubtitles, SubtitleSegment } from "./components/KaraokeSubtitles";
import { themes, ThemeName } from "./styles/themes";

// HDE Engine Imports
import { HDEOrchestrator } from "./engine/timeline/generator";
import { CameraLens } from "./engine/camera/CameraLens";
import { FXLayer } from "./engine/fx/FXLayer";
import { TextRenderer } from "./engine/typography/TextRenderer";
import { ImageMockup } from "./components/ImageMockup";
import { SFXController } from "./components/SFXController";
import { VintageFilmOverlay, AudioVisualizer } from "./components/EffectsLibrary";
import * as Layouts from "./engine/layout/Layouts";

type HookData = { label: string; highlight: string; desc: string };
type IntroData = { label: string; title: string; highlight?: string; desc: string; imageUrl?: string };
type ContextData = { label: string; title: string; desc: string };
type TimelineEvent = { time: string; desc: string; imageUrl?: string };
type TimelineData = { label: string; title: string; events: TimelineEvent[] };
type ImageShowcaseData = { label: string; caption: string; desc: string; imageUrl: string };
type QuoteData = { label: string; quoteText: string; quoteAuthor: string; imageUrl?: string };
type ComparisonData = { label: string; title: string; oldTitle: string; oldDesc: string; newTitle: string; newDesc: string };
type FeaturesData = { label: string; title: string; features: Array<{ title: string; desc: string; icon: string; imageUrl?: string }> };
type DidYouKnowData = { label: string; desc: string };
type OutroData = { label: string; title: string; highlight: string; desc: string; cta: string; ctaLabel?: string };

export type SceneConfig =
  | { type: "hook"; durationInFrames: number; data: HookData }
  | { type: "intro"; durationInFrames: number; data: IntroData }
  | { type: "context"; durationInFrames: number; data: ContextData }
  | { type: "timeline"; durationInFrames: number; data: TimelineData }
  | { type: "imageShowcase"; durationInFrames: number; data: ImageShowcaseData }
  | { type: "quote"; durationInFrames: number; data: QuoteData }
  | { type: "comparison"; durationInFrames: number; data: ComparisonData }
  | { type: "features"; durationInFrames: number; data: FeaturesData }
  | { type: "didYouKnow"; durationInFrames: number; data: DidYouKnowData }
  | { type: "outro"; durationInFrames: number; data: OutroData };

type Props = {
  voiceoverUrl?: string;
  musicUrl?: string;
  musicVolume?: number;
  scenes?: SceneConfig[];
  subtitles?: SubtitleSegment[];
  style?: ThemeName;
  hdeVersion?: string;
  video?: any;
};

export const IntroVideo: React.FC<Props> = ({
  voiceoverUrl,
  musicUrl,
  musicVolume = 0.15,
  scenes = [],
  subtitles = [],
  style = "modern",
  hdeVersion,
  video,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width, height, fps } = useVideoConfig();

  // Smooth Auto Audio Ducking: ramp volume over 8 frames into/out of each subtitle segment
  const DUCK_RAMP_FRAMES = 8;
  const speechEnvelope = subtitles.reduce((peak, s) => {
    const sStart = Math.round(s.start * fps);
    const sEnd = Math.round(s.end * fps);
    if (frame < sStart - DUCK_RAMP_FRAMES || frame > sEnd + DUCK_RAMP_FRAMES) {
      return peak;
    }
    const attack = interpolate(frame, [sStart - DUCK_RAMP_FRAMES, sStart], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const release = interpolate(frame, [sEnd, sEnd + DUCK_RAMP_FRAMES], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return Math.max(peak, Math.min(attack, release));
  }, 0);

  const duckedVolume = musicVolume * (1 - 0.6 * speechEnvelope);

  // Dynamic background music volume with fade-in, fade-out, and smooth auto-ducking
  const masterFade = musicUrl ? interpolate(
    frame,
    [0, 30, durationInFrames - 45, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  ) : 0;
  const dynamicMusicVolume = duckedVolume * masterFade;

  // Render variables for legacy path
  let accumulatedFrames = 0;
  const theme = themes[style] || themes.modern;

  // Render variables for HDE v1.0 path
  const isHDE = hdeVersion === "1.0" && video;
  const hdeScenes = isHDE ? HDEOrchestrator.generateTimeline({ hdeVersion, video, subtitles }, fps) : [];
  let hdeAccumulated = 0;

  const hdeTheme = isHDE ? hdeScenes[0]?.themeStyles : null;
  const mainBg = isHDE ? hdeTheme?.backgroundColor || "#0a0a0b" : theme.background;
  const mainFont = isHDE ? hdeTheme?.bodyFont || "Inter" : theme.fontFamily;
  const particleColor1 = isHDE ? hdeTheme?.primaryColor || "#ffcc00" : theme.labelColor;
  const particleColor2 = isHDE ? hdeTheme?.highlightColor || "#ff5e62" : theme.highlightColor;

  return (
    <AbsoluteFill
      style={{
        background: mainBg,
        fontFamily: mainFont,
        color: "white",
      }}
    >
      {/* Vintage Film & Light Leak Overlay */}
      <VintageFilmOverlay theme={style} />

      {/* Background Grid Overlay */}
      {theme.gridType === "dots" && (
        <AbsoluteFill
          style={{
            backgroundImage:
              "radial-gradient(rgba(255, 255, 255, 0.05) 1.5px, transparent 1.5px)",
            backgroundSize: "32px 32px",
            opacity: theme.gridOpacity,
          }}
        />
      )}
      
      {theme.gridType === "squares" && (
        <AbsoluteFill
          style={{
            backgroundImage:
              "linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            opacity: theme.gridOpacity,
          }}
        />
      )}

      {/* Decorative ambient light glows */}
      <div
        style={{
          position: "absolute",
          width: 600,
          height: 600,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${theme.glow1} 0%, transparent 70%)`,
          top: "20%",
          left: "-10%",
          filter: "blur(40px)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 600,
          height: 600,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${theme.glow2} 0%, transparent 70%)`,
          bottom: "15%",
          right: "-10%",
          filter: "blur(40px)",
          pointerEvents: "none",
        }}
      />

      {/* High-end floating bokeh/dust particles */}
      {Array.from({ length: 25 }).map((_, i) => {
        const seed = i * 13.7;
        const size = Math.floor(((Math.sin(seed) + 1) / 2) * 12 + 6);
        const startX = ((Math.sin(seed + 1) + 1) / 2) * 100;
        const startY = ((Math.sin(seed + 2) + 1) / 2) * 100;
        const speedY = (((Math.sin(seed + 3) + 1) / 2) * 0.05 + 0.03) * 1.5;
        const speedX = (Math.sin(seed + 4) * 0.02);
        const opacity = ((Math.sin(seed + 5) + 1) / 2) * 0.25 + 0.05;

        const rawY = startY - frame * speedY;
        const rawX = startX + Math.sin(frame / 60 + seed) * 3 + frame * speedX;
        
        const posY = ((rawY % 100) + 100) % 100;
        const posX = ((rawX % 100) + 100) % 100;

        return (
          <div
            key={i}
            style={{
              position: "absolute",
              width: size,
              height: size,
              borderRadius: "50%",
              backgroundColor: i % 2 === 0 ? particleColor1 : particleColor2,
              opacity,
              left: `${posX}%`,
              top: `${posY}%`,
              filter: `blur(${size / 3.5}px)`,
              pointerEvents: "none",
            }}
          />
        );
      })}

      {/* Audio Voiceover */}
      {voiceoverUrl && (
        <Audio src={staticFile(voiceoverUrl)} volume={1.0} />
      )}

      {/* Background Music */}
      {musicUrl && (
        <Audio src={staticFile(musicUrl)} volume={dynamicMusicVolume} />
      )}

      {/* Scenes Rendering Loop */}
      {scenes.map((scene, index) => {
        const TRANSITION_DURATION = 22; // Extended duration (~0.75s) for smooth cinematic cross-fade
        const from = index === 0 ? 0 : accumulatedFrames - TRANSITION_DURATION;
        const duration = scene.durationInFrames;
        
        accumulatedFrames = from + duration;
        const sceneFrame = frame - from;

        // Ultra-smooth cubic-bezier ease-in-out curves
        const entryProgress = interpolate(sceneFrame, [0, TRANSITION_DURATION], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.25, 0.1, 0.25, 1.0),
        });

        const exitProgress = interpolate(sceneFrame, [duration - TRANSITION_DURATION, duration], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.25, 0.1, 0.25, 1.0),
        });

        // Subtle, elegant micro-motions instead of aggressive 180px fast slides
        let translateX = 0;
        let translateY = 0;
        let scale = 1;
        
        const transitionType = index % 3;
        
        if (transitionType === 0) {
          // Pure Smooth Dissolve with subtle gentle scale zoom
          scale = interpolate(entryProgress, [0, 1], [0.97, 1]) * interpolate(exitProgress, [0, 1], [1, 1.03]);
        } else if (transitionType === 1) {
          // Gentle horizontal float (only 25px)
          translateX = interpolate(entryProgress, [0, 1], [25, 0]) + interpolate(exitProgress, [0, 1], [-25, 0]);
          scale = interpolate(entryProgress, [0, 1], [0.98, 1]) * interpolate(exitProgress, [0, 1], [1, 1.02]);
        } else {
          // Gentle vertical rise (only 20px)
          translateY = interpolate(entryProgress, [0, 1], [20, 0]) + interpolate(exitProgress, [0, 1], [-20, 0]);
          scale = interpolate(entryProgress, [0, 1], [0.98, 1]) * interpolate(exitProgress, [0, 1], [1, 1.02]);
        }
        
        const opacity = entryProgress * exitProgress;
        const blurVal = interpolate(entryProgress, [0, 1], [6, 0]) + interpolate(exitProgress, [0, 1], [6, 0]);

        return (
          <Sequence key={index} from={from} durationInFrames={duration}>
            <div
              style={{
                width: "100%",
                height: "100%",
                position: "absolute",
                transform: `translateX(${translateX}px) translateY(${translateY}px) scale(${scale})`,
                opacity,
                filter: blurVal > 0.5 ? `blur(${blurVal}px)` : "none",
              }}
            >
              {scene.type === "hook" && (
                <SceneHook data={scene.data} durationInFrames={duration} theme={style} />
              )}
              {scene.type === "intro" && (
                <SceneIntro data={scene.data} durationInFrames={duration} theme={style} />
              )}
              {scene.type === "context" && (
                <SceneContext data={scene.data} durationInFrames={duration} theme={style} />
              )}
              {scene.type === "timeline" && (
                <SceneTimeline data={scene.data} durationInFrames={duration} theme={style} />
              )}
              {scene.type === "imageShowcase" && (
                <SceneImageShowcase data={scene.data} durationInFrames={duration} theme={style} />
              )}
              {scene.type === "quote" && (
                <SceneQuote data={scene.data} durationInFrames={duration} theme={style} />
              )}
              {scene.type === "comparison" && (
                <SceneComparison data={scene.data} durationInFrames={duration} theme={style} />
              )}
              {scene.type === "features" && (
                <SceneFeatures data={scene.data} durationInFrames={duration} theme={style} />
              )}
              {scene.type === "didYouKnow" && (
                <SceneDidYouKnow data={scene.data} durationInFrames={duration} theme={style} />
              )}
              {scene.type === "outro" && (
                <SceneOutro data={scene.data} durationInFrames={duration} theme={style} />
              )}
            </div>
          </Sequence>
        );
      })}

      {/* Audio Visualizer Waves Overlay (Sóng âm / Nốt nhạc nhảy múa ngay phía trên Karaoke Subtitle) */}
      <div
        style={{
          position: "absolute",
          bottom: 355, // Đặt ở vị trí an toàn ngay trên Karaoke Subtitles (ở bottom: 230px), thoáng đãng & cân đối
          left: 0,
          right: 0,
          zIndex: 45,
          pointerEvents: "none",
          display: "flex",
          justifyContent: "center",
          opacity: 0.85,
        }}
      >
        <AudioVisualizer barCount={28} barColor={theme.labelColor} maxHeight={28} />
      </div>

      {/* Karaoke Subtitles Overlay */}
      {subtitles && subtitles.length > 0 && (
        <KaraokeSubtitles subtitles={subtitles} theme={style} />
      )}
    </AbsoluteFill>
  );
};
