export type SubtitleFormat = "srt" | "vtt";
export type ParsedCaption = { id: string; startMs: number; endMs: number; text: string; precision: "segment"; source: "srt" | "vtt" };
export type SubtitleParseResult = { segments: ParsedCaption[]; warnings: string[] };

/** Re-time long cues into shorter display segments without changing their wording. */
export function splitLongCaptionSegments<T extends { id: string; startMs: number; endMs: number; text: string }>(segments: T[], maxChars = 68): T[] {
  const output: T[] = [];
  for (const segment of segments) {
    const words = segment.text.trim().split(/\s+/).filter(Boolean);
    const chunks: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && candidate.length > maxChars) { chunks.push(current); current = word; }
      else current = candidate;
    }
    if (current) chunks.push(current);
    if (chunks.length <= 1) { output.push(segment); continue; }
    const totalChars = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    let consumed = 0;
    for (const [index, chunk] of chunks.entries()) {
      const startMs = segment.startMs + Math.round(consumed / totalChars * (segment.endMs - segment.startMs));
      consumed += chunk.length;
      const endMs = index === chunks.length - 1 ? segment.endMs : segment.startMs + Math.round(consumed / totalChars * (segment.endMs - segment.startMs));
      output.push({ ...segment, id: `${segment.id}-${index + 1}`, startMs, endMs, text: chunk });
    }
  }
  return output;
}

function parseTimestamp(value: string, format: SubtitleFormat): number | null {
  const normalized = format === "srt" ? value.replace(",", ".") : value;
  const match = /^(?:(\d{2,}):)?(\d{2}):(\d{2})\.(\d{1,3})$/.exec(normalized.trim());
  if (!match) return null;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const millis = Number(match[4].padEnd(3, "0"));
  if (minutes > 59 || seconds > 59) return null;
  return ((hours * 3600 + minutes * 60 + seconds) * 1000) + millis;
}

export function parseSubtitles(source: string, format: SubtitleFormat): SubtitleParseResult {
  const cleaned = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const blocks = cleaned.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  const segments: ParsedCaption[] = [];
  const warnings: string[] = [];
  for (const [index, block] of blocks.entries()) {
    const lines = block.split("\n").map((line) => line.trimEnd());
    if (format === "vtt" && index === 0 && /^WEBVTT(?:\s|$)/.test(lines[0])) continue;
    const timingIndex = lines.findIndex((line) => line.includes("-->"));
    if (timingIndex < 0) {
      if (!(format === "vtt" && /^(NOTE|STYLE|REGION)(?:\s|$)/.test(lines[0]))) warnings.push(`Block ${index + 1} has no timing line and was skipped`);
      continue;
    }
    const timing = /^\s*(\S+)\s+-->\s+(\S+)/.exec(lines[timingIndex]);
    const startMs = timing ? parseTimestamp(timing[1], format) : null;
    const endMs = timing ? parseTimestamp(timing[2], format) : null;
    if (startMs === null || endMs === null || endMs <= startMs) {
      warnings.push(`Block ${index + 1} has an invalid time range and was skipped`);
      continue;
    }
    const text = lines.slice(timingIndex + 1).join("\n").trim();
    if (!text) { warnings.push(`Block ${index + 1} has no caption text and was skipped`); continue; }
    segments.push({ id: `caption-${String(segments.length + 1).padStart(4, "0")}`, startMs, endMs, text, precision: "segment", source: format });
  }
  return { segments, warnings };
}
