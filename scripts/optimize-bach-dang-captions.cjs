const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');

(async () => {
  const port = 47000 + Math.floor(Math.random() * 1000);
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['--experimental-strip-types', 'src/v2/server.mts'], {
    cwd: path.resolve(__dirname, '..'), env: { ...process.env, VIDEO_STUDIO_PORT: String(port) }, stdio: 'ignore',
  });
  const json = (value) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) });
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 150)); }
    const project = (await (await fetch(`${base}/api/projects`)).json()).find((item) => item.name === 'Bạch Đằng 1288 · video chữ từ input.srt');
    assert.ok(project?.latestRevision, 'Create the Bạch Đằng project first');
    const plan = await (await fetch(`${base}/api/projects/${project.id}/revisions/${project.latestRevision}`)).json();
    if (plan.captions.segments.some((segment) => /^caption-\d+-\d+$/.test(segment.id))) { console.log('Captions already split'); return; }
    const response = await fetch(`${base}/api/projects/${project.id}/captions/split`, json({ plan }));
    const result = await response.json();
    assert.equal(response.status, 200, JSON.stringify(result));
    const next = { ...plan, id: `${project.id}-revision-${project.latestRevision + 1}`, revision: project.latestRevision + 1,
      captions: { ...plan.captions, segments: result.segments } };
    const quality = await (await fetch(`${base}/api/projects/${project.id}/quality`, json({ plan: next }))).json();
    assert.equal(quality.some((item) => item.level === 'error'), false, JSON.stringify(quality));
    const saved = await fetch(`${base}/api/projects/${project.id}/revisions`, json({ plan: next }));
    assert.equal(saved.status, 201, await saved.text());
    console.log(`Revision ${next.revision}: ${plan.captions.segments.length} original cues -> ${result.segments.length} display captions; ${quality.length} quality warnings`);
  } finally { server.kill('SIGTERM'); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
