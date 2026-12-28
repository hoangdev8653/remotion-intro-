const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

(async () => {
  const root = path.resolve(__dirname, '..');
  const dataRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'video-studio-real-'));
  const port = 44000 + Math.floor(Math.random() * 1000);
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['--experimental-strip-types', 'src/v2/server.mts'], { cwd: root, env: { ...process.env, VIDEO_STUDIO_DATA_DIR: dataRoot, VIDEO_STUDIO_PORT: String(port) }, stdio: 'ignore' });
  const json = (value) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) });
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 150)); }
    assert.equal((await fetch(`${base}/preview`)).status, 200);
    const previewJs = await fetch(`${base}/preview.js`);
    assert.equal(previewJs.status, 200);
    assert.ok((await previewJs.text()).includes('video-studio-preview-ready'));
    const project = await (await fetch(`${base}/api/projects`, json({ name: 'Real media smoke' }))).json();
    const upload = async (name, type, file) => {
      const response = await fetch(`${base}/api/projects/${project.id}/assets`, { method: 'POST', headers: { 'x-file-name': name, 'x-asset-type': type, 'content-type': 'application/octet-stream' }, body: await fs.readFile(path.join(root, file)) });
      const asset = await response.json();
      assert.equal(response.status, 201, JSON.stringify(asset));
      assert.equal(asset.status, 'ready');
      return asset;
    };
    const image = await upload('bach_dang_1288_intro.jpg', 'image', 'public/images/bach_dang_1288_intro.jpg');
    const voice = await upload('voiceover.mp3', 'audio', 'public/voiceover.mp3');
    const subtitles = await (await fetch(`${base}/api/projects/${project.id}/captions/import`, json({ format: 'srt', text: await fs.readFile(path.join(root, 'input.srt'), 'utf8') }))).json();
    assert.ok(subtitles.segments.length > 0);
    const fixture = JSON.parse(await fs.readFile(path.join(root, 'src/v2/fixtures/minimal-plan.json'), 'utf8'));
    fixture.projectId = project.id; fixture.scenes = [{ ...fixture.scenes[0], type: 'image-story', layoutId: 'image.full', motion: { id: 'ken-burns' }, assets: [{ assetId: image.id, role: 'primary', fit: 'cover' }], data: { caption: 'Bạch Đằng 1288' } }];
    fixture.audio.voice = { assetId: voice.id, startMs: 0, trimInMs: 0, trimOutMs: 3000, gain: 1 };
    fixture.captions = { enabled: true, styleId: 'default', offsetMs: 0, segments: [{ ...subtitles.segments[0], endMs: 2800, text: 'Bạch Đằng năm 1288' }] };
    fixture.targetDurationMs = 3000;
    const quality = await (await fetch(`${base}/api/projects/${project.id}/quality`, json({ plan: fixture }))).json();
    assert.equal(quality.some((issue) => issue.level === 'error'), false, JSON.stringify(quality));
    const revision = await fetch(`${base}/api/projects/${project.id}/revisions`, json({ plan: fixture }));
    assert.equal(revision.status, 201, await revision.text());
    const renderStarted = Date.now();
    const queued = await (await fetch(`${base}/api/projects/${project.id}/renders`, json({ revision: 1 }))).json();
    let job;
    for (let i = 0; i < 150; i++) {
      await new Promise((r) => setTimeout(r, 500));
      job = await (await fetch(`${base}/api/projects/${project.id}/renders/${queued.id}`)).json();
      if (['completed', 'failed'].includes(job.status)) break;
    }
    assert.equal(job?.status, 'completed', JSON.stringify(job));
    assert.ok(job.outputBytes > 10000 && job.durationMs > 2500);
    const contactSheet = await (await fetch(`${base}/api/projects/${project.id}/renders/${queued.id}/contact-sheet`, { method: 'POST' })).json();
    assert.equal(contactSheet.samples, 1, 'contact sheet includes a representative frame for the single scene');
    const contactImage = await fetch(`${base}${contactSheet.url}`);
    assert.equal(contactImage.headers.get('content-type'), 'image/png');
    assert.equal(Buffer.from(await contactImage.arrayBuffer()).subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'contact sheet is a valid PNG');
    console.log(`PASS real JPG, MP3 and SRT; preview bundle; quality API; ${job.durationMs}ms MP4 (${job.outputBytes} bytes); render wall time ${((Date.now() - renderStarted) / 1000).toFixed(1)}s; concurrency ${process.env.VIDEO_STUDIO_CONCURRENCY || 2}`);
  } finally {
    server.kill('SIGTERM');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fs.rm(dataRoot, { recursive: true, force: true });
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
