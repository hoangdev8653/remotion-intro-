const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

(async () => {
  const root = path.resolve(__dirname, '..');
  const dataRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'video-studio-ai-'));
  const port = 45000 + Math.floor(Math.random() * 1000);
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['--experimental-strip-types', 'src/v2/server.mts'], { cwd: root,
    env: { ...process.env, VIDEO_STUDIO_DATA_DIR: dataRoot, VIDEO_STUDIO_PORT: String(port) }, stdio: 'ignore' });
  const json = (value) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) });
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 150)); }
    const models = await (await fetch(`${base}/api/ai/models`)).json();
    assert.equal(models.available, true, 'Ollama must be running for this optional integration test');
    assert.ok(models.models.length > 0);
    const script = 'Một thư viện nhỏ mở cửa mỗi sáng. Người đọc chọn sách và ngồi bên cửa sổ. Cuối ngày, họ mang câu chuyện mới về nhà.';
    const projectResponse = await fetch(`${base}/api/projects`, json({ name: 'AI integration smoke', script }));
    assert.equal(projectResponse.status, 201);
    const project = await projectResponse.json();
    const draft = JSON.parse(await fs.readFile(path.join(root, 'src/v2/fixtures/minimal-plan.json'), 'utf8'));
    draft.projectId = project.id;
    draft.scenes[0].lock = { all: true };
    const started = Date.now();
    const result = await fetch(`${base}/api/projects/${project.id}/ai-plan`, json({ script, model: models.models[0], profileId: 'typography', targetDurationMs: 15000, seed: 'ai-smoke', existingPlan: draft }));
    const body = await result.json();
    assert.equal(result.status, 201, JSON.stringify(body));
    assert.equal(body.plan.planner.kind, 'ollama');
    assert.equal(body.plan.planner.model, models.models[0]);
    assert.ok(body.plan.scenes.length >= 3);
    assert.equal(body.plan.scenes[0].id, draft.scenes[0].id, 'unsaved locked scene is preserved');
    assert.ok(body.plan.scenes.some((scene) => scene.speakerText));
    const saved = await (await fetch(`${base}/api/projects/${project.id}/revisions/1`)).json();
    assert.equal(saved.planner.kind, 'ollama');
    const queuedResponse = await fetch(`${base}/api/projects/${project.id}/renders`, json({ revision: 1 }));
    const queued = await queuedResponse.json();
    assert.equal(queuedResponse.status, 202, JSON.stringify(queued));
    let job;
    for (let i = 0; i < 180; i++) {
      await new Promise((r) => setTimeout(r, 500));
      job = await (await fetch(`${base}/api/projects/${project.id}/renders/${queued.id}`)).json();
      if (['completed', 'failed'].includes(job.status)) break;
    }
    assert.equal(job?.status, 'completed', JSON.stringify(job));
    assert.ok(job.outputBytes > 10000);
    const storyboardResponse = await fetch(`${base}/api/projects/${project.id}/ai-plan`, json({
      script: 'Một thư viện mở cửa mỗi sáng. Người đọc chọn sách ở kệ. Họ ngồi bên cửa sổ và trao đổi về câu chuyện. Buổi chiều, thủ thư sắp xếp sách. Cuối ngày mọi người mang sách về nhà.',
      model: models.models[0], profileId: 'knowledge', autoStoryboard: true,
    }));
    const storyboardBody = await storyboardResponse.json();
    assert.equal(storyboardResponse.status, 201, JSON.stringify(storyboardBody));
    assert.ok(storyboardBody.plan.scenes.length >= 4 && storyboardBody.plan.scenes.length <= 15);
    assert.equal(storyboardBody.plan.planner.version, 'ollama-storyboard-2');
    assert.ok(storyboardBody.plan.captions.segments.length > 0, 'storyboard includes a narration SRT draft');
    assert.equal(storyboardBody.plan.targetDurationMs > 0, true);
    const topicProjectResponse = await fetch(`${base}/api/projects`, json({ name: 'Hành trình của một giọt nước' }));
    assert.equal(topicProjectResponse.status, 201);
    const topicProject = await topicProjectResponse.json();
    const topicResponse = await fetch(`${base}/api/projects/${topicProject.id}/ai-plan`, json({ model: models.models[0] }));
    const topicBody = await topicResponse.json();
    assert.equal(topicResponse.status, 201, JSON.stringify(topicBody));
    assert.equal(topicBody.generatedScript, true, 'AI writes a script from the project title');
    assert.ok(topicBody.script.length >= 300 && topicBody.plan.scenes.length >= 4);
    assert.ok(topicBody.plan.targetDurationMs >= 60000 && topicBody.plan.targetDurationMs <= 90000, 'topic-only video follows the 60-90 second target');
    assert.equal(topicBody.script, topicBody.plan.scenes.map((scene) => scene.speakerText || '').filter(Boolean).join('\n\n'), 'saved script matches the final voice narration');
    const imagePrompts = topicBody.plan.scenes.filter((scene) => scene.type === 'image-story').map((scene) => scene.data.imagePrompt);
    assert.ok(imagePrompts.every((prompt) => typeof prompt === 'string' && prompt.length >= 80 && !prompt.startsWith('A contextually accurate illustration')), 'each image scene has a specific AI prompt');
    assert.equal(new Set(imagePrompts).size, imagePrompts.length, 'image prompts differ across scenes');
    const persistedTopic = await (await fetch(`${base}/api/projects/${topicProject.id}`)).json();
    assert.equal(persistedTopic.script, topicBody.script, 'AI script is saved on the project');
    console.log(`PASS Ollama ${models.models[0]} generated ${saved.scenes.length} persisted scenes and rendered ${job.durationMs}ms MP4 in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  } finally {
    server.kill('SIGTERM');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fs.rm(dataRoot, { recursive: true, force: true });
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
