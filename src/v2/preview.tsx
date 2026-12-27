import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Player, type PlayerRef } from "@remotion/player";
import { VideoStudioComposition } from "./composition/VideoStudioComposition";
import { compileTimeline } from "./core/timeline";
import type { AssetCatalogEntry, VideoPlan } from "./core/plan";

type PreviewData = { plan: VideoPlan; assets: AssetCatalogEntry[]; selectedFrame?: number };

function Preview() {
  const [data, setData] = useState<PreviewData | null>(null);
  const [error, setError] = useState("");
  const ref = useRef<PlayerRef>(null);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== "video-studio-preview") return;
      try {
        const next = event.data as PreviewData & { type: string };
        compileTimeline(next.plan);
        setData({ plan: next.plan, assets: next.assets, selectedFrame: next.selectedFrame });
        setError("");
      } catch (cause) { setError(cause instanceof Error ? cause.message : "Preview unavailable"); }
    };
    window.addEventListener("message", receive);
    window.parent.postMessage({ type: "video-studio-preview-ready" }, location.origin);
    return () => window.removeEventListener("message", receive);
  }, []);
  useEffect(() => {
    if (typeof data?.selectedFrame === "number") ref.current?.seekTo(data.selectedFrame);
  }, [data]);
  useEffect(() => {
    const player = ref.current;
    if (!player) return;
    const onFrame = ({ detail }: { detail: { frame: number } }) => {
      window.parent.postMessage({ type: "video-studio-preview-frame", frame: detail.frame }, location.origin);
    };
    player.addEventListener("frameupdate", onFrame);
    return () => player.removeEventListener("frameupdate", onFrame);
  }, [data]);
  if (error) return <div className="notice">{error}</div>;
  if (!data) return <div className="notice">Chọn project để xem trước.</div>;
  const { plan, assets } = data;
  const duration = compileTimeline(plan).durationInFrames;
  return <Player ref={ref} component={VideoStudioComposition} inputProps={{ plan, assets }}
    durationInFrames={duration} fps={plan.canvas.fps} compositionWidth={plan.canvas.width}
    compositionHeight={plan.canvas.height} controls style={{ width: "100%", height: "100%" }} />;
}

createRoot(document.getElementById("root")!).render(<Preview />);
