export interface ThemeConfig {
  fontFamily: string;
  background: string;
  gridType: "dots" | "squares" | "none";
  gridOpacity: number;
  align: "left" | "center";
  
  // ambient glow colors
  glow1: string;
  glow2: string;

  // text colors
  labelColor: string;
  labelBarColor: string;
  titleColor: string;
  highlightColor: string;
  descColor: string;

  // comparison card colors (Scene 2)
  cardOldBg: string;
  cardOldBorder: string;
  cardOldTitle: string;
  cardOldDesc: string;
  
  cardNewBg: string;
  cardNewBorder: string;
  cardNewTitle: string;
  cardNewDesc: string;
  cardBorderRadius: number;

  // features list colors (Scene 3)
  featItemBg: string;
  featItemBorder: string;
  featItemTitle: string;
  featItemDesc: string;
  featIconBgs: string[];

  // outro CTA box colors (Scene 4)
  ctaBoxBg: string;
  ctaBoxBorder: string;
  ctaBoxBorderRadius: number;
  ctaTitleColor: string;
  ctaLinkColor: string;
}

export const themes: Record<"modern" | "classic" | "cyberpunk", ThemeConfig> = {
  modern: {
    fontFamily: "Outfit, Inter, Arial, sans-serif",
    background: "radial-gradient(circle at 50% 35%, #0d1b2a 0%, #060e17 60%, #020508 100%)",
    gridType: "dots",
    gridOpacity: 0.6,
    align: "left",
    
    glow1: "rgba(0, 242, 254, 0.05)",
    glow2: "rgba(189, 0, 255, 0.04)",

    labelColor: "#00f2fe",
    labelBarColor: "#00f2fe",
    titleColor: "#ffffff",
    highlightColor: "#ff7a00",
    descColor: "#c3d1d8",

    cardOldBg: "rgba(255, 60, 60, 0.08)",
    cardOldBorder: "1.5px solid rgba(255, 60, 60, 0.25)",
    cardOldTitle: "#ff4d4d",
    cardOldDesc: "#e4cbd3",
    
    cardNewBg: "rgba(0, 242, 254, 0.08)",
    cardNewBorder: "1.5px solid rgba(0, 242, 254, 0.3)",
    cardNewTitle: "#00f2fe",
    cardNewDesc: "#d1edf0",
    cardBorderRadius: 16,

    featItemBg: "rgba(255, 255, 255, 0.03)",
    featItemBorder: "1px solid rgba(255, 255, 255, 0.08)",
    featItemTitle: "#ffffff",
    featItemDesc: "#a5b8c0",
    featIconBgs: [
      "rgba(245, 166, 35, 0.15)",
      "rgba(0, 242, 254, 0.15)",
      "rgba(189, 0, 255, 0.15)"
    ],

    ctaBoxBg: "rgba(0, 242, 254, 0.04)",
    ctaBoxBorder: "2.5px dashed #00f2fe",
    ctaBoxBorderRadius: 18,
    ctaTitleColor: "#a5b8c0",
    ctaLinkColor: "#00f2fe",
  },
  
  classic: {
    fontFamily: "Lora, Georgia, serif",
    background: "radial-gradient(circle at 50% 30%, #1a1510 0%, #0c0907 70%, #050403 100%)",
    gridType: "none", // No tech grid for classic editorial look
    gridOpacity: 0,
    align: "center",
    
    glow1: "rgba(212, 175, 55, 0.04)", // Soft golden ambient glow
    glow2: "rgba(197, 160, 89, 0.03)",

    labelColor: "#d4af37", // Elegant gold
    labelBarColor: "#d4af37",
    titleColor: "#fbf8f3", // Warm off-white
    highlightColor: "#e63946", // Imperial red
    descColor: "#d5c9be", // Warm parchment gray

    cardOldBg: "rgba(230, 57, 70, 0.05)",
    cardOldBorder: "1px solid rgba(230, 57, 70, 0.2)",
    cardOldTitle: "#e63946",
    cardOldDesc: "#d5c9be",
    
    cardNewBg: "rgba(212, 175, 55, 0.06)",
    cardNewBorder: "1px solid rgba(212, 175, 55, 0.3)",
    cardNewTitle: "#d4af37",
    cardNewDesc: "#eae3d2",
    cardBorderRadius: 4, // Sharp formal card corners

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
    ctaBoxBorder: "2px solid #d4af37",
    ctaBoxBorderRadius: 6,
    ctaTitleColor: "#c5bba8",
    ctaLinkColor: "#d4af37",
  },
  
  cyberpunk: {
    fontFamily: "Space Grotesk, sans-serif",
    background: "linear-gradient(135deg, #0f051d 0%, #05010a 100%)",
    gridType: "squares", // Cyberpunk neon grid pattern
    gridOpacity: 0.35,
    align: "left",
    
    glow1: "rgba(255, 0, 127, 0.08)", // Cyberpunk pink glow
    glow2: "rgba(204, 255, 0, 0.06)", // Lime neon glow

    labelColor: "#ff007f", // Neon hot pink
    labelBarColor: "#ccff00", // Neon lime green
    titleColor: "#ffffff",
    highlightColor: "#ccff00", // High contrast neon lime
    descColor: "#d8c7e0",

    cardOldBg: "rgba(255, 0, 127, 0.04)",
    cardOldBorder: "2px solid #ff007f", // Thick neon borders
    cardOldTitle: "#ff007f",
    cardOldDesc: "#ffffff",
    
    cardNewBg: "rgba(204, 255, 0, 0.04)",
    cardNewBorder: "2px solid #ccff00",
    cardNewTitle: "#ccff00",
    cardNewDesc: "#ffffff",
    cardBorderRadius: 0, // Sharp square edges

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
    ctaBoxBorder: "3px double #ccff00",
    ctaBoxBorderRadius: 0,
    ctaTitleColor: "#ffffff",
    ctaLinkColor: "#ccff00",
  }
};
