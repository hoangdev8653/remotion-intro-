/** Only capabilities wired to the V2 renderer belong in this catalog. */
export const videoCapabilities = {
  elements: [
    { id: "numberCounter", use: "A sourced statistic in a text-story graphics scene; count up and ease out." },
    { id: "featureCards", use: "Two to four ideas revealed in sequence." },
    { id: "comparisonCards", use: "Two alternatives or outcomes revealed one after another." },
    { id: "subscribeBell", use: "Animated subscribe button and ringing bell in an outro." },
  ],
  backgrounds: [
    { id: "orbit", use: "Opening, closing and broad concepts." },
    { id: "constellation", use: "Reflective or exploratory ideas." },
    { id: "diagram", use: "Plans, explanations and structured facts." },
  ],
  transitions: ["cut", "crossfade", "slide-left", "slide-right", "wipe", "zoom", "iris", "flip-3d"],
  motion: ["none", "fade", "rise", "slide", "stagger", "ken-burns"],
  layers: { maxPerScene: 16, coordinateSpace: "normalized 0-1", types: ["image", "text", "shape", "line", "overlay"], motion: ["none", "fade", "rise", "slide"], maxMotionDurationMs: 5000 },
  audio: [{ id: "uploaded-sfx", use: "A user-uploaded audio file whose filename starts with sfx-. Use sparingly at a meaningful scene opening." }],
  colorGrades: [],
} as const;

export const capabilityPrompt = JSON.stringify(videoCapabilities);
