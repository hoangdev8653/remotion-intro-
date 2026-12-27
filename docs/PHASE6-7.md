# Local editor and render queue checkpoint

- The V2 editor is served by the localhost API at `/studio`. It creates projects, uploads media, generates a rule plan, edits text/layout/duration and a primary image/video, selects voice/music, imports SRT/VTT, saves revisions, and starts/downloads MP4 render jobs.
- Jobs are project scoped and persisted under the configured Video Studio data root. Only one render process runs at once with concurrency 2. Queued and running jobs can be cancelled. Jobs interrupted by an application restart are marked failed so the UI does not report a false success.
- A queued render uses an immutable revision snapshot and asset catalog. It refuses missing ready assets before spawning Remotion. Output paths use unique job IDs and do not overwrite existing MP4 files.
- V2's dedicated Remotion entrypoint avoids loading V1's remote Google Fonts during a queued V2 render. The shared `src/index.ts` entrypoint still exposes both compositions for Remotion Studio.

Verification: TypeScript and browser script syntax checks passed. The API integration script created a project, generated a plan, queued a render, waited for completion and downloaded a nonempty MP4; it also rendered a revision with an uploaded image and audio track. V1's 90-frame smoke render and V2's registered composition check passed earlier.

Update (2026-12-27): The editor now includes a Remotion Player preview, frame seeking, a drag timeline for scene order, duration and incoming transition, and draft quality warnings. Undo/redo, render progress and ffprobe output verification were already present. The rule planner allocates scene time by spoken word count when matching the selected voice duration. A short real-media smoke test uses the repository JPG, MP3 and SRT and verifies a completed MP4. Browser UI automation was unavailable in this environment, so the editor still needs a manual visual interaction review. Quality checks estimate text overflow and caption occlusion, and use FFmpeg to detect long voice silences and compare average voice/music levels. Richer voice-to-caption alignment remains open.

The same 3-second real-media render took 15.2s with concurrency 1 and 11.6s with concurrency 2 in isolated local runs. Keep the current default of 2; this small sample does not establish a safe higher value. Audio analysis is cached by asset hash and trim range during the server process.

AI Director update: the local Ollama endpoint now lists installed models and generates structured scene proposals from the current script. The server maps proposals into a rule-planned timeline, preserves locked scenes, validates assets/schema/timing and persists `planner.kind = ollama`. It does not synthesize images, voice or music. The model output still needs factual review.
