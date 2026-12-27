import { execFile, spawn, type ChildProcess } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const runFile = promisify(execFile);

export type RenderJob = {
  id: string;
  projectId: string;
  revision: number;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  progress?: number;
  stage?: string;
  createdAt: string;
  updatedAt: string;
  output?: string;
  outputBytes?: number;
  durationMs?: number;
  error?: string;
};

const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const jobs = new Map<string, RenderJob>();
const logs = new Map<string, string>();
const pending: string[] = [];
let active: { id: string; process: ChildProcess; cancelled: boolean; timedOut: boolean } | undefined;
let dataRoot = "";

const getConcurrency = () => {
  const value = Number(process.env.VIDEO_STUDIO_CONCURRENCY || 2);
  return Number.isInteger(value) ? Math.min(6, Math.max(1, value)) : 2;
};
const getTimeoutMs = () => {
  const value = Number(process.env.VIDEO_STUDIO_RENDER_TIMEOUT_MS || 10 * 60 * 1000);
  return Number.isFinite(value) && value >= 15_000 ? Math.min(60 * 60 * 1000, Math.round(value)) : 10 * 60 * 1000;
};

const jobPath = (id: string) => path.join(dataRoot, "jobs", `${id}.json`);
const jobLogPath = (id: string) => path.join(dataRoot, "jobs", `${id}.log`);

async function save(job: RenderJob) {
  job.updatedAt = new Date().toISOString();
  const destination = jobPath(job.id);
  await mkdir(path.dirname(destination), { recursive: true });
  const temporary = `${destination}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(job, null, 2));
  await rename(temporary, destination);
}

async function saveLog(id: string, content: string) {
  logs.set(id, content);
  const destination = jobLogPath(id);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, content, "utf8").catch(() => undefined);
}

function parseRemotionProgress(chunk: string): { progress?: number; stage?: string } | null {
  let latest: { progress?: number; stage?: string } | null = null;
  const fractionMatch = /\b(\d{1,5})\s*\/\s*(\d{1,5})\b/g;
  let match: RegExpExecArray | null;
  while ((match = fractionMatch.exec(chunk)) !== null) {
    const done = Number(match[1]);
    const total = Number(match[2]);
    if (total > 0 && done >= 0 && done <= total) {
      const stage = /encod/i.test(chunk) ? "Encoding" : /stitch/i.test(chunk) ? "Encoding" : /bundl/i.test(chunk) ? "Bundling" : "Rendering";
      const pct = Math.min(99, Math.max(1, Math.round((done / total) * 100)));
      latest = { progress: pct, stage };
    }
  }
  if (!latest) {
    const percentMatch = /([0-9]{1,3})%/.exec(chunk);
    if (percentMatch) {
      const pct = Math.min(99, Math.max(0, Number(percentMatch[1])));
      const stage = /bundl/i.test(chunk) ? "Bundling" : /encod|stitch/i.test(chunk) ? "Encoding" : "Rendering";
      latest = { progress: pct, stage };
    } else if (/bundl/i.test(chunk)) {
      latest = { stage: "Bundling" };
    } else if (/render/i.test(chunk)) {
      latest = { stage: "Rendering" };
    } else if (/stitch|encod/i.test(chunk)) {
      latest = { stage: "Encoding" };
    }
  }
  return latest;
}

async function probeRenderedVideo(file: string): Promise<{ durationMs: number; hasVideo: boolean }> {
  const executable = process.env.FFPROBE_PATH || "ffprobe";
  const { stdout } = await runFile(executable, ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], {
    windowsHide: true,
    maxBuffer: 4 * 1024 * 1024,
  });
  const parsed = JSON.parse(stdout) as { streams?: Array<{ codec_type?: string }>; format?: { duration?: string } };
  const hasVideo = parsed.streams?.some((stream) => stream.codec_type === "video") || false;
  const durationMs = parsed.format?.duration ? Math.round(Number(parsed.format.duration) * 1000) : 0;
  return { durationMs, hasVideo };
}

function killProcessTree(child: ChildProcess) {
  if (!child.pid) return;
  if (process.platform === "win32") {
    const killer = spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
    killer.on("error", () => { try { child.kill("SIGTERM"); } catch { /* ignore */ } });
  } else {
    try { child.kill("SIGTERM"); } catch { /* ignore */ }
  }
}

export async function initializeRenderQueue(root: string) {
  dataRoot = root;
  await mkdir(path.join(root, "jobs"), { recursive: true });
  for (const filename of await readdir(path.join(root, "jobs"))) {
    if (!/^[\w-]+\.json$/.test(filename)) continue;
    try {
      const job = JSON.parse(await readFile(path.join(root, "jobs", filename), "utf8")) as RenderJob;
      if (job.status === "queued" || job.status === "running") {
        job.status = "failed";
        job.stage = undefined;
        job.error = "The application stopped before this render completed. Retry with a new job.";
        await save(job);
      }
      jobs.set(job.id, job);
    } catch { /* Ignore damaged job records. */ }
  }
}

export function listRenderJobs(projectId: string) {
  return [...jobs.values()].filter((job) => job.projectId === projectId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getRenderJob(projectId: string, id: string) {
  const job = jobs.get(id);
  return job?.projectId === projectId ? job : undefined;
}

export async function getRenderJobLog(projectId: string, id: string): Promise<string | undefined> {
  if (!getRenderJob(projectId, id)) return undefined;
  if (logs.has(id)) return logs.get(id);
  try { return await readFile(jobLogPath(id), "utf8"); }
  catch { return ""; }
}

export async function enqueueRender(projectId: string, revision: number, plan: unknown, assets: unknown) {
  const job: RenderJob = {
    id: randomUUID(),
    projectId,
    revision,
    status: "queued",
    progress: 0,
    stage: "Queued",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const folder = path.join(dataRoot, "projects", projectId, "renders");
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, `${job.id}.props.json`), JSON.stringify({ plan, assets }));
  jobs.set(job.id, job);
  await save(job);
  pending.push(job.id);
  void pump();
  return job;
}

let pumping = false;
async function pump() {
  if (pumping || active) return;
  pumping = true;
  try {
    while (!active && pending.length) {
      const id = pending.shift()!;
      const job = jobs.get(id);
      if (!job || job.status !== "queued") continue;
      const folder = path.join(dataRoot, "projects", job.projectId, "renders");
      const output = path.join(folder, `${id}.mp4`);
      const props = path.join(folder, `${id}.props.json`);
      const concurrency = getConcurrency();
      const timeoutMs = getTimeoutMs();

      job.status = "running";
      job.progress = 1;
      job.stage = "Bundling";
      await save(job);

      const cli = path.join(sourceRoot, "node_modules", "@remotion", "cli", "remotion-cli.js");
      const child = spawn(
        process.execPath,
        [cli, "render", "src/v2/index.tsx", "VideoStudioV2", output, `--props=${props}`, `--concurrency=${concurrency}`],
        { cwd: sourceRoot, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
      );
      const handle = { id, process: child, cancelled: false, timedOut: false };
      active = handle;
      let log = "";
      let lastSaveAt = 0;

      const timer = setTimeout(() => {
        if (active?.id === id && !handle.cancelled) {
          handle.timedOut = true;
          log = `${log}\nRender timed out after ${Math.round(timeoutMs / 1000)}s`.slice(-16000);
          killProcessTree(child);
        }
      }, timeoutMs);

      const onData = (chunk: Buffer) => {
        const text = chunk.toString();
        log = (log + text).slice(-16000);
        logs.set(id, log);
        const parsed = parseRemotionProgress(text);
        if (!parsed) return;
        let changed = false;
        if (parsed.progress !== undefined && parsed.progress > (job.progress ?? 0)) {
          job.progress = parsed.progress;
          changed = true;
        }
        if (parsed.stage && parsed.stage !== job.stage) {
          job.stage = parsed.stage;
          changed = true;
        }
        const now = Date.now();
        if (changed && now - lastSaveAt >= 500) {
          lastSaveAt = now;
          void save(job);
        }
      };

      child.stdout?.on("data", onData);
      child.stderr?.on("data", onData);
      child.on("error", (error) => {
        log = `${log}\n${error.message}`.slice(-16000);
        logs.set(id, log);
      });

      const code = await new Promise<number | null>((resolve) => child.on("close", resolve));
      clearTimeout(timer);
      active = undefined;

      await saveLog(id, log);
      await unlink(props).catch(() => undefined);

      if (jobs.get(id)?.status !== "cancelled" && !handle.cancelled) {
        try {
          if (handle.timedOut) throw new Error(`Render timed out after ${Math.round(timeoutMs / 1000)}s`);
          const info = await stat(output);
          if (code !== 0 || info.size < 1024) throw new Error(`Renderer exited ${code}; ${log.slice(-1500)}`);
          const probe = await probeRenderedVideo(output);
          if (!probe.hasVideo || probe.durationMs <= 0) {
            throw new Error("Rendered MP4 failed ffprobe validation (missing video stream or zero duration)");
          }
          job.status = "completed";
          job.progress = 100;
          job.stage = "Completed";
          job.output = output;
          job.outputBytes = info.size;
          job.durationMs = probe.durationMs;
        } catch (error) {
          job.status = "failed";
          job.stage = "Failed";
          job.error = error instanceof Error ? error.message : String(error);
          await unlink(output).catch(() => undefined);
        }
      }
      await save(job);
    }
  } finally {
    pumping = false;
    if (pending.length && !active) void pump();
  }
}

export async function cancelRender(projectId: string, id: string) {
  const job = getRenderJob(projectId, id);
  if (!job || !["queued", "running"].includes(job.status)) return false;
  job.status = "cancelled";
  job.stage = "Cancelled";
  await save(job);
  if (active?.id === id) {
    active.cancelled = true;
    killProcessTree(active.process);
  } else {
    const props = path.join(dataRoot, "projects", projectId, "renders", `${id}.props.json`);
    await unlink(props).catch(() => undefined);
  }
  return true;
}

export async function deleteRenderJob(projectId: string, id: string) {
  const job = getRenderJob(projectId, id);
  if (!job) return "not_found" as const;
  if (job.status === "queued" || job.status === "running") return "active" as const;
  jobs.delete(id);
  logs.delete(id);
  const folder = path.join(dataRoot, "projects", projectId, "renders");
  await rm(path.join(folder, `${id}.mp4`), { force: true }).catch(() => undefined);
  await rm(path.join(folder, `${id}.props.json`), { force: true }).catch(() => undefined);
  await rm(jobPath(id), { force: true }).catch(() => undefined);
  await rm(jobLogPath(id), { force: true }).catch(() => undefined);
  return "deleted" as const;
}

export function openRenderOutput(projectId: string, id: string, start?: number, end?: number) {
  const job = getRenderJob(projectId, id);
  return job?.status === "completed" && job.output ? createReadStream(job.output, start === undefined ? undefined : { start, end }) : undefined;
}
