import React, { useMemo } from "react";
import { Img, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { AssetCatalogEntry, VisualLayer } from "../../core/plan.ts";

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export const SceneLayers: React.FC<{
  layers: VisualLayer[];
  assets: AssetCatalogEntry[];
}> = ({ layers, assets }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const assetsById = useMemo(() => new Map(assets.map((asset) => [asset.id, asset])), [assets]);

  return <>
    {[...layers].sort((a, b) => a.zIndex - b.zIndex).map((layer) => {
      const startFrame = Math.round(layer.startMs * fps / 1000);
      const endFrame = Math.round(layer.endMs * fps / 1000);
      if (frame < startFrame || frame >= endFrame) return null;
      const localFrame = frame - startFrame;
      const motionFrames = Math.max(1, Math.round(layer.motion.durationMs * fps / 1000));
      const enter = layer.motion.id === "none" ? 1 : interpolate(localFrame, [0, motionFrames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      const exit = layer.motion.id === "none" ? 1 : interpolate(frame - (endFrame - motionFrames), [0, motionFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      const opacity = layer.motion.id === "fade" ? Math.min(enter, exit) : 1;
      const offset = layer.motion.id === "rise" ? (1 - enter) * 42 + (1 - exit) * -22 : 0;
      const horizontalOffset = layer.motion.id === "slide" ? (1 - enter) * 64 + (1 - exit) * -32 : 0;
      const base: React.CSSProperties = {
        position: "absolute",
        left: `${layer.x * 100}%`,
        top: `${layer.y * 100}%`,
        width: `${layer.width * 100}%`,
        height: `${layer.height * 100}%`,
        zIndex: layer.zIndex,
        opacity: clamp01(opacity),
        transform: `translate(${horizontalOffset}px, ${offset}px)`,
        overflow: "hidden",
        boxSizing: "border-box",
      };

      if (layer.type === "image") {
        const asset = assetsById.get(layer.assetId);
        if (!asset || asset.type !== "image" || asset.status !== "ready") return null;
        return <div key={layer.id} style={base}><Img src={asset.url} style={{ width: "100%", height: "100%", objectFit: layer.fit }} /></div>;
      }
      if (layer.type === "text") {
        return <div key={layer.id} style={{ ...base, color: layer.color, fontSize: layer.fontSize, fontWeight: layer.fontWeight, textAlign: layer.align, lineHeight: 1.15, whiteSpace: "pre-wrap", overflowWrap: "anywhere", display: "flex", alignItems: "center", justifyContent: layer.align === "left" ? "flex-start" : layer.align === "right" ? "flex-end" : "center" }}>{layer.text}</div>;
      }
      if (layer.type === "shape") {
        return <div key={layer.id} style={{ ...base, background: layer.fill, border: layer.stroke ? `${layer.strokeWidth}px solid ${layer.stroke}` : undefined, borderRadius: layer.shape === "circle" ? "50%" : 0 }} />;
      }
      if (layer.type === "line") {
        const horizontal = layer.width >= layer.height;
        return <div key={layer.id} style={{ ...base, height: horizontal ? layer.strokeWidth : "100%", width: horizontal ? "100%" : layer.strokeWidth, background: layer.color }} />;
      }
      return <div key={layer.id} style={{ ...base, background: layer.color, pointerEvents: "none" }} />;
    })}
  </>;
};
