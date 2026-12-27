import { FXType } from "../types";

export interface HDEThemeConfig {
  name: string;
  primaryColor: string;
  secondaryColor: string;
  highlightColor: string;
  backgroundColor: string;
  titleColor: string;
  labelColor: string;
  labelBarColor: string;
  defaultFX: FXType[];
}

export const HDE_THEMES: Record<string, HDEThemeConfig> = {
  historical_archive: {
    name: "Historical Archive",
    primaryColor: "#c2a672", // Sepia Gold
    secondaryColor: "#7e6d4c",
    highlightColor: "#e6b325", // Deep gold
    backgroundColor: "#16130d", // Dark sepia tint
    titleColor: "#ffffff",
    labelColor: "#c2a672",
    labelBarColor: "#c2a672",
    defaultFX: ["film_grain", "dust", "vignette", "paper_texture"],
  },
  
  modern_documentary: {
    name: "Modern Documentary",
    primaryColor: "#00b2fe", // Deep blue accent
    secondaryColor: "#007acc",
    highlightColor: "#ff7b00", // Bright contrast orange
    backgroundColor: "#0d0e12", // Pure tech dark gray
    titleColor: "#ffffff",
    labelColor: "#00b2fe",
    labelBarColor: "#00b2fe",
    defaultFX: ["vignette"],
  },

  war_chronicle: {
    name: "War Chronicle",
    primaryColor: "#939f5c", // Olive khaki
    secondaryColor: "#525c34",
    highlightColor: "#de3a3a", // Blood red
    backgroundColor: "#0a0a0b", // Charcoal black
    titleColor: "#f3f4f6",
    labelColor: "#939f5c",
    labelBarColor: "#de3a3a",
    defaultFX: ["film_grain", "smoke", "vignette"],
  },

  science_discovery: {
    name: "Science Discovery",
    primaryColor: "#00f5d4", // Electric cyan
    secondaryColor: "#00bbf9",
    highlightColor: "#fee440", // Atomic yellow
    backgroundColor: "#080c14", // Navy black
    titleColor: "#ffffff",
    labelColor: "#00f5d4",
    labelBarColor: "#00bbf9",
    defaultFX: ["glow", "vignette"],
  },

  space_exploration: {
    name: "Space Exploration",
    primaryColor: "#9b5de5", // Galactic purple
    secondaryColor: "#f15bb5", // Nebula pink
    highlightColor: "#00f5d4", // Cosmic cyan
    backgroundColor: "#04050a", // Infinite deep black
    titleColor: "#ffffff",
    labelColor: "#9b5de5",
    labelBarColor: "#00f5d4",
    defaultFX: ["particle_field", "glow", "vignette"],
  },

  biography: {
    name: "Biography",
    primaryColor: "#d4af37", // Elegant gold
    secondaryColor: "#a67c00",
    highlightColor: "#e5c158",
    backgroundColor: "#111215", // Classic dark
    titleColor: "#ffffff",
    labelColor: "#d4af37",
    labelBarColor: "#d4af37",
    defaultFX: ["vignette", "dust"],
  },

  disaster: {
    name: "Disaster",
    primaryColor: "#8d99ae", // Cold slate gray
    secondaryColor: "#2b2d42",
    highlightColor: "#ef233c", // Crimson alarm red
    backgroundColor: "#0d0e11", // Pitch dark cold grey
    titleColor: "#e2e8f0",
    labelColor: "#8d99ae",
    labelBarColor: "#ef233c",
    defaultFX: ["fog", "noise", "vignette"],
  },

  political_era: {
    name: "Political Era",
    primaryColor: "#e63946", // Revolution red
    secondaryColor: "#1d3557", // Deep blue
    highlightColor: "#f1faee",
    backgroundColor: "#0f1115",
    titleColor: "#ffffff",
    labelColor: "#e63946",
    labelBarColor: "#1d3557",
    defaultFX: ["vignette", "paper_texture"],
  },

  ancient_civilization: {
    name: "Ancient Civilization",
    primaryColor: "#e9c46a", // Sand gold
    secondaryColor: "#f4a261", // Terracotta orange
    highlightColor: "#e76f51",
    backgroundColor: "#161009", // Dust tomb dark brown
    titleColor: "#f8f1e5",
    labelColor: "#e9c46a",
    labelBarColor: "#f4a261",
    defaultFX: ["film_grain", "paper_texture", "vignette"],
  },

  future_impact: {
    name: "Future Impact",
    primaryColor: "#ff007f", // Neon magenta
    secondaryColor: "#7928ca",
    highlightColor: "#00f2fe", // Cyber cyan
    backgroundColor: "#030303", // Pure void black
    titleColor: "#ffffff",
    labelColor: "#ff007f",
    labelBarColor: "#00f2fe",
    defaultFX: ["glow", "particle_field", "vignette"],
  },
};
