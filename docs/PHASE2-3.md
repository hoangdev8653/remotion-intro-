# Phase 2 and Phase 3 implementation report

## Phase 2 scene library and rendering

- Eight registered scene types have allowlisted layouts, motion support, asset counts and duration guidance.
- Implemented different renderer branches for hook, image story, video clip, text story, comparison, features, gallery and outro. Image/video inputs resolve from the project asset catalog. Gallery supports grid, stack and sequence layouts. Comparison supports columns and a timed reveal. Features supports cards, steps and focus rotation.
- Implemented frame-driven fade/rise/slide/ken-burns/stagger motion and cut/crossfade/slide transitions. Theme tokens cover modern, classic and cyberpunk.
- Runtime registry checks reject unknown layouts, unsupported motion and wrong asset counts before plan compilation.
- `node scripts/test-v2-core.cjs` passes schema, timeline, registry and migration checks.
- A 168-frame V2 MP4 was rendered and checked with ffprobe. Frames at 1.0s and 4.2s were inspected. The typography and safe margins read clearly in the fixture.

## Phase 3 local assets and project storage

- Added a Node localhost API at `127.0.0.1:4317`, started by `npm run studio:v2:api`.
- Projects and immutable JSON revisions are stored in `%LOCALAPPDATA%\VideoStudioV2\projects` by default. Writes use a temporary file and atomic rename. Per-project write serialization detects revision conflicts. Startup reads reconcile a revision file written just before an interrupted project metadata update.
- Asset import streams files up to 1GB to project-local folders, sanitizes names, computes SHA-256 and probes image/video/audio streams with ffprobe. Invalid media is recorded with an error and cannot be referenced by a saved plan.
- Assets are served through project-scoped URLs with byte-range support. Browser origins must use localhost. Project plans are checked against the asset catalog and scene registry before a revision is stored.
- SRT and WebVTT import handles BOM, CRLF and multiline cues, preserves segment precision, applies an optional offset and reports invalid cues.
- V2 rendering can resolve image/video placements and voice/music tracks from an asset catalog. Voice trim and gain work. Music supports trim, loop, gain, fade-in/out and caption-aware ducking. Global captions use frame timing and a bottom safe zone.
- API integration test creates a project, writes revisions, detects a simultaneous revision conflict, parses SRT, imports and probes a synthetic image and tone, checks SHA-256 metadata and byte ranges, rejects a non-local origin, and renders a 3-second MP4 with an audio stream.

## Verified commands

```powershell
node node_modules/typescript/bin/tsc --noEmit
node scripts/test-v2-core.cjs
node scripts/test-v2-api.cjs
node node_modules/@remotion/cli/remotion-cli.js render src/index.ts VideoStudioV2 out/video-studio-v2-phase2.mp4 --frames=0-167 --concurrency=2
node node_modules/@remotion/cli/remotion-cli.js render src/index.ts IntroVideo out/v1-smoke-90f.mp4 --frames=0-89 --concurrency=2
```

All commands passed. The V2 168-frame render is 506509 bytes and 5.653 seconds. The V1 smoke render is 4069030 bytes, 3.051 seconds, and contains both video and audio streams. The API integration test rendered a 90-frame MP4 with a synthetic tone stream.

## Remaining limits

- The dashboard/editor, undo/redo UI, AI Director, rule planner, diversity history and render queue are not implemented yet.
- No real user project media was uploaded for test. Tests use generated image and synthetic audio fixtures.
- No GPU acceleration or target RTX 5060 performance claim was measured.
- The 25-layout contact sheet was rendered and inspected. This verifies the current registered layout set, not all future content lengths, aspect ratios or real user assets.
- The API runs as a separate local process. The editor still needs to connect it and pass the asset catalog into Remotion preview/render props.

## Phase 4 rule planner checkpoint

`src/v2/core/planner.ts` now segments scripts into bounded scene beats and selects registered scene types/layouts by content cues, available user assets, seed and recent revision fingerprints. It allocates scene durations around crossfade overlap so the compiled timeline hits the requested target, and returns warnings for missing visual media or long text. `POST /api/projects/:id/plan` uses project script/brief and local asset catalog, validates the result, then stores an immutable revision.

Covered by `scripts/test-v2-core.cjs` and `scripts/test-v2-api.cjs`: typography-only no-AI planning, image gallery assignment, repeatable same-seed plan fingerprints, seed/history layout variation, exact 30-second timeline and revision persistence. This is a first rule-based planner; it does not yet match voice duration, preserve editor locks during regeneration, or provide richer semantic/script coverage guarantees.
