export type ThemeName = "modern" | "classic" | "cyberpunk" | "patriotic" | "navy";

export interface ThemeStyles {
  fontFamily: string;
  background: string;
  gridType: "none" | "dots" | "squares";
  gridOpacity: number;
  align: "left" | "center" | "right";
  
  glow1: string;
  glow2: string;
  
  labelColor: string;
  labelBarColor: string;
  titleColor: string;
  highlightColor: string;
  descColor: string;
  
  cardOldBg: string;
  cardOldBorder: string;
  cardOldTitle: string;
  cardOldDesc: string;
  
  cardNewBg: string;
  cardNewBorder: string;
  cardNewTitle: string;
  cardNewDesc: string;
  cardBorderRadius: number;
  
  featItemBg: string;
  featItemBorder: string;
  featItemTitle: string;
  featItemDesc: string;
  featIconBgs: string[];
  
  ctaBoxBg: string;
  ctaBoxBorder: string;
  ctaBoxBorderRadius: number;
  ctaTitleColor: string;
  ctaLinkColor: string;
  
  subActiveColor: string;
  subSpokenColor: string;
  subFutureColor: string;
  subBgColor: string;
}

export const themes: Record<ThemeName, ThemeStyles> = {
  navy: {
    fontFamily: "Outfit, sans-serif",
    background: "radial-gradient(circle at 50% 35%, #0a1738 0%, #040918 60%, #01030a 100%)", // Deep glowing Hanoi midnight sky
    gridType: "dots",
    gridOpacity: 0.3,
    align: "center",
    
    glow1: "rgba(0, 242, 254, 0.12)", // Cyan Radar Wave Glow
    glow2: "rgba(255, 122, 0, 0.08)", // SAM-2 Rocket Fire Glow

    labelColor: "#00f2fe", // Radar Cyan
    labelBarColor: "#ff7a00", // Rocket Orange
    titleColor: "#ffffff",
    highlightColor: "#ff7a00", // Rocket Orange highlight
    descColor: "#d0e4ff",

    cardOldBg: "rgba(0, 242, 254, 0.04)",
    cardOldBorder: "1px solid rgba(0, 242, 254, 0.3)",
    cardOldTitle: "#00f2fe",
    cardOldDesc: "#d0e4ff",
    
    cardNewBg: "rgba(255, 122, 0, 0.06)",
    cardNewBorder: "1px solid rgba(255, 122, 0, 0.35)",
    cardNewTitle: "#ff7a00",
    cardNewDesc: "#ffffff",
    cardBorderRadius: 12,

    featItemBg: "rgba(0, 242, 254, 0.03)",
    featItemBorder: "1px solid rgba(0, 242, 254, 0.15)",
    featItemTitle: "#ffffff",
    featItemDesc: "#b0ccf0",
    featIconBgs: [
      "rgba(0, 242, 254, 0.2)",
      "rgba(255, 122, 0, 0.2)",
      "rgba(0, 242, 254, 0.12)"
    ],

    ctaBoxBg: "rgba(0, 242, 254, 0.04)",
    ctaBoxBorder: "1.5px solid rgba(0, 242, 254, 0.4)",
    ctaBoxBorderRadius: 14,
    ctaTitleColor: "#b0ccf0",
    ctaLinkColor: "#00f2fe",

    subActiveColor: "#00f2fe", // Cyan active word
    subSpokenColor: "#ff7a00", // Orange spoken word
    subFutureColor: "#ffffff",
    subBgColor: "rgba(2, 6, 20, 0.8)",
  },

  modern: {
    fontFamily: "Outfit, sans-serif",
    background: "linear-gradient(135deg, #0b0f19 0%, #030408 100%)",
    gridType: "dots",
    gridOpacity: 0.25,
    align: "center",
    
    glow1: "rgba(0, 242, 254, 0.06)",
    glow2: "rgba(255, 122, 0, 0.04)",

    labelColor: "#00f2fe",
    labelBarColor: "#00f2fe",
    titleColor: "#ffffff",
    highlightColor: "#ff7a00",
    descColor: "#a5b8c0",

    cardOldBg: "rgba(0, 242, 254, 0.03)",
    cardOldBorder: "1px solid rgba(0, 242, 254, 0.25)",
    cardOldTitle: "#00f2fe",
    cardOldDesc: "#a5b8c0",
    
    cardNewBg: "rgba(255, 122, 0, 0.04)",
    cardNewBorder: "1px solid rgba(255, 122, 0, 0.3)",
    cardNewTitle: "#ff7a00",
    cardNewDesc: "#ffffff",
    cardBorderRadius: 16,

    featItemBg: "rgba(255, 255, 255, 0.02)",
    featItemBorder: "1px solid rgba(255, 255, 255, 0.06)",
    featItemTitle: "#ffffff",
    featItemDesc: "#a5b8c0",
    featIconBgs: [
      "rgba(0, 242, 254, 0.15)",
      "rgba(255, 122, 0, 0.15)",
      "rgba(0, 242, 254, 0.1)"
    ],

    ctaBoxBg: "rgba(0, 242, 254, 0.04)",
    ctaBoxBorder: "1.5px solid rgba(0, 242, 254, 0.35)",
    ctaBoxBorderRadius: 18,
    ctaTitleColor: "#a5b8c0",
    ctaLinkColor: "#00f2fe",

    subActiveColor: "#ff7a00",
    subSpokenColor: "#00f2fe",
    subFutureColor: "#ffffff",
    subBgColor: "rgba(0, 0, 0, 0.4)",
  },
  
  classic: {
    fontFamily: "Lora, Georgia, serif", // Classic Serif look
    background: "radial-gradient(circle at 50% 30%, #1a1510 0%, #0c0907 70%, #050403 100%)", // Warm brown parchment tones
    gridType: "none",
    gridOpacity: 0,
    align: "center",
    
    glow1: "rgba(212, 175, 55, 0.04)", // Elegant soft gold glow
    glow2: "rgba(197, 160, 89, 0.03)",

    labelColor: "#d4af37", // Imperial vintage gold
    labelBarColor: "#d4af37",
    titleColor: "#fbf8f3",
    highlightColor: "#e63946", // Vintage crimson
    descColor: "#d5c9be",

    cardOldBg: "rgba(230, 57, 70, 0.05)",
    cardOldBorder: "1px solid rgba(230, 57, 70, 0.2)",
    cardOldTitle: "#e63946",
    cardOldDesc: "#d5c9be",
    
    cardNewBg: "rgba(212, 175, 55, 0.06)",
    cardNewBorder: "1px solid rgba(212, 175, 55, 0.3)",
    cardNewTitle: "#d4af37",
    cardNewDesc: "#eae3d2",
    cardBorderRadius: 4,

    featItemBg: "rgba(212, 175, 55, 0.02)",
    featItemBorder: "1px solid rgba(212, 175, 55, 0.1)",
    featItemTitle: "#fbf8f3",
    featItemDesc: "#c5bba8",
    featIconBgs: [
      "rgba(212, 175, 55, 0.15)",
      "rgba(230, 57, 70, 0.15)",
      "rgba(212, 175, 55, 0.1)"
    ],

    ctaBoxBg: "rgba(212, 175, 55, 0.03)",
    ctaBoxBorder: "1.5px solid rgba(212, 175, 55, 0.4)",
    ctaBoxBorderRadius: 6,
    ctaTitleColor: "#c5bba8",
    ctaLinkColor: "#d4af37",

    subActiveColor: "#d4af37",
    subSpokenColor: "#eae3d2",
    subFutureColor: "#ffffff",
    subBgColor: "rgba(26, 21, 16, 0.6)",
  },
  
  cyberpunk: {
    fontFamily: "Space Grotesk, sans-serif",
    background: "linear-gradient(135deg, #0f051d 0%, #05010a 100%)",
    gridType: "squares",
    gridOpacity: 0.35,
    align: "center",
    
    glow1: "rgba(255, 0, 127, 0.08)",
    glow2: "rgba(204, 255, 0, 0.06)",

    labelColor: "#ff007f",
    labelBarColor: "#ccff00",
    titleColor: "#ffffff",
    highlightColor: "#ccff00",
    descColor: "#d8c7e0",

    cardOldBg: "rgba(255, 0, 127, 0.04)",
    cardOldBorder: "2px solid #ff007f",
    cardOldTitle: "#ff007f",
    cardOldDesc: "#ffffff",
    
    cardNewBg: "rgba(204, 255, 0, 0.04)",
    cardNewBorder: "2px solid #ccff00",
    cardNewTitle: "#ccff00",
    cardNewDesc: "#ffffff",
    cardBorderRadius: 0,

    featItemBg: "rgba(255, 255, 255, 0.02)",
    featItemBorder: "1px solid rgba(255, 0, 127, 0.3)",
    featItemTitle: "#ffffff",
    featItemDesc: "#d8c7e0",
    featIconBgs: [
      "rgba(255, 0, 127, 0.25)",
      "rgba(204, 255, 0, 0.25)",
      "rgba(0, 242, 254, 0.25)"
    ],

    ctaBoxBg: "rgba(255, 0, 127, 0.02)",
    ctaBoxBorder: "1.5px solid rgba(204, 255, 0, 0.35)",
    ctaBoxBorderRadius: 0,
    ctaTitleColor: "#ffffff",
    ctaLinkColor: "#ccff00",

    subActiveColor: "#ccff00",
    subSpokenColor: "#ff007f",
    subFutureColor: "#ffffff",
    subBgColor: "rgba(15, 5, 29, 0.7)",
  },

  patriotic: {
    fontFamily: "Montserrat, sans-serif", // Monumental modern heroic look instead of Lora serif
    background: "radial-gradient(circle at 50% 35%, #3a0006 0%, #120002 60%, #030001 100%)", // Deep glowing crimson red background
    gridType: "none",
    gridOpacity: 0,
    align: "center",
    
    glow1: "rgba(218, 37, 29, 0.12)", // Glowing Vietnam flag red ambient light
    glow2: "rgba(255, 205, 0, 0.08)", // Glowing gold star ambient light

    labelColor: "#ffcd00", // Vietnam national star gold
    labelBarColor: "#da251d", // Vietnam flag red
    titleColor: "#ffffff",
    highlightColor: "#da251d", // Vietnam flag red
    descColor: "#eae3d2",

    cardOldBg: "rgba(218, 37, 29, 0.05)",
    cardOldBorder: "1px solid rgba(218, 37, 29, 0.2)",
    cardOldTitle: "#da251d",
    cardOldDesc: "#eae3d2",
    
    cardNewBg: "rgba(255, 205, 0, 0.06)",
    cardNewBorder: "1px solid rgba(255, 205, 0, 0.3)",
    cardNewTitle: "#ffcd00",
    cardNewDesc: "#eae3d2",
    cardBorderRadius: 6,

    featItemBg: "rgba(255, 205, 0, 0.02)",
    featItemBorder: "1px solid rgba(255, 205, 0, 0.1)",
    featItemTitle: "#ffffff",
    featItemDesc: "#c5bba8",
    featIconBgs: [
      "rgba(255, 205, 0, 0.18)",
      "rgba(218, 37, 29, 0.18)",
      "rgba(255, 205, 0, 0.1)"
    ],

    ctaBoxBg: "rgba(255, 205, 0, 0.03)",
    ctaBoxBorder: "1.5px solid rgba(255, 205, 0, 0.4)",
    ctaBoxBorderRadius: 8,
    ctaTitleColor: "#c5bba8",
    ctaLinkColor: "#ffcd00",

    subActiveColor: "#ffcd00", // Gold active subtitle word
    subSpokenColor: "#da251d", // Red spoken subtitle word
    subFutureColor: "#ffffff",
    subBgColor: "rgba(35, 0, 5, 0.75)",
  }
};
