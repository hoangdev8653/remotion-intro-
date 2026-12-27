# Video Studio V2 baseline

## Repository state

- Checkout: `D:\Tools_Scripts\remotion-intro-`
- Branch at audit: `main`; HEAD: `3dad5b6e1f3e80e30512ab756f51eb1e1ed8095d` (`3dad5b6 Initial commit`), same as `origin/main`.
- `origin`: `https://github.com/hoangdev8653/remotion-intro-.git`.
- Working tree was already substantially modified before this task. It contains V1 edits and untracked V2-like work (10 scene components, HDE engine, assets, campaign data, scripts). No files were changed by baseline inspection. No checkout, stash, reset, or destructive Git command was used.
- The existing changes include binary and content assets (`public/voiceover.mp3`, `input.srt`, images and music). Treat them as user data and preserve them.

## Environment and checks

- Windows PowerShell; Node `v24.18.0`; npm `12.0.2`.
- FFmpeg and ffprobe are on PATH; FFmpeg reports `8.1.2-full_build-www.gyan.dev`.
- GPU/RAM/CPU model were not reliably detected in this shell and are not inferred from the target hardware in the spec.
- At audit time, `node_modules` was incomplete and the first `npm ci` attempt stalled. A clean install later completed in the branch worktree with `npm ci --ignore-scripts --no-audit --no-fund`.
- Baseline `npx tsc --noEmit`: BLOCKED; npm's `npx` reported that this was not the TypeScript compiler (no usable local `tsc`).
- The baseline build was blocked at audit time because the `remotion` executable was missing. After dependency repair, the V1 composition passed a 90-frame render smoke test.
- No baseline video render was performed. The legacy build command targets the existing sample and should not be used as a disposable fixture.

## Source findings

- V1 Remotion entrypoints and `IntroVideo` composition remain present. Current uncommitted source also has a larger scene catalog and HDE story/layout/camera/theme orchestration.
- Current HDE timeline uses seconds converted per-scene to frames, default durations, and index-specific overlap logic in `Root.tsx` and `IntroVideo.tsx`. This can drift and does not validate schemas or actual effective composition props.
- The package metadata and lockfile were already modified relative to HEAD. V2 pins the Remotion CLI, runtime, fonts, paths and shapes to `4.0.490` and adds Zod `4.3.6`.
- Internal `remotion-skills/*.md` and `.agents/AGENTS.md` were read. Some local guidance is specific to the existing Vietnamese history channel; V2 core contracts remain domain-neutral and retain the sample as legacy data.

## Branch decision

The requested feature branch did not exist locally or remotely. Since the source checkout was dirty, a separate sibling worktree was created at `D:\Tools_Scripts\remotion-intro-v2` on branch `feature/video-studio-v2`, based on `3dad5b6`. The pre-existing modified files and untracked source/assets were copied into that worktree; the source checkout at `D:\Tools_Scripts\remotion-intro-` remains on `main`. No user changes were stashed, reset, or discarded. No push or merge was attempted.

## Compatibility decisions

1. Preserve the current V1 composition, sample JSON, imported audio/subtitles, scene modules, and CLI wrapper.
2. Introduce V2 schemas/compiler in an isolated `src/v2` namespace and a separate composition ID. Do not repurpose the HDE `video` shape as the V2 persisted contract.
3. Keep integer milliseconds in V2 persisted plans and convert global boundaries once in the compiler. The legacy adapter explicitly uses 30fps and the existing 15-frame V1 overlap.
4. Keep the current Vite-less Remotion project and add a built-in Node HTTP API for project and media operations. This avoids adding a second UI framework before the editor phase.

## Phase checklist

- [x] Phase 0 audit and baseline record. V2 worktree is on the new feature branch.
- [x] Phase 1 contracts, compiler, migration adapter, V2 composition and MP4 verification.
- [x] Phase 2 scene/layout/motion/theme rendering and registry validation. Generated and visually inspected the 25-layout contact sheet at `out/layout-contact-sheet.png`.
- [x] Phase 3 localhost project/revision API, asset import/probe/range serving, SRT/VTT parsing, caption/audio render path and persistence smoke checks.
- [x] Phase 4 first deterministic rule planner and `/plan` API path; script-to-scenes/asset assignment, stable seed/history scoring, plan validation and immutable revision persistence are tested. Voice-matching duration scheduling and richer semantic segmentation remain open.
- [ ] Phase 5 optional local AI Director and diversity.
- [ ] Phase 6 editor/dashboard.
- [ ] Phase 7 render queue and optimizations.
- [ ] Phase 8 release candidate and regression report.

## Recheck update (2026-12-26)

- The branch worktree is still `D:\Tools_Scripts\remotion-intro-v2` on `feature/video-studio-v2`; the source checkout is still `main`. No merge or push was performed.
- Added a deterministic rule planner at `src/v2/core/planner.ts` and `POST /api/projects/:id/plan`. Generated plans are schema/registry/timeline/asset checked and saved as immutable revisions using the same lock as manual revision writes.
- Added unit and API coverage for rule plan validity, stable same-seed fingerprints, history/seed diversity, asset assignment, exact 30-second frame count and persisted planner revisions.
- Latest commands passed: `node node_modules/typescript/bin/tsc --noEmit`, `node scripts/test-v2-core.cjs`, and `node scripts/test-v2-api.cjs`.

## Return path / rollback

The original base commit is `3dad5b6e1f3e80e30512ab756f51eb1e1ed8095d`. The original checkout remains available on `main`; V2 work is isolated in the sibling worktree. Return to V1 by using the original checkout. No force, reset, merge, or push was used.
