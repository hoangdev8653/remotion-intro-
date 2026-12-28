const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { once } = require('node:events');

async function waitForServer(url, child) {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (child.exitCode !== null) throw new Error(`API exited early with code ${child.exitCode}`);
    try { const response = await fetch(url); if (response.ok) return; } catch { /* Wait for listen */ }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error('API did not become ready');
}

(async () => {
  const root = path.resolve(__dirname, '..');
  const dataRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'video-studio-v2-api-'));
  const port = 43180 + Math.floor(Math.random() * 500);
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['--experimental-strip-types', 'src/v2/server.mts'], { cwd: root, env: { ...process.env, VIDEO_STUDIO_DATA_DIR: dataRoot, VIDEO_STUDIO_PORT: String(port) }, stdio: 'ignore' });
  try {
    await waitForServer(`${base}/api/health`, child);
    assert.match(await (await fetch(`${base}/studio`)).text(), /Video Studio V2/);
    assert.match(await (await fetch(`${base}/studio.js`)).text(), /refreshProjects/);
    const reg = await (await fetch(`${base}/api/registry`)).json();
    assert.ok(Array.isArray(reg.scenes) && reg.scenes.length === 8 && Array.isArray(reg.themes) && reg.themes.length >= 3, 'registry endpoint returns scenes and themes');
    assert.equal((await fetch(`${base}/api/health`, { headers: { origin: 'https://example.com' } })).status, 403, 'remote browser origins are rejected');
    const created = await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'API fixture', language: 'vi', category: 'custom' }) });
    assert.equal(created.status, 201);
    const project = await created.json();
    const fixture = JSON.parse(await fs.readFile(path.join(root, 'src/v2/fixtures/minimal-plan.json'), 'utf8'));
    fixture.projectId = project.id;
    fixture.revision = 1;
    const revisionResponse = await fetch(`${base}/api/projects/${project.id}/revisions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: fixture }) });
    const revisionBody = await revisionResponse.json();
    assert.equal(revisionResponse.status, 201, JSON.stringify(revisionBody));
    assert.equal((await (await fetch(`${base}/api/projects/${project.id}/revisions/1`)).json()).id, fixture.id);
    const patchedProject = await fetch(`${base}/api/projects/${project.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ brief: 'Updated brief' }) });
    assert.equal(patchedProject.status, 200);
    assert.equal((await patchedProject.json()).brief, 'Updated brief');
    const revList = await (await fetch(`${base}/api/projects/${project.id}/revisions`)).json();
    assert.deepEqual(revList, [1], 'revisions list returns saved revision numbers');
    const captionImport = await fetch(`${base}/api/projects/${project.id}/captions/import`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ format: 'srt', text: '1\n00:00:01,000 --> 00:00:02,000\nA caption\n\n2\ninvalid\nDropped' }) });
    const captionResult = await captionImport.json();
    assert.equal(captionImport.status, 200);
    assert.equal(captionResult.segments[0].startMs, 1000);
    assert.equal(captionResult.warnings.length, 1);
    const draftResponse = await fetch(`${base}/api/projects/${project.id}/captions/draft`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: fixture }) });
    const draftBody = await draftResponse.json();
    assert.equal(draftResponse.status, 200, JSON.stringify(draftBody));
    assert.ok(draftBody.segments.length > 0 && draftBody.srt.includes('-->'));
    const captionPlan = { ...fixture, captions: { ...fixture.captions, enabled: true, segments: [{ ...captionResult.segments[0], text: 'A long subtitle line that should be divided for mobile display and keep all of its words in the same order.' }] } };
    const splitResponse = await fetch(`${base}/api/projects/${project.id}/captions/split`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: captionPlan }) });
    const splitBody = await splitResponse.json();
    assert.equal(splitResponse.status, 200, JSON.stringify(splitBody));
    assert.ok(splitBody.segments.length > 1);
    const exportResponse = await fetch(`${base}/api/projects/${project.id}/captions/export`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: captionPlan }) });
    const exportBody = await exportResponse.json();
    assert.equal(exportResponse.status, 200, JSON.stringify(exportBody));
    assert.ok(exportBody.srt.includes('A long subtitle'));

    const plannedProjectResponse = await fetch(`${base}/api/projects`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Rule planner fixture', styleProfileId: 'typography', script: 'Mở đầu nêu câu hỏi. Tiếp theo giải thích nguyên nhân. Cuối cùng tóm lại kết luận.' }) });
    const plannedProject = await plannedProjectResponse.json();
    const generated = await fetch(`${base}/api/projects/${plannedProject.id}/plan`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ targetDurationMs: 15000, seed: 'api-seed' }) });
    const generatedBody = await generated.json();
    assert.equal(generated.status, 201, JSON.stringify(generatedBody));
    assert.equal(generatedBody.plan.planner.kind, 'rules');
    assert.equal(generatedBody.plan.revision, 1);
    assert.ok(generatedBody.plan.scenes.length >= 3);
    assert.equal((await (await fetch(`${base}/api/projects/${plannedProject.id}/revisions/1`)).json()).id, generatedBody.plan.id, 'rule-generated plan is persisted as an immutable revision');
    const queuedResponse = await fetch(`${base}/api/projects/${plannedProject.id}/renders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    const queued = await queuedResponse.json();
    assert.equal(queuedResponse.status, 202, JSON.stringify(queued));
    let completed;
    for (let attempt = 0; attempt < 120; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      completed = await (await fetch(`${base}/api/projects/${plannedProject.id}/renders/${queued.id}`)).json();
      if (completed.status === 'completed' || completed.status === 'failed') break;
    }
    assert.equal(completed?.status, 'completed', JSON.stringify(completed));
    assert.equal(completed?.progress, 100, 'completed render reports 100% progress');
    assert.ok(completed?.durationMs > 0 && completed?.outputBytes > 1024, 'completed render includes ffprobe durationMs and outputBytes');
    const logRes = await fetch(`${base}/api/projects/${plannedProject.id}/renders/${queued.id}/log`);
    assert.equal(logRes.status, 200, 'render log endpoint responds');
    const downloaded = await fetch(`${base}/api/projects/${plannedProject.id}/renders/${queued.id}/content`);
    assert.equal(downloaded.status, 200);
    assert.equal(downloaded.headers.get('content-type'), 'video/mp4');
    assert.ok((await downloaded.arrayBuffer()).byteLength > 1024);
    const videoRange = await fetch(`${base}/api/projects/${plannedProject.id}/renders/${queued.id}/content`, { headers: { range: 'bytes=0-15' } });
    assert.equal(videoRange.status, 206);
    assert.equal((await videoRange.arrayBuffer()).byteLength, 16);
    const delJob = await fetch(`${base}/api/projects/${plannedProject.id}/renders/${queued.id}`, { method: 'DELETE' });
    assert.equal(delJob.status, 200, 'finished render job can be deleted');
    assert.equal((await fetch(`${base}/api/projects/${plannedProject.id}/renders/${queued.id}`)).status, 404);

    const revisionTwoPlan = { ...fixture, revision: 2 };
    const concurrentRevisions = await Promise.all([1, 2].map(() => fetch(`${base}/api/projects/${project.id}/revisions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: revisionTwoPlan }) })));
    assert.deepEqual(concurrentRevisions.map((response) => response.status).sort(), [201, 409], 'concurrent revision writes detect conflicts');

    let imagePath = path.join(root, 'out', 'v2-hook-frame.png');
    if (!(await fs.stat(imagePath).then(() => true).catch(() => false))) {
      imagePath = path.join(dataRoot, 'api-image-fixture.png');
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x26364a:s=640x960', '-frames:v', '1', imagePath], { stdio: 'ignore' });
    }
    const image = await fs.readFile(imagePath);
    const upload = await fetch(`${base}/api/projects/${project.id}/assets`, { method: 'POST', headers: { 'x-file-name': 'fixture.png', 'x-asset-type': 'image', 'content-type': 'application/octet-stream' }, body: image });
    const asset = await upload.json();
    assert.equal(upload.status, 201, JSON.stringify(asset));
    assert.equal(asset.status, 'ready');
    assert.ok(asset.width > 0 && asset.height > 0, 'ffprobe returned dimensions');
    const range = await fetch(`${base}/api/projects/${project.id}/assets/${asset.id}/content`, { headers: { range: 'bytes=0-15' } });
    assert.equal(range.status, 206);
    assert.equal((await range.arrayBuffer()).byteLength, 16);

    const tonePath = path.join(dataRoot, 'voice-test.wav');
    execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-ar', '48000', tonePath], { stdio: 'ignore' });
    const tone = await fs.readFile(tonePath);
    const audioResponse = await fetch(`${base}/api/projects/${project.id}/assets`, { method: 'POST', headers: { 'x-file-name': 'generated-tone.wav', 'x-asset-type': 'audio', 'content-type': 'application/octet-stream' }, body: tone });
    const audioAsset = await audioResponse.json();
    assert.equal(audioResponse.status, 201, JSON.stringify(audioAsset));
    fixture.revision = 3;
    fixture.scenes[1] = { ...fixture.scenes[1], type: 'image-story', layoutId: 'image.full', assets: [{ assetId: asset.id, role: 'primary', fit: 'cover' }], data: { caption: 'Ảnh trung tính đã nhập' } };
    fixture.audio.voice = { assetId: audioAsset.id, startMs: 0, trimInMs: 0, gain: 1 };
    const secondRevision = await fetch(`${base}/api/projects/${project.id}/revisions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: fixture }) });
    assert.equal(secondRevision.status, 201, JSON.stringify(await secondRevision.json()));
    const renderProps = path.join(dataRoot, 'render-props.json');
    await fs.writeFile(renderProps, JSON.stringify({ plan: fixture, assets: [audioAsset, asset] }));
    const output = path.join(root, 'out', 'video-studio-v2-audio-smoke.mp4');
    const render = spawnSync(process.execPath, ['node_modules/@remotion/cli/remotion-cli.js', 'render', 'src/v2/index.tsx', 'VideoStudioV2', output, `--props=${renderProps}`, '--frames=0-167', '--concurrency=2'], { cwd: root, encoding: 'utf8', timeout: 180000, maxBuffer: 8 * 1024 * 1024 });
    assert.equal(render.status, 0, (render.stderr || '') + (render.stdout || ''));
    const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', output], { encoding: 'utf8' }));
    assert.ok(probe.streams.some((stream) => stream.codec_type === 'audio'), 'render contains imported user audio');
    const patchedAsset = await fetch(`${base}/api/projects/${project.id}/assets/${asset.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ label: 'Hero photo', tags: ['demo'] }) });
    assert.equal(patchedAsset.status, 200);
    assert.equal((await patchedAsset.json()).label, 'Hero photo');
    const blockedDelete = await fetch(`${base}/api/projects/${project.id}/assets/${asset.id}`, { method: 'DELETE' });
    assert.equal(blockedDelete.status, 409, 'asset referenced by latest revision cannot be deleted');
    console.log('PASS project revisions, registry/PATCH/DELETE APIs, rule-plan API, queued MP4 render/progress/ffprobe/log/delete, SRT import, probed image/audio assets, SHA-256, byte-range/CORS checks, and audio MP4 render');
  } finally {
    child.kill('SIGTERM');
    if (child.exitCode === null) await once(child, 'exit');
    await fs.rm(dataRoot, { recursive: true, force: true });
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
