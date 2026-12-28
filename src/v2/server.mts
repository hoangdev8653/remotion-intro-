import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, readdir, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { build } from "esbuild";
import { validateVideoPlan, type AssetCatalogEntry, type VideoPlan } from "./core/plan.ts";
import { compileTimeline, TimelineCompileError } from "./core/timeline.ts";
import { sceneRegistry, validatePlanRegistryCompatibility } from "./registry/scenes.ts";
import { parseSubtitles, splitLongCaptionSegments, type SubtitleFormat } from "./core/subtitles.ts";
import { captionsToSrt, draftCaptionsFromPlan } from "./core/captionDraft.ts";
import { createRulePlan, type RulePlannerInput } from "./core/planner.ts";
import { checkPlanQuality } from "./core/quality.ts";
import { applyAiProposal, generateAiImagePrompts, generateAiProposal, generateAiScript } from "./core/aiDirector.ts";
import { cancelRender, deleteRenderJob, enqueueRender, getRenderJob, getRenderJobLog, initializeRenderQueue, listRenderJobs, openRenderOutput } from "./renderQueue.mts";

const availableThemes = [
  { id: "modern", labelVi: "Hiện đại (Modern)" },
  { id: "classic", labelVi: "Cổ điển (Classic)" },
  { id: "cyberpunk", labelVi: "Công nghệ (Cyberpunk)" },
];

const runFile = promisify(execFile);
const audioAnalysisCache = new Map<string, { meanDb?: number; silences: Array<{ start: number; end: number }> }>();
async function analyzeAudioFile(file: string, cacheKey: string, startMs: number, endMs: number | undefined) {
  const key = `${cacheKey}:${startMs}:${endMs ?? "end"}`;
  const cached = audioAnalysisCache.get(key);
  if (cached) return cached;
  const args = ["-hide_banner", "-nostdin", "-v", "info", "-ss", String(startMs / 1000), "-i", file];
  if (endMs !== undefined) args.push("-t", String((endMs - startMs) / 1000));
  args.push("-af", "silencedetect=noise=-35dB:d=1.2,volumedetect", "-f", "null", "-");
  const { stderr } = await runFile(process.env.FFMPEG_PATH || "ffmpeg", args, { timeout: 45_000, maxBuffer: 4 * 1024 * 1024 });
  const meanMatch = /mean_volume:\s*(-?[\d.]+) dB/.exec(stderr);
  const starts = [...stderr.matchAll(/silence_start:\s*([\d.]+)/g)].map((match) => Number(match[1]));
  const ends = [...stderr.matchAll(/silence_end:\s*([\d.]+)/g)].map((match) => Number(match[1]));
  const result = { meanDb: meanMatch ? Number(meanMatch[1]) : undefined, silences: starts.map((start, index) => ({ start, end: ends[index] ?? (endMs !== undefined ? (endMs - startMs) / 1000 : start) })).filter(({ start, end }) => end - start >= 1.2) };
  if (audioAnalysisCache.size > 100) audioAnalysisCache.clear();
  audioAnalysisCache.set(key, result);
  return result;
}
const dataRoot = process.env.VIDEO_STUDIO_DATA_DIR || path.join(process.env.LOCALAPPDATA || homedir(), process.env.LOCALAPPDATA ? "VideoStudioV2" : ".video-studio-v2");
const port = Number(process.env.VIDEO_STUDIO_PORT || 4317);
const maxUploadBytes = 1024 * 1024 * 1024;
const idPattern = /^[a-zA-Z0-9_-]{1,80}$/;
const projectLocks = new Map<string, Promise<void>>();
// Rebuild when the preview iframe reloads so scene edits are visible without restarting the API.
const getPreviewBundle = () => build({ entryPoints: [fileURLToPath(new URL("./preview.tsx", import.meta.url))], bundle: true, write: false, platform: "browser", format: "iife", jsx: "automatic", loader: { ".woff2": "dataurl", ".woff": "dataurl" } })
  .then((result) => Buffer.from(result.outputFiles[0].contents));
const mimeByExtension: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".mkv": "video/x-matroska", ".webm": "video/webm",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".aac": "audio/aac", ".srt": "application/x-subrip", ".vtt": "text/vtt",
};
type ProjectRecord = { id: string; name: string; language: string; category: string; brief: string; script: string; styleProfileId: string; aspectPreset: string; createdAt: string; updatedAt: string; latestRevision: number };
type AssetRecord = { id: string; projectId: string; type: string; relativePath: string; originalFilename: string; mimeType: string; bytes: number; sha256: string; width?: number; height?: number; durationMs?: number; hasAudio?: boolean; status: "ready" | "invalid"; label: string; tags: string[]; roles: string[]; error?: string; url?: string };

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
const projectDir = (projectId: string) => path.join(dataRoot, "projects", projectId);
const jsonPath = (projectId: string, file: string) => path.join(projectDir(projectId), file);
const sendJson = (res: ServerResponse, status: number, value: unknown) => {
  const body = Buffer.from(JSON.stringify(value));
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": body.length, "cache-control": "no-store" });
  res.end(body);
};
const readJson = async (req: IncomingMessage, limit = 10 * 1024 * 1024): Promise<unknown> => {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > limit) throw new HttpError(413, "Request body is too large");
    chunks.push(Buffer.from(chunk));
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new HttpError(400, "Request body must be valid JSON"); }
};
const writeJsonAtomic = async (file: string, value: unknown) => {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(value, null, 2), "utf8");
  await rename(temporary, file);
};
const readProject = async (id: string): Promise<ProjectRecord> => {
  if (!idPattern.test(id)) throw new HttpError(400, "Invalid project ID");
  try {
    const project = JSON.parse(await readFile(jsonPath(id, "project.json"), "utf8")) as ProjectRecord;
    const revisionFolder = jsonPath(id, "revisions");
    const revisionNumbers = (await readdir(revisionFolder).catch(() => [])).map((name) => /^(\d{6})\.json$/.exec(name)).filter(Boolean).map((match) => Number(match![1]));
    const highestRevision = Math.max(project.latestRevision, ...revisionNumbers);
    if (highestRevision > project.latestRevision) {
      project.latestRevision = highestRevision;
      project.updatedAt = new Date().toISOString();
      await writeJsonAtomic(jsonPath(id, "project.json"), project);
    }
    return project;
  }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new HttpError(404, "Project not found"); throw error; }
};
const withProjectLock = async <T,>(id: string, operation: () => Promise<T>): Promise<T> => {
  const previous = projectLocks.get(id) || Promise.resolve();
  let release: () => void = () => undefined;
  const current = new Promise<void>((resolve) => { release = resolve; });
  projectLocks.set(id, current);
  await previous;
  try { return await operation(); }
  finally {
    release();
    if (projectLocks.get(id) === current) projectLocks.delete(id);
  }
};
const readAssets = async (id: string): Promise<AssetRecord[]> => {
  try { return JSON.parse(await readFile(jsonPath(id, "assets.json"), "utf8")) as AssetRecord[]; }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
};
const validateAssetsAndSaveRevision = async (current: ProjectRecord, input: unknown): Promise<VideoPlan> => {
  const parsed = validateVideoPlan(input);
  if (!parsed.success) throw new HttpError(400, `Invalid plan: ${parsed.errors.map((issue) => issue.path + " " + issue.message).join("; ")}`);
  if (parsed.data.projectId !== current.id) throw new HttpError(409, "Plan projectId does not match route");
  if (parsed.data.revision !== current.latestRevision + 1) throw new HttpError(409, "Revision number changed since project was read");
  const registryErrors = validatePlanRegistryCompatibility(parsed.data).filter((issue) => issue.severity === "error");
  if (registryErrors.length) throw new HttpError(400, `Unsupported plan entries: ${registryErrors.map((issue) => issue.path + " " + issue.message).join("; ")}`);
  const assets = await readAssets(current.id);
  const catalog = new Map(assets.map((asset) => [asset.id, asset]));
  for (const [index, scene] of parsed.data.scenes.entries()) {
    for (const [assetIndex, placement] of scene.assets.entries()) {
      const asset = catalog.get(placement.assetId);
      if (!asset || asset.status !== "ready") throw new HttpError(400, `scenes.${index}.assets.${assetIndex} references a missing or invalid asset`);
      if (scene.type === "video-clip" && asset.type !== "video") throw new HttpError(400, `scenes.${index} requires a video asset`);
      if ((scene.type === "image-story" || scene.type === "gallery") && asset.type !== "image") throw new HttpError(400, `scenes.${index} requires an image asset`);
      if (asset.type !== "image" && asset.type !== "video") throw new HttpError(400, `scenes.${index}.assets.${assetIndex} must reference an image or video asset`);
    }
  }
  for (const track of [parsed.data.audio.voice, parsed.data.audio.music]) {
    if (track) {
      const asset = catalog.get(track.assetId);
      if (!asset || asset.status !== "ready" || asset.type !== "audio") throw new HttpError(400, `Audio track ${track.assetId} is missing or is not a ready audio asset`);
    }
  }
  try { compileTimeline(parsed.data); }
  catch (error) { if (error instanceof TimelineCompileError) throw new HttpError(400, error.message); throw error; }
  const compatible = parsed.data;
  const destination = jsonPath(current.id, path.posix.join("revisions", `${String(compatible.revision).padStart(6, "0")}.json`));
  await writeJsonAtomic(destination, compatible);
  current.latestRevision = compatible.revision;
  current.updatedAt = new Date().toISOString();
  await writeJsonAtomic(jsonPath(current.id, "project.json"), current);
  return compatible;
};
const localRequest = (req: IncomingMessage) => {
  const address = req.socket.remoteAddress || "";
  const host = (req.headers.host || "").split(":")[0].toLowerCase();
  const origin = req.headers.origin;
  let localOrigin = true;
  if (origin) {
    try {
      const parsed = new URL(origin);
      localOrigin = parsed.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname.toLowerCase());
    } catch { localOrigin = false; }
  }
  return (address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1") && ["127.0.0.1", "localhost", "[::1]"].includes(host) && localOrigin;
};
const safeOriginalName = (value: string) => path.basename(value.replaceAll("\\", "/")).replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 160) || "upload.bin";
const safeRelativePath = (value: string) => !path.isAbsolute(value) && !value.split(/[\\/]/).includes("..") && !value.includes(":");

async function probeMedia(file: string) {
  const executable = process.env.FFPROBE_PATH || "ffprobe";
  const { stdout } = await runFile(executable, ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
  const result = JSON.parse(stdout) as { streams?: Array<{ codec_type?: string; width?: number; height?: number }>; format?: { duration?: string } };
  const video = result.streams?.find((stream) => stream.codec_type === "video");
  return { width: video?.width, height: video?.height, durationMs: result.format?.duration ? Math.round(Number(result.format.duration) * 1000) : undefined, hasAudio: result.streams?.some((stream) => stream.codec_type === "audio") || false, hasVideo: !!video };
}

async function importAsset(req: IncomingMessage, project: ProjectRecord, res: ServerResponse) {
  let decodedFileName = "upload.bin";
  try { decodedFileName = decodeURIComponent(String(req.headers["x-file-name"] || "upload.bin")); }
  catch { throw new HttpError(400, "Invalid X-File-Name header encoding"); }
  const filename = safeOriginalName(decodedFileName);
  const extension = path.extname(filename).toLowerCase();
  const mimeType = mimeByExtension[extension];
  const assetType = String(req.headers["x-asset-type"] || "");
  if (!mimeType || !["image", "video", "audio", "subtitle"].includes(assetType)) throw new HttpError(415, "Unsupported media extension or asset type");
  if ((assetType === "image" && !mimeType.startsWith("image/")) || (assetType === "video" && !mimeType.startsWith("video/")) || (assetType === "audio" && !mimeType.startsWith("audio/")) || (assetType === "subtitle" && !["text/vtt", "application/x-subrip"].includes(mimeType))) throw new HttpError(415, "Asset type does not match file extension");
  const id = randomUUID();
  const folder = path.join(projectDir(project.id), "assets", id);
  await mkdir(folder, { recursive: true });
  const storedName = `${id}${extension}`;
  const absolute = path.join(folder, storedName);
  let bytes = 0;
  const digest = createHash("sha256");
  const meter = new Transform({ transform(chunk: Buffer, _encoding, callback) {
    bytes += chunk.length;
    if (bytes > maxUploadBytes) { callback(new HttpError(413, "Asset exceeds 1GB upload limit")); return; }
    digest.update(chunk);
    callback(null, chunk);
  } });
  try { await pipeline(req, meter, createWriteStream(absolute, { flags: "wx" })); }
  catch (error) { await unlink(absolute).catch(() => undefined); throw error; }
  if (bytes === 0) { await unlink(absolute); throw new HttpError(400, "Uploaded asset is empty"); }
  const record: AssetRecord = { id, projectId: project.id, type: assetType, relativePath: path.posix.join("assets", id, storedName), originalFilename: filename, mimeType, bytes, sha256: digest.digest("hex"), status: "ready", label: filename, tags: [], roles: [assetType === "audio" ? "voice" : "context"] };
  if (assetType !== "subtitle") {
    try {
      const probe = await probeMedia(absolute);
      if ((assetType === "image" || assetType === "video") && !probe.hasVideo) throw new Error("Media has no readable video/image stream");
      if (assetType === "audio" && !probe.hasAudio) throw new Error("Media has no readable audio stream");
      Object.assign(record, probe);
    }
    catch (error) { record.status = "invalid"; record.error = error instanceof Error ? error.message : "ffprobe failed"; }
  }
  const assets = await readAssets(project.id);
  assets.push(record);
  await writeJsonAtomic(jsonPath(project.id, "assets.json"), assets);
  record.url = `http://127.0.0.1:${port}/api/projects/${project.id}/assets/${record.id}/content`;
  sendJson(res, record.status === "ready" ? 201 : 422, record);
}

async function serveAsset(req: IncomingMessage, res: ServerResponse, project: ProjectRecord, assetId: string) {
  const record = (await readAssets(project.id)).find((asset) => asset.id === assetId);
  if (!record || record.status !== "ready") throw new HttpError(404, "Ready asset not found");
  if (!safeRelativePath(record.relativePath)) throw new HttpError(500, "Stored asset path failed validation");
  const file = path.resolve(projectDir(project.id), record.relativePath);
  const root = path.resolve(projectDir(project.id)) + path.sep;
  if (!file.startsWith(root)) throw new HttpError(403, "Asset path is outside project directory");
  const info = await stat(file);
  const range = req.headers.range;
  res.setHeader("accept-ranges", "bytes");
  res.setHeader("content-type", record.mimeType);
  res.setHeader("cache-control", "private, max-age=3600");
  if (req.headers.origin) {
    res.setHeader("access-control-allow-origin", req.headers.origin);
    res.setHeader("access-control-allow-headers", "Range");
    res.setHeader("access-control-expose-headers", "Content-Range, Accept-Ranges, Content-Length");
    res.setHeader("vary", "Origin");
  }
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) throw new HttpError(416, "Invalid byte range");
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1;
    if (start > end || start >= info.size) throw new HttpError(416, "Byte range is outside asset");
    res.writeHead(206, { "content-range": `bytes ${start}-${end}/${info.size}`, "content-length": end - start + 1 });
    const stream = createReadStream(file, { start, end });
    stream.on("error", (error) => { if (!res.destroyed) res.destroy(error); });
    stream.pipe(res);
  } else {
    res.writeHead(200, { "content-length": info.size });
    const stream = createReadStream(file);
    stream.on("error", (error) => { if (!res.destroyed) res.destroy(error); });
    stream.pipe(res);
  }
}

const server = createServer(async (req, res) => {
  if (!localRequest(req)) { sendJson(res, 403, { error: "Localhost requests only" }); return; }
  if (req.method === "OPTIONS") {
    const origin = req.headers.origin;
    if (origin) res.setHeader("access-control-allow-origin", origin);
    res.setHeader("access-control-allow-methods", "GET, POST, PATCH, DELETE, OPTIONS");
    res.setHeader("access-control-allow-headers", "Content-Type, Range, X-File-Name, X-Asset-Type");
    res.setHeader("vary", "Origin");
    res.writeHead(204);
    res.end();
    return;
  }
  const url = new URL(req.url || "/", `http://127.0.0.1:${port}`);
  try {
    if (req.method === "GET" && ["/", "/studio", "/studio.js", "/preview", "/preview.js"].includes(url.pathname)) {
      const javascript = url.pathname.endsWith(".js");
      const content = url.pathname === "/preview.js" ? await getPreviewBundle() : await readFile(new URL(url.pathname === "/studio.js" ? "./studio.js" : url.pathname === "/preview" ? "./preview.html" : "./studio.html", import.meta.url));
      res.writeHead(200, { "content-type": javascript ? "text/javascript; charset=utf-8" : "text/html; charset=utf-8", "content-length": content.length, "cache-control": "no-store" });
      res.end(content); return;
    }
    if (req.method === "GET" && url.pathname === "/api/health") { sendJson(res, 200, { ok: true, dataRoot, ffprobe: process.env.FFPROBE_PATH || "ffprobe" }); return; }
    if (req.method === "GET" && url.pathname === "/api/ai/models") {
      try {
        const response = await fetch("http://127.0.0.1:11434/api/tags", { signal: AbortSignal.timeout(4000) });
        if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
        const payload = await response.json() as { models?: Array<{ name?: string }> };
        sendJson(res, 200, { available: true, models: (payload.models || []).map((item) => item.name).filter((name): name is string => !!name) });
      } catch { sendJson(res, 200, { available: false, models: [] }); }
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/registry") { sendJson(res, 200, { scenes: sceneRegistry, themes: availableThemes, transitions: ["cut", "crossfade", "slide-left", "slide-right", "wipe", "zoom", "iris", "flip-3d"] }); return; }
    if (req.method === "GET" && url.pathname === "/api/projects") {
      const root = path.join(dataRoot, "projects");
      await mkdir(root, { recursive: true });
      const projects: ProjectRecord[] = [];
      for (const id of await readdir(root)) { try { projects.push(await readProject(id)); } catch { /* Ignore incomplete project folder */ } }
      sendJson(res, 200, projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/projects") {
      const body = await readJson(req);
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Expected project object");
      const value = body as Record<string, unknown>;
      if (typeof value.name !== "string" || !value.name.trim() || value.name.length > 160) throw new HttpError(400, "Project name must contain 1 to 160 characters");
      const timestamp = new Date().toISOString();
      const project: ProjectRecord = { id: randomUUID(), name: value.name.trim(), language: typeof value.language === "string" ? value.language : "vi", category: typeof value.category === "string" ? value.category : "custom", brief: typeof value.brief === "string" ? value.brief.slice(0, 20_000) : "", script: typeof value.script === "string" ? value.script.slice(0, 200_000) : "", styleProfileId: typeof value.styleProfileId === "string" ? value.styleProfileId : "knowledge", aspectPreset: typeof value.aspectPreset === "string" ? value.aspectPreset : "9:16", createdAt: timestamp, updatedAt: timestamp, latestRevision: 0 };
      await mkdir(path.join(projectDir(project.id), "revisions"), { recursive: true });
      await writeJsonAtomic(jsonPath(project.id, "project.json"), project);
      await writeJsonAtomic(jsonPath(project.id, "assets.json"), []);
      sendJson(res, 201, project);
      return;
    }
    const projectRoute = /^\/api\/projects\/([a-zA-Z0-9_-]{1,80})(?:\/(assets|revisions|captions|plan|ai-plan|renders|quality)(?:\/([a-zA-Z0-9_-]{1,80})(?:\/(content|cancel|log|contact-sheet))?)?)?$/.exec(url.pathname);
    if (!projectRoute) throw new HttpError(404, "Route not found");
    const project = await readProject(projectRoute[1]);
    const section = projectRoute[2];
    const itemId = projectRoute[3];
    if (req.method === "POST" && section === "ai-plan" && !itemId) {
      const body = await readJson(req);
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Expected AI planner input");
      const input = body as Record<string, unknown>;
      let script = typeof input.script === "string" ? input.script.trim() : project.script.trim();
      if (script.length > 18_000) throw new HttpError(400, "AI script must contain at most 18000 characters");
      const modelsResponse = await fetch("http://127.0.0.1:11434/api/tags", { signal: AbortSignal.timeout(4000) }).catch(() => { throw new HttpError(503, "Ollama is unavailable on 127.0.0.1:11434"); });
      if (!modelsResponse.ok) throw new HttpError(503, "Ollama model list is unavailable");
      const modelList = await modelsResponse.json() as { models?: Array<{ name?: string }> };
      const installed = (modelList.models || []).map((item) => item.name).filter((name): name is string => !!name);
      const model = typeof input.model === "string" ? input.model : installed[0];
      if (!model || !installed.includes(model)) throw new HttpError(400, "Choose an installed Ollama model");
      const generatedScript = !script;
      if (generatedScript) {
        try { script = await generateAiScript({ model, topic: project.name, brief: project.brief, language: project.language, signal: AbortSignal.timeout(180_000) }); }
        catch (error) { throw new HttpError(502, `Ollama could not write a script: ${error instanceof Error ? error.message : String(error)}`); }
      }
      const assets = await readAssets(project.id);
      const catalog = assets.map((asset) => ({ id: asset.id, type: asset.type as AssetCatalogEntry["type"], status: asset.status, url: asset.originalFilename, mimeType: asset.mimeType, durationMs: asset.durationMs, width: asset.width, height: asset.height, hasAudio: asset.hasAudio }));
      const latest = project.latestRevision ? JSON.parse(await readFile(jsonPath(project.id, path.posix.join("revisions", `${String(project.latestRevision).padStart(6, "0")}.json`)), "utf8")) as VideoPlan : undefined;
      const draftParsed = input.existingPlan === undefined ? undefined : validateVideoPlan(input.existingPlan);
      if (draftParsed && !draftParsed.success) throw new HttpError(400, "Current editor draft is invalid; save or correct it before AI planning");
      const draft = draftParsed?.success ? draftParsed.data : undefined;
      if (draft && draft.projectId !== project.id) throw new HttpError(409, "Editor draft belongs to another project");
      const previous = draft || latest;
      const autoStoryboard = generatedScript || input.autoStoryboard === true;
      const seed = typeof input.seed === "string" && input.seed.trim() ? input.seed.trim() : `${project.id}:${Date.now()}`;
      let base;
      try {
        base = input.useExistingTimeline === true && !autoStoryboard && previous ? {
          plan: { ...structuredClone(previous), id: `${project.id}-revision-${project.latestRevision + 1}`, revision: project.latestRevision + 1,
            themeId: typeof input.themeId === "string" ? input.themeId : previous.themeId, createdAt: new Date().toISOString() }, warnings: [] as string[],
        } : createRulePlan({ projectId: project.id, projectName: project.name, script, assets: catalog,
          profileId: typeof input.profileId === "string" ? input.profileId as RulePlannerInput["profileId"] : project.styleProfileId as RulePlannerInput["profileId"],
          themeId: typeof input.themeId === "string" ? input.themeId : undefined,
          targetDurationMs: autoStoryboard ? 75_000 : typeof input.targetDurationMs === "number" ? input.targetDurationMs : undefined,
          durationPolicy: !autoStoryboard && input.durationPolicy === "match-voice" ? "match-voice" : "manual",
          voiceAssetId: autoStoryboard ? undefined : typeof input.voiceAssetId === "string" ? input.voiceAssetId : previous?.audio.voice?.assetId,
          captionSegments: input.useExistingTimeline === true ? previous?.captions.segments : undefined, seed, revision: project.latestRevision + 1,
          existingScenes: autoStoryboard ? undefined : previous?.scenes, preserveLocked: !autoStoryboard && input.preserveLocked !== false });
      } catch (error) { throw new HttpError(400, error instanceof Error ? error.message : "Invalid AI planning input"); }
      let aiPlan;
      try {
        const proposal = await generateAiProposal({ model, script, base: base.plan, assets: catalog, autoStoryboard, signal: AbortSignal.timeout(300_000) });
        aiPlan = applyAiProposal(base.plan, proposal, catalog, model, input.useExistingTimeline === true && !autoStoryboard, autoStoryboard, script, autoStoryboard);
        const imagePrompts = await generateAiImagePrompts({ model, topic: project.name, scenes: aiPlan.scenes, themeId: aiPlan.themeId, visualRationale: aiPlan.creativeDirection?.visualRationale, signal: AbortSignal.timeout(180_000) });
        aiPlan.scenes.forEach((scene, index) => { if (imagePrompts.has(index + 1)) scene.data.imagePrompt = imagePrompts.get(index + 1)!; });
        if (generatedScript) script = aiPlan.scenes.map((scene) => scene.speakerText || "").filter(Boolean).join("\n\n");
        if (previous?.audio.music) aiPlan.audio.music = previous.audio.music;
        // Narration is the source of the editable SRT draft. Imported captions only remain
        // when the timeline is intentionally unchanged.
        if (!autoStoryboard && input.useExistingTimeline === true && previous?.captions.segments.some((segment) => segment.source === "srt" || segment.source === "vtt" || segment.source === "user")) aiPlan.captions = previous.captions;
        else aiPlan.captions = { ...aiPlan.captions, enabled: true, offsetMs: 0, segments: draftCaptionsFromPlan(aiPlan) };
      } catch (error) { throw new HttpError(502, error instanceof Error ? error.message : "Ollama planning failed"); }
      await withProjectLock(project.id, async () => {
        const current = await readProject(project.id);
        if (current.latestRevision !== project.latestRevision) throw new HttpError(409, "Project changed during AI generation; please retry");
        const saved = await validateAssetsAndSaveRevision(current, aiPlan);
        current.script = script;
        current.styleProfileId = aiPlan.styleProfileId;
        await writeJsonAtomic(jsonPath(current.id, "project.json"), current);
        sendJson(res, 201, { plan: saved, script, generatedScript, warnings: [...(autoStoryboard ? [] : base.warnings), "AI scene content should be reviewed for factual accuracy."], model });
      });
      return;
    }
    if (req.method === "POST" && section === "quality" && !itemId) {
      const body = await readJson(req);
      const parsed = validateVideoPlan((body as { plan?: unknown })?.plan);
      if (!parsed.success) throw new HttpError(400, `Invalid plan: ${parsed.errors.map((issue) => `${issue.path} ${issue.message}`).join("; ")}`);
      if (parsed.data.projectId !== project.id) throw new HttpError(409, "Plan projectId does not match route");
      const assets = await readAssets(project.id);
      const issues = checkPlanQuality(parsed.data, assets.map((asset) => ({ id: asset.id, type: asset.type as "image" | "video" | "audio" | "subtitle", status: asset.status, url: asset.url || "", mimeType: asset.mimeType, durationMs: asset.durationMs, width: asset.width, height: asset.height, hasAudio: asset.hasAudio })));
      const inspectTrack = async (track: NonNullable<VideoPlan["audio"]["voice"]>) => {
        const asset = assets.find((item) => item.id === track.assetId && item.status === "ready" && item.type === "audio");
        if (!asset) return undefined;
        return analyzeAudioFile(path.join(projectDir(project.id), asset.relativePath), asset.sha256, track.trimInMs, track.trimOutMs).catch(() => undefined);
      };
      const voice = parsed.data.audio.voice;
      const music = parsed.data.audio.music;
      const [voiceAnalysis, musicAnalysis] = await Promise.all([voice ? inspectTrack(voice) : undefined, music && voice ? inspectTrack(music) : undefined]);
      if (voiceAnalysis && voice) {
        for (const silence of voiceAnalysis.silences.slice(0, 5))
          issues.push({ level: "warning", code: "voice-silence", message: `Voice im lặng ${(silence.end - silence.start).toFixed(1)}s tại ${(silence.start + voice.trimInMs / 1000).toFixed(1)}s.` });
      }
      if (voiceAnalysis?.meanDb !== undefined && musicAnalysis?.meanDb !== undefined && voice && music && voice.gain > 0 && music.gain > 0) {
        const voiceDb = voiceAnalysis.meanDb + 20 * Math.log10(voice.gain);
        const musicDb = musicAnalysis.meanDb + 20 * Math.log10(music.gain);
        if (musicDb > voiceDb - 6) issues.push({ level: "warning", code: "music-loudness", message: `Mức nhạc trung bình (${musicDb.toFixed(1)} dB) có thể lấn voice (${voiceDb.toFixed(1)} dB).` });
      }
      sendJson(res, 200, issues);
      return;
    }
    if (req.method === "PATCH" && !section) {
      await withProjectLock(project.id, async () => {
        const current = await readProject(project.id);
        const body = await readJson(req);
        if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Expected project patch object");
        const patch = body as Record<string, unknown>;
        if (patch.name !== undefined) {
          if (typeof patch.name !== "string" || !patch.name.trim() || patch.name.length > 160) throw new HttpError(400, "Project name must contain 1 to 160 characters");
          current.name = patch.name.trim();
        }
        if (typeof patch.brief === "string") current.brief = patch.brief.slice(0, 20_000);
        if (typeof patch.script === "string") current.script = patch.script.slice(0, 200_000);
        if (typeof patch.styleProfileId === "string" && ["knowledge", "documentary", "news", "product", "typography"].includes(patch.styleProfileId)) current.styleProfileId = patch.styleProfileId;
        if (typeof patch.category === "string") current.category = patch.category.slice(0, 80);
        if (typeof patch.aspectPreset === "string") current.aspectPreset = patch.aspectPreset.slice(0, 20);
        current.updatedAt = new Date().toISOString();
        await writeJsonAtomic(jsonPath(current.id, "project.json"), current);
        sendJson(res, 200, current);
      });
      return;
    }
    if (section === "renders") {
      if (req.method === "GET" && !itemId) { sendJson(res, 200, listRenderJobs(project.id)); return; }
      if (req.method === "GET" && itemId && !projectRoute[4]) {
        const job = getRenderJob(project.id, itemId);
        if (!job) throw new HttpError(404, "Render job not found");
        sendJson(res, 200, job); return;
      }
      if (req.method === "POST" && !itemId) {
        const body = await readJson(req);
        const requested = (body as { revision?: unknown })?.revision;
        const revision = requested === undefined ? project.latestRevision : requested;
        if (!Number.isInteger(revision) || Number(revision) < 1 || Number(revision) > project.latestRevision) throw new HttpError(400, "Invalid revision");
        const plan = JSON.parse(await readFile(jsonPath(project.id, path.posix.join("revisions", `${String(revision).padStart(6, "0")}.json`)), "utf8"));
        const parsed = validateVideoPlan(plan);
        if (!parsed.success) throw new HttpError(400, "Stored revision is invalid");
        const registryErrors = validatePlanRegistryCompatibility(parsed.data).filter((issue) => issue.severity === "error");
        if (registryErrors.length) throw new HttpError(400, `Unsupported plan entries: ${registryErrors.map((issue) => issue.path + " " + issue.message).join("; ")}`);
        try { compileTimeline(parsed.data); }
        catch (error) { if (error instanceof TimelineCompileError) throw new HttpError(400, error.message); throw error; }
        const assets = await readAssets(project.id);
        const available = new Map(assets.filter((asset) => asset.status === "ready").map((asset) => [asset.id, asset]));
        const required = parsed.data.scenes.flatMap((scene) => scene.assets.map((asset) => asset.assetId));
        for (const track of [parsed.data.audio.voice, parsed.data.audio.music]) if (track) required.push(track.assetId);
        const missing = [...new Set(required.filter((id) => !available.has(id)))];
        if (missing.length) throw new HttpError(400, `Missing ready assets: ${missing.join(", ")}`);
        const catalog = assets.map((asset) => ({ ...asset, url: `http://127.0.0.1:${port}/api/projects/${project.id}/assets/${asset.id}/content` }));
        sendJson(res, 202, await enqueueRender(project.id, Number(revision), parsed.data, catalog)); return;
      }
      if (req.method === "POST" && itemId && projectRoute[4] === "cancel") {
        if (!await cancelRender(project.id, itemId)) throw new HttpError(409, "Job is not cancellable");
        sendJson(res, 200, getRenderJob(project.id, itemId)); return;
      }
      if (req.method === "GET" && itemId && projectRoute[4] === "log") {
        const logText = await getRenderJobLog(project.id, itemId);
        if (logText === undefined) throw new HttpError(404, "Render job not found");
        res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
        res.end(logText);
        return;
      }
      if (itemId && projectRoute[4] === "contact-sheet") {
        const job = getRenderJob(project.id, itemId);
        if (!job || job.status !== "completed" || !job.output) throw new HttpError(404, "Completed render not found");
        const sheetPath = path.join(projectDir(project.id), "renders", `${itemId}-contact-sheet.png`);
        if (req.method === "POST") {
          if (!await stat(sheetPath).then(() => true).catch(() => false)) {
            const revisionFile = path.posix.join("revisions", `${String(job.revision).padStart(6, "0")}.json`);
            const plan = validateVideoPlan(JSON.parse(await readFile(jsonPath(project.id, revisionFile), "utf8")));
            if (!plan.success) throw new HttpError(500, "Stored render plan is invalid");
            const timeline = compileTimeline(plan.data);
            const maxSamples = 24;
            const sceneIndexes = plan.data.scenes.length <= maxSamples
              ? plan.data.scenes.map((_, index) => index)
              : Array.from({ length: maxSamples }, (_, index) => Math.round(index * (plan.data.scenes.length - 1) / (maxSamples - 1)));
            const frames = sceneIndexes.map((index) => Math.floor((timeline.scenes[index].startFrame + timeline.scenes[index].endFrame - 1) / 2));
            const columns = Math.min(4, frames.length);
            const rows = Math.ceil(frames.length / columns);
            const selection = frames.map((frame) => `eq(n\\,${frame})`).join("+");
            const filter = `select=${selection},scale=240:426,tile=${columns}x${rows}:padding=10:margin=10:color=0x0b1320`;
            await mkdir(path.dirname(sheetPath), { recursive: true });
            try {
              await runFile(process.env.FFMPEG_PATH || "ffmpeg", ["-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-i", job.output, "-vf", filter, "-frames:v", "1", "-update", "1", sheetPath], { timeout: 90_000, maxBuffer: 4 * 1024 * 1024 });
            } catch (error) {
              await unlink(sheetPath).catch(() => undefined);
              throw new HttpError(500, `Could not create contact sheet: ${error instanceof Error ? error.message : String(error)}`);
            }
            const info = await stat(sheetPath);
            if (info.size < 1000) { await unlink(sheetPath).catch(() => undefined); throw new HttpError(500, "Contact sheet output was empty"); }
          }
          sendJson(res, 200, { url: `/api/projects/${project.id}/renders/${itemId}/contact-sheet`, samples: Math.min(24, JSON.parse(await readFile(jsonPath(project.id, path.posix.join("revisions", `${String(job.revision).padStart(6, "0")}.json`)), "utf8")).scenes.length) });
          return;
        }
        if (req.method === "GET") {
          const info = await stat(sheetPath).catch(() => undefined);
          if (!info) throw new HttpError(404, "Contact sheet has not been generated");
          res.writeHead(200, { "content-type": "image/png", "content-length": info.size, "cache-control": "no-store", "content-disposition": `inline; filename=\"contact-sheet-${itemId}.png\"` });
          createReadStream(sheetPath).pipe(res);
          return;
        }
      }
      if (req.method === "DELETE" && itemId && !projectRoute[4]) {
        const outcome = await deleteRenderJob(project.id, itemId);
        if (outcome === "not_found") throw new HttpError(404, "Render job not found");
        if (outcome === "active") throw new HttpError(409, "Cannot delete an active render job. Cancel it first.");
        sendJson(res, 200, { deleted: true, id: itemId });
        return;
      }
      if (req.method === "GET" && itemId && projectRoute[4] === "content") {
        const job = getRenderJob(project.id, itemId);
        if (!job?.output || job.status !== "completed") throw new HttpError(404, "Completed output not found");
        const info = await stat(job.output);
        const range = req.headers.range;
        const match = range ? /^bytes=(\d+)-(\d*)$/.exec(range) : null;
        if (range && !match) throw new HttpError(416, "Invalid byte range");
        const start = match ? Number(match[1]) : 0;
        const end = match && match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1;
        if (start > end || end >= info.size) throw new HttpError(416, "Byte range outside output");
        const stream = openRenderOutput(project.id, itemId, start, end);
        if (!stream) throw new HttpError(404, "Completed output not found");
        res.writeHead(range ? 206 : 200, { "content-type": "video/mp4", "accept-ranges": "bytes", ...(range ? { "content-range": `bytes ${start}-${end}/${info.size}` } : {}), "content-length": end - start + 1, "content-disposition": `inline; filename="video-${itemId}.mp4"` });
        stream.pipe(res); return;
      }
      throw new HttpError(404, "Render route not found");
    }
    if (req.method === "GET" && section === "assets" && !itemId) {
      const assets = await readAssets(project.id);
      sendJson(res, 200, assets.map((asset) => ({ ...asset, url: `http://127.0.0.1:${port}/api/projects/${project.id}/assets/${asset.id}/content` })));
      return;
    }
    if (req.method === "POST" && section === "assets" && !itemId) { await withProjectLock(project.id, () => importAsset(req, project, res)); return; }
    if (req.method === "PATCH" && section === "assets" && itemId && !projectRoute[4]) {
      await withProjectLock(project.id, async () => {
        const body = await readJson(req);
        if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Expected asset patch object");
        const patch = body as Record<string, unknown>;
        const assets = await readAssets(project.id);
        const record = assets.find((asset) => asset.id === itemId);
        if (!record) throw new HttpError(404, "Asset not found");
        if (typeof patch.label === "string") record.label = patch.label.trim().slice(0, 160) || record.originalFilename;
        if (Array.isArray(patch.tags)) record.tags = patch.tags.filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0).map((tag) => tag.trim().slice(0, 40)).slice(0, 20);
        if (Array.isArray(patch.roles)) record.roles = patch.roles.filter((role): role is string => typeof role === "string" && role.trim().length > 0).map((role) => role.trim().slice(0, 40)).slice(0, 10);
        await writeJsonAtomic(jsonPath(project.id, "assets.json"), assets);
        sendJson(res, 200, { ...record, url: `http://127.0.0.1:${port}/api/projects/${project.id}/assets/${record.id}/content` });
      });
      return;
    }
    if (req.method === "DELETE" && section === "assets" && itemId && !projectRoute[4]) {
      await withProjectLock(project.id, async () => {
        const current = await readProject(project.id);
        if (current.latestRevision > 0) {
          try {
            const latest = JSON.parse(await readFile(jsonPath(current.id, path.posix.join("revisions", `${String(current.latestRevision).padStart(6, "0")}.json`)), "utf8")) as VideoPlan;
            const inUse = latest.scenes.some((scene) => scene.assets.some((placement) => placement.assetId === itemId))
              || latest.audio.voice?.assetId === itemId
              || latest.audio.music?.assetId === itemId;
            if (inUse) throw new HttpError(409, "Asset is referenced by the latest revision and cannot be deleted");
          } catch (error) {
            if (error instanceof HttpError) throw error;
          }
        }
        const assets = await readAssets(current.id);
        const index = assets.findIndex((asset) => asset.id === itemId);
        if (index < 0) throw new HttpError(404, "Asset not found");
        assets.splice(index, 1);
        await writeJsonAtomic(jsonPath(current.id, "assets.json"), assets);
        await rm(path.join(projectDir(current.id), "assets", itemId), { recursive: true, force: true }).catch(() => undefined);
        sendJson(res, 200, { deleted: true, id: itemId });
      });
      return;
    }
    if (req.method === "GET" && section === "assets" && itemId && projectRoute[4] === "content") { await serveAsset(req, res, project, itemId); return; }
    if (req.method === "GET" && section === "revisions" && !itemId) {
      const revisionsFolder = jsonPath(project.id, "revisions");
      const files = (await readdir(revisionsFolder).catch(() => [])).filter((name) => /^\d{6}\.json$/.test(name));
      const revisions = files.map((name) => Number(name.slice(0, 6))).sort((a, b) => b - a);
      sendJson(res, 200, revisions);
      return;
    }
    if (req.method === "POST" && section === "revisions" && !itemId) {
      await withProjectLock(project.id, async () => {
        const current = await readProject(project.id);
        const body = await readJson(req);
        const compatible = await validateAssetsAndSaveRevision(current, (body as { plan?: unknown })?.plan);
        sendJson(res, 201, compatible);
      });
      return;
    }
    if (req.method === "POST" && section === "plan" && !itemId) {
      await withProjectLock(project.id, async () => {
        const current = await readProject(project.id);
        const body = await readJson(req);
        if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Expected rule planner input");
        const input = body as Record<string, unknown>;
        const assets = await readAssets(current.id);
        const revisionsFolder = jsonPath(current.id, "revisions");
        const revisionFiles = (await readdir(revisionsFolder).catch(() => [])).filter((name) => /^\d{6}\.json$/.test(name)).sort().slice(-12);
        const recentFingerprints: string[] = [];
        let latestPlan: VideoPlan | undefined;
        for (const filename of revisionFiles) {
          try {
            const previous = JSON.parse(await readFile(path.join(revisionsFolder, filename), "utf8")) as VideoPlan;
            recentFingerprints.push(`${previous.themeId}|${previous.scenes.map((scene) => `${scene.type}:${scene.layoutId}`).join("|")}`);
            latestPlan = previous;
          } catch { /* Ignore malformed historical revision when building diversity hints. */ }
        }
        const submittedScript = typeof input.script === "string" ? input.script : current.script || current.brief;
        const submittedProfile = typeof input.profileId === "string" ? input.profileId as RulePlannerInput["profileId"] : current.styleProfileId as RulePlannerInput["profileId"];
        if (typeof input.script === "string") current.script = input.script.slice(0, 200_000);
        if (typeof input.profileId === "string" && ["knowledge", "documentary", "news", "product", "typography"].includes(input.profileId)) current.styleProfileId = input.profileId;
        const preserveLocked = input.preserveLocked !== false;
        const durationPolicy = input.durationPolicy === "match-voice" ? "match-voice" : "manual";
        const voiceAssetId = typeof input.voiceAssetId === "string" && input.voiceAssetId
          ? input.voiceAssetId
          : (latestPlan?.audio.voice?.assetId || null);
        let result;
        try {
          result = createRulePlan({
            projectId: current.id, projectName: current.name,
            script: submittedScript,
            assets: assets.map((asset) => ({ id: asset.id, type: asset.type as RulePlannerInput["assets"][number]["type"], status: asset.status, url: `http://127.0.0.1:${port}/api/projects/${current.id}/assets/${asset.id}/content`, mimeType: asset.mimeType, durationMs: asset.durationMs, width: asset.width, height: asset.height, hasAudio: asset.hasAudio })),
            profileId: submittedProfile,
            themeId: typeof input.themeId === "string" ? input.themeId : undefined,
            targetDurationMs: typeof input.targetDurationMs === "number" ? input.targetDurationMs : undefined,
            durationPolicy,
            voiceAssetId,
            captionSegments: Array.isArray(input.captionSegments) ? input.captionSegments as RulePlannerInput["captionSegments"] : latestPlan?.captions.segments,
            seed: typeof input.seed === "string" && input.seed.trim() ? input.seed.trim() : undefined,
            revision: current.latestRevision + 1,
            recentFingerprints,
            existingScenes: preserveLocked ? latestPlan?.scenes : undefined,
            preserveLocked,
          });
        } catch (error) { throw new HttpError(400, error instanceof Error ? error.message : "Rule planner input is invalid"); }
        const saved = await validateAssetsAndSaveRevision(current, result.plan);
        sendJson(res, 201, { plan: saved, fingerprint: result.fingerprint, warnings: result.warnings });
      });
      return;
    }
    if (req.method === "POST" && section === "captions" && itemId === "import") {
      const body = await readJson(req, 6 * 1024 * 1024);
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Expected subtitle import object");
      const input = body as Record<string, unknown>;
      if (typeof input.text !== "string" || input.text.length > 5 * 1024 * 1024) throw new HttpError(413, "Subtitle text must be at most 5MB");
      if (input.format !== "srt" && input.format !== "vtt") throw new HttpError(400, "Subtitle format must be srt or vtt");
      const offsetMs = input.offsetMs === undefined ? 0 : Number(input.offsetMs);
      if (!Number.isInteger(offsetMs) || Math.abs(offsetMs) > 600_000) throw new HttpError(400, "Subtitle offset must be an integer within ten minutes");
      const parsed = parseSubtitles(input.text, input.format as SubtitleFormat);
      const segments = parsed.segments.map((segment) => ({ ...segment, startMs: segment.startMs + offsetMs, endMs: segment.endMs + offsetMs }));
      if (segments.some((segment) => segment.startMs < 0 || segment.endMs <= segment.startMs)) throw new HttpError(400, "Offset moves one or more captions before time zero");
      sendJson(res, 200, { segments, warnings: parsed.warnings, precision: "segment" });
      return;
    }
    if (req.method === "POST" && section === "captions" && itemId === "draft") {
      const body = await readJson(req);
      const parsed = validateVideoPlan((body as { plan?: unknown })?.plan);
      if (!parsed.success) throw new HttpError(400, "Invalid plan for caption draft");
      if (parsed.data.projectId !== project.id) throw new HttpError(409, "Plan projectId does not match route");
      const segments = draftCaptionsFromPlan(parsed.data);
      if (!segments.length) throw new HttpError(400, "No scene text available for captions");
      sendJson(res, 200, { segments, srt: captionsToSrt(segments), warning: "Draft timing follows scene duration. Align captions again after uploading the final voice." });
      return;
    }
    if (req.method === "POST" && section === "captions" && itemId === "export") {
      const body = await readJson(req);
      const parsed = validateVideoPlan((body as { plan?: unknown })?.plan);
      if (!parsed.success) throw new HttpError(400, "Invalid plan for subtitle export");
      if (parsed.data.projectId !== project.id) throw new HttpError(409, "Plan projectId does not match route");
      if (!parsed.data.captions.segments.length) throw new HttpError(400, "No captions to export");
      sendJson(res, 200, { srt: captionsToSrt(parsed.data.captions.segments, parsed.data.captions.offsetMs) });
      return;
    }
    if (req.method === "POST" && section === "captions" && itemId === "split") {
      const body = await readJson(req);
      const parsed = validateVideoPlan((body as { plan?: unknown })?.plan);
      if (!parsed.success) throw new HttpError(400, "Invalid plan for caption splitting");
      if (parsed.data.projectId !== project.id) throw new HttpError(409, "Plan projectId does not match route");
      const segments = splitLongCaptionSegments(parsed.data.captions.segments);
      sendJson(res, 200, { segments, srt: captionsToSrt(segments, parsed.data.captions.offsetMs) });
      return;
    }
    if (req.method === "GET" && section === "revisions" && itemId) {
      if (!/^\d{1,6}$/.test(itemId)) throw new HttpError(400, "Invalid revision number");
      try { sendJson(res, 200, JSON.parse(await readFile(jsonPath(project.id, path.posix.join("revisions", `${itemId.padStart(6, "0")}.json`)), "utf8"))); }
      catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new HttpError(404, "Revision not found"); throw error; }
      return;
    }
    sendJson(res, 200, project);
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    if (!res.headersSent) sendJson(res, status, { error: error instanceof Error ? error.message : "Unknown server error" });
    else res.destroy(error instanceof Error ? error : undefined);
  }
});

await initializeRenderQueue(dataRoot);
server.listen(port, "127.0.0.1", () => console.log(`Video Studio local API listening on http://127.0.0.1:${port} using ${dataRoot}`));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => server.close(() => process.exit(0)));
