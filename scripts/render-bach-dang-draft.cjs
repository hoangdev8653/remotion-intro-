const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');

(async () => {
  const port = 48000 + Math.floor(Math.random() * 1000);
  let base = 'http://127.0.0.1:4317';
  let server;
  try { if (!(await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1500) })).ok) throw new Error('not running'); }
  catch {
    base = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, ['--experimental-strip-types', 'src/v2/server.mts'], {
      cwd: path.resolve(__dirname, '..'), env: { ...process.env, VIDEO_STUDIO_PORT: String(port) }, stdio: 'ignore',
    });
  }
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 150)); }
    const project = (await (await fetch(`${base}/api/projects`)).json()).find((item) => item.name === 'Bạch Đằng 1288 · video chữ từ input.srt');
    assert.ok(project?.latestRevision, 'Bạch Đằng project not found');
    const plan = await (await fetch(`${base}/api/projects/${project.id}/revisions/${project.latestRevision}`)).json();
    const quality = await (await fetch(`${base}/api/projects/${project.id}/quality`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan }) })).json();
    assert.equal(quality.some((item) => item.level === 'error'), false, JSON.stringify(quality));
    if (quality.length) console.log(`Quality warnings: ${quality.map((item) => item.code).join(', ')}`);
    const queuedResponse = await fetch(`${base}/api/projects/${project.id}/renders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ revision: project.latestRevision }) });
    const queued = await queuedResponse.json();
    assert.equal(queuedResponse.status, 202, JSON.stringify(queued));
    console.log(`Rendering revision ${project.latestRevision}, job ${queued.id}`);
    let job;
    for (let i = 0; i < 600; i++) {
      await new Promise((r) => setTimeout(r, 500));
      job = await (await fetch(`${base}/api/projects/${project.id}/renders/${queued.id}`)).json();
      if (['completed', 'failed', 'cancelled'].includes(job.status)) break;
    }
    assert.equal(job?.status, 'completed', JSON.stringify(job));
    console.log(`Completed ${job.durationMs}ms MP4 (${job.outputBytes} bytes), project ${project.id}, job ${queued.id}`);
  } finally { server?.kill('SIGTERM'); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
