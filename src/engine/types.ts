export type StoryMode = 
  | 'Timeline' 
  | 'Documentary' 
  | 'Biography' 
  | 'Discovery' 
  | 'Disaster' 
  | 'War' 
  | 'Political' 
  | 'Mystery';

export type StoryBlockType = 
  | 'HOOK' 
  | 'CONTEXT' 
  | 'BUILD_UP' 
  | 'CLIMAX' 
  | 'IMPACT' 
  | 'ENDING';

export type EmotionType = 
  | 'Calm' 
  | 'Curious' 
  | 'Tension' 
  | 'Peak' 
  | 'Relief' 
  | 'Dark' 
  | 'Hope' 
  | 'Wonder' 
  | 'Respect';

export type CameraPresetName = 
  | 'Hold' 
  | 'SlowPush' 
  | 'DramaticPush' 
  | 'SlowPull' 
  | 'PanLeft' 
  | 'PanRight' 
  | 'PanUp' 
  | 'PanDown' 
  | 'CornerReveal' 
  | 'PortraitFocus' 
  | 'MapJourney' 
  | 'TimelineFollow' 
  | 'QuoteFocus' 
  | 'StatisticReveal' 
  | 'SlowOrbit' 
  | 'Handheld' 
  | 'ShockZoom' 
  | 'Freeze';

export type TransitionPreset = 
  | 'HardCut' 
  | 'SoftCut' 
  | 'CrossFade' 
  | 'FadeToBlack' 
  | 'FadeToWhite' 
  | 'TimelineWipe' 
  | 'MapReveal' 
  | 'DocumentReveal' 
  | 'DustDissolve' 
  | 'SmokeBlend' 
  | 'FilmBurn' 
  | 'LightLeak' 
  | 'BlurBlend' 
  | 'FocusShift' 
  | 'ZoomTransition' 
  | 'SlideReveal' 
  | 'StatisticFlip' 
  | 'QuoteDissolve' 
  | 'SlowDarkness' 
  | 'SilentCut';

export type FXType = 
  | 'film_grain' 
  | 'dust' 
  | 'vignette' 
  | 'paper_texture' 
  | 'light_leak' 
  | 'smoke' 
  | 'fog' 
  | 'glow' 
  | 'noise' 
  | 'particle_field';

export type LayoutName = 
  | 'HeroFullscreenLayout' 
  | 'PortraitFocusLayout' 
  | 'TimelineLayout' 
  | 'MapFocusLayout' 
  | 'SplitStoryLayout' 
  | 'DocumentLayout' 
  | 'StatisticLayout' 
  | 'QuoteLayout' 
  | 'MultiAssetLayout' 
  | 'GeographicJourneyLayout' 
  | 'ComparisonLayout' 
  | 'ClosingLayout';

export type AssetType = 
  | 'historical_photo' 
  | 'generated_reconstruction' 
  | 'portrait' 
  | 'map' 
  | 'document' 
  | 'timeline' 
  | 'statistic' 
  | 'illustration' 
  | 'video_footage' 
  | 'background';

export interface HistoricalEventInput {
  title: string;
  category: string;
  importance: 'Global' | 'National' | 'Regional' | 'Local' | 'Minor';
  duration: number; // 30, 60, 90 etc.
  theme?: string;
  storyMode?: StoryMode;
}

export interface SceneDirective {
  id: string;
  type: StoryBlockType;
  duration?: number;
  purpose?: string;
  asset?: string;
  layout?: LayoutName;
  camera?: CameraPresetName;
  text?: {
    title?: string;
    subtitle?: string;
    badge?: string;
    quoteText?: string;
    quoteAuthor?: string;
    bigNumber?: string;
    chartLabel?: string;
    time?: string;
    events?: Array<{
      time: string;
      desc: string;
      imageUrl?: string;
    }>;
  };
  transition?: TransitionPreset;
  fx?: FXType[];
}

export interface StoryBlueprint {
  storyMode: StoryMode;
  importanceLevel: 'Epic' | 'Documentary' | 'Simple' | 'Minimal';
  scenes: SceneDirective[];
}

export interface HDEVideoConfig {
  hdeVersion: string;
  video: {
    title: string;
    category: string;
    importance: 'Global' | 'National' | 'Regional' | 'Local' | 'Minor';
    duration: number;
    theme: string;
    storyMode: StoryMode;
    scenes: SceneDirective[];
  };
  subtitles?: any[];
}
