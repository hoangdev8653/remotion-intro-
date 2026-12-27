# Remotion Intro Video

## Video Studio V2 local API

V2 provides a local browser editor, plan compiler, scene renderer, project/media API and a single-worker MP4 render queue. The editor supports project creation, media import, rule or local AI planning, scene text/layout/duration edits, voice/music selection, SRT/VTT import, revision save, render, playback and download. The editor has a Remotion Player preview, frame seeking, drag-to-reorder and trim controls on the timeline, and a draft quality check.

Install the locked dependencies and start the API on `127.0.0.1:4317`:

```bash
npm ci --ignore-scripts
npm run studio:v2
```

Open `http://127.0.0.1:4317/studio` for the separate V2 editor. `npm run studio:v2` starts only the V2 interface and API. V1 Remotion Studio remains under `npm start` and does not open with the V2 command. The browser editor stores projects outside the repository and never changes the V1 sample JSON.

### Local AI Director

Start Ollama with an installed model, then open the editor and select the model under **AI Director**. Enter a script and choose **Tạo bằng AI**. The model proposes scene text, supported scene types and layouts; text-only `features` and `comparison` work without uploaded images. For an existing plan, the AI request keeps its scene timing and captions while redesigning scene content. The server validates the resulting plan and saves a new revision. The rule-based **Tạo bằng quy tắc** button remains available. AI generation does not create image/audio files or verify historical claims. Review the plan and facts before rendering. The Ollama service is accessed only on `127.0.0.1:11434`; no cloud key is required. Run `npm run test:v2:ai` for an optional end-to-end test with a locally installed model.

Quality checks flag missing media, dense text and captions, voice/video duration mismatch, long voice silences measured by FFmpeg, and risky voice/music loudness. Text overflow and caption occlusion are estimates; review the preview and the final MP4. `node scripts/test-v2-real-media.cjs` runs a short render using the repository's JPG, MP3 and SRT assets in a temporary project.

The editor can import SRT/VTT, split long subtitle cues for mobile display, generate draft SRT from scene text, and download the current captions as SRT. Draft timings follow scene duration; upload the final voice and align caption timing before publishing.

On Windows, project data is stored under `%LOCALAPPDATA%\VideoStudioV2\projects`. Set `VIDEO_STUDIO_DATA_DIR` to choose another local folder. Set `FFPROBE_PATH` if ffprobe is not available on PATH.

Asset uploads use a raw request body with `X-File-Name` and `X-Asset-Type` headers. Uploads are limited to 1 GB. The API accepts browser requests from localhost and rejects non-local origins. SRT/VTT import returns segment-level timestamps. It does not claim word-level timing.

The Remotion composition `VideoStudioV2` renders the neutral fixture with:

```bash
npx remotion render src/index.ts VideoStudioV2 out/video-studio-v2.mp4
```

> [!IMPORTANT]
> **AI Instruction**: Mọi trợ lý AI khi làm việc trên dự án này (như tạo kịch bản, chỉnh sửa giao diện React, kết xuất video...) **BẮT BUỘC** phải đọc và tuân thủ các quy tắc trong file [.agents/AGENTS.md](file:///.agents/AGENTS.md) trước khi thực hiện.

Video intro dạng "Đây là Remotion" — chữ xuất hiện dần, subtitle, khung logo — dựng bằng code React (Remotion).

## Cách chạy

1. Cài Node.js (>= 18) nếu chưa có.
2. Giải nén project, mở terminal tại thư mục này, chạy:

   ```bash
   npm install
   ```

3. Xem preview trực tiếp (có thanh timeline, kéo chỉnh từng khung hình):

   ```bash
   npm start
   ```

   Trình duyệt sẽ tự mở Remotion Studio tại `localhost:3000`.

4. Khi ưng ý, xuất ra file **mp4** thật:

   ```bash
   npm run build
   ```

   File kết quả nằm ở `out/intro.mp4`.

## Tùy chỉnh

Mở `src/Root.tsx` để đổi text (`title`, `highlight`, `subtitle`), đổi thời lượng (`durationInFrames`), kích thước (`width`/`height` — hiện đang là 1080x1920 cho video dọc TikTok/Reels).

Mở `src/IntroVideo.tsx` để chỉnh màu sắc, font, tốc độ animation (các hàm `spring`/`interpolate`).
