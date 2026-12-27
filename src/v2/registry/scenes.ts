import type { Issue, SceneType, VideoPlan } from "../core/plan.ts";

export type SceneDefinition = {
  id: SceneType;
  labelVi: string;
  purpose: string;
  layouts: readonly string[];
  supportedMotions: readonly string[];
  minDurationMs: number;
  preferredDurationMs: readonly [number, number];
  maxDurationMs: number;
  requiredRoles: readonly string[];
  optionalRoles: readonly string[];
  minAssets: number;
  maxAssets: number;
  captionSafe: boolean;
  componentKey: string;
};

export const SCENE_REGISTRY_VERSION = "2.0.0";
export const sceneRegistry: readonly SceneDefinition[] = [
  { id: "hook", labelVi: "Mở đầu", purpose: "Nêu câu hỏi hoặc ý chính", layouts: ["hook.hero", "hook.split", "hook.full", "hook.typography"], supportedMotions: ["none", "fade", "rise", "slide"], minDurationMs: 2000, preferredDurationMs: [3000, 5000], maxDurationMs: 12000, requiredRoles: [], optionalRoles: ["primary"], minAssets: 0, maxAssets: 1, captionSafe: true, componentKey: "hook" },
  { id: "image-story", labelVi: "Ảnh dẫn chuyện", purpose: "Trình bày ảnh do người dùng cung cấp", layouts: ["image.full", "image.split", "image.editorial", "image.framed"], supportedMotions: ["none", "fade", "ken-burns"], minDurationMs: 3000, preferredDurationMs: [4000, 8000], maxDurationMs: 15000, requiredRoles: [], optionalRoles: ["primary"], minAssets: 0, maxAssets: 1, captionSafe: true, componentKey: "image-story" },
  { id: "text-story", labelVi: "Kể chuyện bằng chữ", purpose: "Giải thích bằng văn bản", layouts: ["text.center", "text.stack", "text.emphasis"], supportedMotions: ["none", "fade", "rise", "stagger"], minDurationMs: 3000, preferredDurationMs: [4000, 8000], maxDurationMs: 15000, requiredRoles: [], optionalRoles: [], minAssets: 0, maxAssets: 0, captionSafe: true, componentKey: "text-story" },
  { id: "comparison", labelVi: "So sánh", purpose: "Đối chiếu đúng hai mục", layouts: ["comparison.stack", "comparison.columns", "comparison.reveal"], supportedMotions: ["none", "fade", "rise", "stagger"], minDurationMs: 4000, preferredDurationMs: [5000, 10000], maxDurationMs: 20000, requiredRoles: [], optionalRoles: ["primary", "secondary"], minAssets: 0, maxAssets: 2, captionSafe: true, componentKey: "comparison" },
  { id: "features", labelVi: "Các điểm chính", purpose: "Hiển thị tối đa bốn điểm", layouts: ["features.cards", "features.step", "features.focus"], supportedMotions: ["none", "fade", "rise", "stagger"], minDurationMs: 4000, preferredDurationMs: [6000, 12000], maxDurationMs: 20000, requiredRoles: [], optionalRoles: ["primary"], minAssets: 0, maxAssets: 1, captionSafe: true, componentKey: "features" },
  { id: "video-clip", labelVi: "Đoạn video", purpose: "Dùng footage do người dùng cung cấp", layouts: ["video.full", "video.split", "video.framed"], supportedMotions: ["none", "fade"], minDurationMs: 2000, preferredDurationMs: [3000, 8000], maxDurationMs: 15000, requiredRoles: ["primary"], optionalRoles: [], minAssets: 1, maxAssets: 1, captionSafe: true, componentKey: "video-clip" },
  { id: "gallery", labelVi: "Thư viện ảnh", purpose: "Trình bày từ hai đến bốn ảnh", layouts: ["gallery.grid", "gallery.stack", "gallery.sequence"], supportedMotions: ["none", "fade", "stagger"], minDurationMs: 4000, preferredDurationMs: [6000, 10000], maxDurationMs: 20000, requiredRoles: [], optionalRoles: ["primary", "secondary"], minAssets: 0, maxAssets: 4, captionSafe: true, componentKey: "gallery" },
  { id: "outro", labelVi: "Kết", purpose: "Kết luận hoặc CTA tùy chọn", layouts: ["outro.minimal", "outro.card", "outro.brand"], supportedMotions: ["none", "fade", "rise"], minDurationMs: 2000, preferredDurationMs: [3000, 5000], maxDurationMs: 12000, requiredRoles: [], optionalRoles: [], minAssets: 0, maxAssets: 0, captionSafe: true, componentKey: "outro" },
];

export const getSceneDefinition = (id: string) => sceneRegistry.find((definition) => definition.id === id);

export function validatePlanRegistryCompatibility(plan: Pick<VideoPlan, "scenes">): Issue[] {
  const issues: Issue[] = [];
  plan.scenes.forEach((scene, index) => {
    const path = `scenes.${index}`;
    const definition = getSceneDefinition(scene.type);
    if (!definition) {
      issues.push({ path: `${path}.type`, message: `Scene type ${scene.type} is not registered`, severity: "error" });
      return;
    }
    if (!definition.layouts.includes(scene.layoutId)) issues.push({ path: `${path}.layoutId`, message: `Layout ${scene.layoutId} is not supported for ${scene.type}`, severity: "error" });
    if (!definition.supportedMotions.includes(scene.motion.id)) issues.push({ path: `${path}.motion.id`, message: `Motion ${scene.motion.id} is not supported for ${scene.type}`, severity: "error" });
    if (scene.durationMs < definition.minDurationMs || scene.durationMs > definition.maxDurationMs) {
      issues.push({ path: `${path}.durationMs`, message: `Duration should be within ${definition.minDurationMs}-${definition.maxDurationMs}ms for ${scene.type}`, severity: "warning" });
    }
    if (scene.assets.length < definition.minAssets || scene.assets.length > definition.maxAssets) {
      issues.push({ path: `${path}.assets`, message: `Expected ${definition.minAssets}-${definition.maxAssets} assets for ${scene.type}`, severity: "error" });
    }
  });
  return issues;
}
