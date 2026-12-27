import { HistoricalEventInput, StoryBlueprint, StoryMode } from "../types";

export class HDEStoryAnalyzer {
  static analyze(input: HistoricalEventInput): StoryBlueprint {
    // 1. Determine Story Mode based on Category
    let storyMode: StoryMode = "Documentary";
    const category = input.category.toLowerCase();

    if (category.includes("space") || category.includes("astronomy")) {
      storyMode = "Discovery";
    } else if (category.includes("war") || category.includes("military") || category.includes("conflict")) {
      storyMode = "War";
    } else if (category.includes("biography") || category.includes("person") || category.includes("character")) {
      storyMode = "Biography";
    } else if (category.includes("politic") || category.includes("revolution") || category.includes("treaty")) {
      storyMode = "Political";
    } else if (category.includes("science") || category.includes("invention") || category.includes("discovery")) {
      storyMode = "Discovery";
    } else if (category.includes("disaster") || category.includes("epidemic") || category.includes("pandemic")) {
      storyMode = "Disaster";
    } else if (category.includes("mystery") || category.includes("unsolved")) {
      storyMode = "Mystery";
    } else if (input.storyMode) {
      storyMode = input.storyMode;
    }

    // 2. Determine Importance Level mapping
    let importanceLevel: "Epic" | "Documentary" | "Simple" | "Minimal" = "Documentary";
    const importance = input.importance.toLowerCase();

    if (importance === "global") {
      importanceLevel = "Epic";
    } else if (importance === "national") {
      importanceLevel = "Documentary";
    } else if (importance === "regional") {
      importanceLevel = "Simple";
    } else if (importance === "local" || importance === "minor") {
      importanceLevel = "Minimal";
    }

    return {
      storyMode,
      importanceLevel,
      scenes: [], // To be populated by the generator based on acts
    };
  }
}
