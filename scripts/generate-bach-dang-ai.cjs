const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');

(async () => {
  const port = 49000 + Math.floor(Math.random() * 1000);
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['--experimental-strip-types', 'src/v2/server.mts'], {
    cwd: path.resolve(__dirname, '..'), env: { ...process.env, VIDEO_STUDIO_PORT: String(port) }, stdio: 'ignore',
  });
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 150)); }
    const project = (await (await fetch(`${base}/api/projects`)).json()).find((item) => item.name === 'Bạch Đằng 1288 · video chữ từ input.srt');
    assert.ok(project?.latestRevision, 'Bạch Đằng project not found');
    const previous = await (await fetch(`${base}/api/projects/${project.id}/revisions/${project.latestRevision}`)).json();
    if (previous.planner.kind === 'ollama') { console.log(`AI revision ${previous.revision} already exists`); return; }
    const models = await (await fetch(`${base}/api/ai/models`)).json();
    assert.ok(models.available && models.models.length, 'Ollama model unavailable');
    const model = models.models.find((name) => name === 'gemma4:latest') || models.models[0];
    const response = await fetch(`${base}/api/projects/${project.id}/ai-plan`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, script: project.script, profileId: 'documentary', themeId: 'classic',
        targetDurationMs: 116600, durationPolicy: 'manual', useExistingTimeline: true, existingPlan: previous, preserveLocked: true }),
    });
    const result = await response.json();
    assert.equal(response.status, 201, JSON.stringify(result));
    assert.equal(result.plan.planner.kind, 'ollama');
    assert.equal(result.plan.scenes.length, previous.scenes.length);
    assert.deepEqual(result.plan.scenes.map((scene) => scene.durationMs), previous.scenes.map((scene) => scene.durationMs));
    assert.deepEqual(result.plan.captions.segments, previous.captions.segments);
    console.log(`AI revision ${result.plan.revision} by ${model}: ${result.plan.scenes.map((scene) => scene.type).join(', ')}`);
    console.log(`Project ${project.id}; ${result.plan.captions.segments.length} captions; voice ${result.plan.audio.voice ? 'present' : 'empty'}`);
  } finally { server.kill('SIGTERM'); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
