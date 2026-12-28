# Video Studio V2 architecture decisions

## Current implementation

The repository is an existing Remotion 4 / React 18 / TypeScript project. `src/index.ts` registers `Root`; V1 `IntroVideo` props are loaded from `src/data/video-data.json`. V2 adds a Zod plan schema, shared frame compiler, scene registry, Remotion composition and a built-in Node localhost API. Project data and media are stored separately from source files.

## V2 boundary

V2 lives under `src/v2` and uses a serializable plan contract. The Remotion composition is a consumer of a validated plan and compiled timeline; it does not own planning, asset IDs, persistence, or AI behavior. Legacy props are accepted only by a read-only migration adapter.

```text
untrusted plan JSON ──> Zod runtime schema ──> registry + asset checks ──> frame compiler
                                                                     ├──> V2 Remotion composition
                                                                     └──> render metadata
localhost API ──> project JSON + immutable revision JSON + project media files
legacy V1 JSON ──> dry-run adapter ──> report (no source mutation)
```

Persisted times are integer milliseconds. Compiler output uses global integer frame boundaries and half-open intervals. For transition overlap, a scene starts at previous end minus its incoming overlap. Transition duration is bounded by 900ms and 25% of each adjacent scene; the compiler rejects triple-active intervals and negative/zero scene spans. Frame conversion happens at global boundaries to avoid cumulative rounding drift.

## Compatibility decisions

- Keep the `IntroVideo` composition ID and current props path intact.
- Keep HDE and the current scene catalog as existing legacy source. The V2 plan is an explicit migration boundary and keeps complete legacy scene data for review.
- V2 uses real render components. Unknown scene/layout/motion/transition values fail validation, and missing media references block rendering.
- Plan schemaVersion 3 adds bounded, frame-deterministic scene layers while schemaVersion 2 plans remain valid. Layers use normalized canvas geometry and local integer millisecond timing; image layers resolve project asset IDs and all layer types render through the V2 Remotion composition.
- Caption cues can be mapped to clipped scene-local visual beats. The mapping preserves cue-level timing and does not infer word alignment; AI Director receives these beat intervals when planning optional layers.
- The first supported canvas is portrait 1080x1920 at 30fps. Other ratios remain disabled until visual testing.
- Remotion packages are pinned to `4.0.490` in package metadata and lockfile. Zod is pinned to `4.3.6`.
- Project persistence uses JSON files with atomic replacement and per-project serialized writes. This avoids a native SQLite dependency on the current Windows setup. A storage interface can be added before migrations become necessary.
- The API binds only to IPv4 loopback, validates local Host and Origin, limits media uploads to 1GB, and serves project-scoped assets with byte ranges.

## Resource profile

The engine is TypeScript and render-side React. It does not assume CUDA or the RTX card. Remotion rendering uses Chromium and FFmpeg. Render concurrency remains conservative at two until measured on the target machine. Local LLM and transcription workers are optional and are not started or downloaded automatically. The dashboard, rule planner, AI Director and render queue remain future phases.
