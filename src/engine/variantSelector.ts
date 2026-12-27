/**
 * Deterministic Hash & Variant Selector Engine
 * Generates consistent yet diverse layout variants for scenes based on video title or date string.
 */

export function hashString(str: string): number {
  let hash = 0;
  if (!str || str.length === 0) return hash;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

export function getVariantIndex(seedKey: string, sceneIndex: number, totalVariants: number): number {
  if (totalVariants <= 1) return 0;
  const hash = hashString(seedKey || "homnaycogi");
  return (hash + sceneIndex * 7) % totalVariants;
}

export function resolveVariantIndex(
  explicitVariant: number | string | undefined,
  seedKey: string,
  sceneIndex: number,
  totalVariants: number
): number {
  if (explicitVariant !== undefined && explicitVariant !== null) {
    if (typeof explicitVariant === "number") {
      return Math.abs(explicitVariant) % totalVariants;
    }
    if (typeof explicitVariant === "string") {
      const parsed = parseInt(explicitVariant, 10);
      if (!isNaN(parsed)) return Math.abs(parsed) % totalVariants;
      if (explicitVariant.includes("horizontal") || explicitVariant.includes("column")) return 0;
      if (explicitVariant.includes("hero") || explicitVariant.includes("giant")) return 1;
      if (explicitVariant.includes("gauge") || explicitVariant.includes("cyber")) return 2;
      if (explicitVariant.includes("ziczac") || explicitVariant.includes("grid")) return 3;
      if (explicitVariant.includes("stacked") || explicitVariant.includes("vertical")) return 4;
    }
  }

  return getVariantIndex(seedKey, sceneIndex, totalVariants);
}
