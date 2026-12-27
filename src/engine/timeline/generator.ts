import { HDEVideoConfig, SceneDirective, LayoutName, CameraPresetName, TransitionPreset, FXType, EmotionType } from "../types";
import { HDEStoryAnalyzer } from "../story/analyzer";
import { HDE_THEMES } from "../theme/themes";

export interface ResolvedScene {
  id: string;
  type: string;
  durationFrames: number;
  layout: LayoutName;
  camera: CameraPresetName;
  transition: TransitionPreset;
  fx: FXType[];
  text: any;
  asset: string;
  secondaryAsset?: string;
  themeStyles: any;
  emotion: EmotionType;
}

export class HDEOrchestrator {
  static generateTimeline(config: HDEVideoConfig, fps = 30): ResolvedScene[] {
    const { video } = config;
    const blueprint = HDEStoryAnalyzer.analyze(video);
    
    // Total video length in frames
    const totalFrames = video.duration * fps;
    const theme = HDE_THEMES[video.theme] || HDE_THEMES.historical_archive;

    // Distribute time shares if scene durations are not explicitly provided
    const rawScenes = video.scenes;
    const explicitTotal = rawScenes.reduce((sum, s) => sum + (s.duration || 0), 0);
    
    let currentLayout: LayoutName = "HeroFullscreenLayout";
    let previousLayout: LayoutName | null = null;

    return rawScenes.map((scene, idx) => {
      // 1. Allocate scene duration in frames
      let sceneDuration = 5 * fps; // Default 5s
      if (scene.duration) {
        sceneDuration = scene.duration * fps;
      } else if (explicitTotal === 0) {
        // Equal share or structured block percent share
        const share = this.getProfileShare(scene.type, rawScenes.length);
        sceneDuration = Math.round(share * totalFrames);
      }

      // 2. Select Layout (enforcing Layout Rotation rule)
      let layout: LayoutName = scene.layout || this.defaultLayoutForType(scene.type, scene.asset);
      if (layout === previousLayout) {
        layout = this.alternativeLayout(layout, scene.asset);
      }
      previousLayout = layout;

      // 3. Select Camera Preset
      let camera: CameraPresetName = scene.camera || this.defaultCameraForLayout(layout, scene.type, blueprint.importanceLevel);

      // 4. Select Emotion Curve
      const emotion = this.getEmotionForType(scene.type, blueprint.storyMode);

      // 5. Select Transition
      const transition: TransitionPreset = scene.transition || this.defaultTransition(scene.type, idx === 0);

      // 6. Select FX Overlay list (capped at 2 active overlays max)
      let fx: FXType[] = scene.fx || [...theme.defaultFX];
      if (scene.type === "CLIMAX") {
        // Climax overrides: increase dramatic flare
        if (!fx.includes("glow")) fx.push("glow");
        if (!fx.includes("vignette")) fx.push("vignette");
      }
      fx = fx.slice(0, 2); // Enforce HDE FX limit constraint (max 2 active overlays)

      return {
        id: scene.id || `scene_${idx}`,
        type: scene.type.toLowerCase(),
        durationFrames: sceneDuration,
        layout,
        camera,
        transition,
        fx,
        text: scene.text || {},
        asset: scene.asset || "",
        secondaryAsset: scene.text?.events?.[1]?.imageUrl || "", // Fallback
        themeStyles: theme,
        emotion,
      };
    });
  }

  private static getProfileShare(type: string, count: number): number {
    // Idealized proportions based on HDE Chapter 2 specifications
    const lowercaseType = type.toLowerCase();
    if (lowercaseType === "hook") return 0.10;
    if (lowercaseType === "context") return 0.20;
    if (lowercaseType === "build_up") return 0.25;
    if (lowercaseType === "climax") return 0.25;
    if (lowercaseType === "impact") return 0.15;
    if (lowercaseType === "ending") return 0.05;
    return 1 / count;
  }

  private static defaultLayoutForType(type: string, asset?: string): LayoutName {
    const lowercaseType = type.toLowerCase();
    if (lowercaseType === "hook" || lowercaseType === "climax") {
      return "HeroFullscreenLayout";
    }
    if (lowercaseType === "context") {
      return asset ? "HeroFullscreenLayout" : "MapFocusLayout";
    }
    if (lowercaseType === "timeline") {
      return "TimelineLayout";
    }
    if (lowercaseType === "quote") {
      return "QuoteLayout";
    }
    if (lowercaseType === "impact") {
      return "StatisticLayout";
    }
    if (lowercaseType === "ending") {
      return "ClosingLayout";
    }
    return "HeroFullscreenLayout";
  }

  private static alternativeLayout(current: LayoutName, asset?: string): LayoutName {
    if (current === "HeroFullscreenLayout") {
      return "SplitStoryLayout";
    }
    if (current === "PortraitFocusLayout") {
      return "HeroFullscreenLayout";
    }
    return "HeroFullscreenLayout";
  }

  private static defaultCameraForLayout(
    layout: LayoutName,
    type: string,
    importance: string
  ): CameraPresetName {
    const lowercaseType = type.toLowerCase();
    
    // Climax overrides camera settings to highest magnitude
    if (lowercaseType === "climax") {
      return "DramaticPush";
    }
    if (lowercaseType === "hook") {
      return "ShockZoom";
    }
    if (lowercaseType === "ending") {
      return "SlowPull";
    }
    if (layout === "PortraitFocusLayout" || layout === "QuoteLayout") {
      return "PortraitFocus";
    }
    if (layout === "MapFocusLayout") {
      return "MapJourney";
    }
    if (layout === "TimelineLayout") {
      return "TimelineFollow";
    }
    if (layout === "StatisticLayout") {
      return "StatisticReveal";
    }

    // Normal layouts fallback to slow pushes/holds based on importance
    if (importance === "Epic" || importance === "Documentary") {
      return "SlowPush";
    }
    return "Hold";
  }

  private static getEmotionForType(type: string, mode: string): EmotionType {
    const lowercaseType = type.toLowerCase();
    if (lowercaseType === "hook") return "Curious";
    if (lowercaseType === "climax") return "Peak";
    if (lowercaseType === "ending") return "Respect";
    if (lowercaseType === "context") return "Calm";
    if (mode === "War") return "Dark";
    return "Calm";
  }

  private static defaultTransition(type: string, isFirst: boolean): TransitionPreset {
    if (isFirst) return "SilentCut";
    const lowercaseType = type.toLowerCase();
    if (lowercaseType === "hook") return "SoftCut";
    if (lowercaseType === "climax") return "BlurBlend";
    if (lowercaseType === "ending") return "FadeToBlack";
    return "CrossFade";
  }
}
