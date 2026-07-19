import React from "react";
import { AbsoluteFill, Sequence, Audio, staticFile } from "remotion";
import { Scene1Intro } from "./scenes/Scene1Intro";
import { Scene2WhyCode } from "./scenes/Scene2WhyCode";
import { Scene3Features } from "./scenes/Scene3Features";
import { Scene4Outro } from "./scenes/Scene4Outro";
import { KaraokeSubtitles, SubtitleSegment } from "./components/KaraokeSubtitles";
import { themes } from "./styles/themes";

type Scene1Data = { label: string; title: string; highlight: string; desc: string };
type Scene2Data = { label: string; title: string; oldTitle: string; oldDesc: string; newTitle: string; newDesc: string };
type Scene3Data = { label: string; title: string; features: Array<{ title: string; desc: string; icon: string }> };
type Scene4Data = { label: string; title: string; highlight: string; desc: string; cta: string };

export type SceneConfig =
  | { type: "intro"; durationInFrames: number; data: Scene1Data }
  | { type: "comparison"; durationInFrames: number; data: Scene2Data }
  | { type: "features"; durationInFrames: number; data: Scene3Data }
  | { type: "outro"; durationInFrames: number; data: Scene4Data };

type Props = {
  voiceoverUrl?: string;
  musicUrl?: string;
  musicVolume?: number;
  scenes?: SceneConfig[];
  subtitles?: SubtitleSegment[];
  style?: "modern" | "classic" | "cyberpunk";
};

export const IntroVideo: React.FC<Props> = ({
  voiceoverUrl,
  musicUrl,
  musicVolume = 0.15,
  scenes = [],
  subtitles = [],
  style = "modern",
}) => {
  // Biến chạy tích lũy frame bắt đầu cho các Scene
  let accumulatedFrames = 0;

  // Lấy cấu hình theme hiện tại
  const theme = themes[style] || themes.modern;

  return (
    <AbsoluteFill
      style={{
        background: theme.background,
        fontFamily: theme.fontFamily,
        color: "white",
      }}
    >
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

      {/* Audio Voiceover */}
      {voiceoverUrl && (
        <Audio src={staticFile(voiceoverUrl)} volume={1.0} />
      )}

      {/* Background Music */}
      {musicUrl && (
        <Audio src={staticFile(musicUrl)} volume={musicVolume} />
      )}

      {/* Duyệt qua mảng scenes để tạo Sequence động chồng chéo */}
      {scenes.map((scene, index) => {
        const TRANSITION_DURATION = 15;
        const from = index === 0 ? 0 : accumulatedFrames - TRANSITION_DURATION;
        const duration = scene.durationInFrames;
        
        // Cộng lũy kế cho scene tiếp theo (trừ đi phần transition chồng chéo)
        accumulatedFrames = from + duration;

        return (
          <Sequence key={index} from={from} durationInFrames={duration}>
            {scene.type === "intro" && (
              <Scene1Intro data={scene.data} durationInFrames={duration} theme={style} />
            )}
            {scene.type === "comparison" && (
              <Scene2WhyCode data={scene.data} durationInFrames={duration} theme={style} />
            )}
            {scene.type === "features" && (
              <Scene3Features data={scene.data} durationInFrames={duration} theme={style} />
            )}
            {scene.type === "outro" && (
              <Scene4Outro data={scene.data} durationInFrames={duration} theme={style} />
            )}
          </Sequence>
        );
      })}

      {/* Global Karaoke Subtitles overlay */}
      <KaraokeSubtitles subtitles={subtitles} />
    </AbsoluteFill>
  );
};
