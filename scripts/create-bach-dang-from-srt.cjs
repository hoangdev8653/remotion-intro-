const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');

(async () => {
  const root = path.resolve(__dirname, '..');
  const port = 46000 + Math.floor(Math.random() * 1000);
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['--experimental-strip-types', 'src/v2/server.mts'], {
    cwd: root, env: { ...process.env, VIDEO_STUDIO_PORT: String(port) }, stdio: 'ignore',
  });
  const json = (value) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) });
  try {
    let healthy = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(`${base}/api/health`)).ok) { healthy = true; break; } } catch {}
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.ok(healthy, 'Video Studio API did not start');
    const name = 'Bạch Đằng 1288 · video chữ từ input.srt';
    const existing = (await (await fetch(`${base}/api/projects`)).json()).find((item) => item.name === name);
    if (existing?.latestRevision) { console.log(`Project already exists: ${existing.id} (revision ${existing.latestRevision})`); return; }
    const source = await fs.readFile(path.join(root, 'input.srt'), 'utf8');
    const project = existing || await (await fetch(`${base}/api/projects`, json({ name, language: 'vi', category: 'documentary', styleProfileId: 'documentary' }))).json();
    assert.ok(project.id);
    const imported = await fetch(`${base}/api/projects/${project.id}/captions/import`, json({ format: 'srt', text: source }));
    const parsed = await imported.json();
    assert.equal(imported.status, 200, JSON.stringify(parsed));
    assert.equal(parsed.segments.length, 13, 'expected all 13 SRT cues');
    assert.equal(parsed.segments.at(-1).endMs, 116600);
    const script = parsed.segments.map((segment) => segment.text).join('\n\n');
    const patched = await fetch(`${base}/api/projects/${project.id}`, { ...json({ script, styleProfileId: 'documentary' }), method: 'PATCH' });
    assert.equal(patched.status, 200, await patched.text());
    const uploaded = await fetch(`${base}/api/projects/${project.id}/assets`, {
      method: 'POST', headers: { 'x-file-name': 'input.srt', 'x-asset-type': 'subtitle', 'content-type': 'application/octet-stream' }, body: source,
    });
    assert.equal(uploaded.status, 201, await uploaded.text());
    const specs = [
      [0, 10000, 'hook', 'hook.typography', 'Bạch Đằng năm 1288', { headline: 'Bạch Đằng năm 1288', kicker: 'CÂU HỎI MỞ ĐẦU' }],
      [10000, 21600, 'text-story', 'text.center', 'Hôm nay, cùng Hôm Nay Có Gì', { lines: ['Hôm nay, cùng Hôm Nay Có Gì'] }],
      [21600, 35000, 'text-story', 'text.stack', 'Hơn 400 chiến thuyền', { lines: ['Hơn 400 chiến thuyền'] }],
      [35000, 43600, 'features', 'features.focus', 'Quy luật thủy triều', { items: [{ title: 'Quy luật thủy triều', text: 'Nước lên, nước xuống' }, { title: 'Cọc gỗ lim', text: 'Ẩn sâu dưới lòng sông' }] }],
      [43600, 53600, 'text-story', 'text.emphasis', 'Khi nước triều dâng', { lines: ['Khi nước triều dâng'] }],
      [53600, 68600, 'features', 'features.cards', 'Kỳ tích quân sự', { items: [{ title: 'Hơn 400 chiến thuyền', text: 'Bị phá hủy' }, { title: 'Ô Mã Nhi', text: 'Bị bắt sống' }] }],
      [68600, 82600, 'text-story', 'text.stack', 'Khí phách kiên cường', { lines: ['Khí phách kiên cường'] }],
      [82600, 95600, 'text-story', 'text.emphasis', 'Bí mật bãi cọc Bạch Đằng', { lines: ['Bí mật bãi cọc Bạch Đằng'] }],
      [95600, 101600, 'text-story', 'text.center', 'Trí tuệ và lòng quả cảm', { lines: ['Trí tuệ và lòng quả cảm'] }],
      [101600, 108600, 'comparison', 'comparison.columns', 'Yếu tố quyết định?', { items: [{ label: 'Bãi cọc Bạch Đằng', text: 'Bí mật chiến thuật' }, { label: 'Đoàn kết toàn dân', text: 'Tinh thần chiến đấu' }] }],
      [108600, 116600, 'outro', 'outro.brand', 'Theo dõi Hôm Nay Có Gì', { headline: 'Theo dõi Hôm Nay Có Gì', cta: 'Để lại ý kiến của bạn' }],
    ];
    const scenes = specs.map(([start, end, type, layoutId, title, data], index) => ({
      id: `${project.id}-scene-${String(index + 1).padStart(2, '0')}`, type, layoutId,
      durationMs: end - start, title, assets: [], motion: { id: index === 0 ? 'rise' : type === 'features' ? 'stagger' : 'fade', intensity: 'subtle' },
      transitionIn: { id: 'cut', durationMs: 0 }, lock: {}, data,
    }));
    const plan = {
      schemaVersion: 2, id: `${project.id}-revision-1`, projectId: project.id, revision: 1, title: name, language: 'vi',
      canvas: { width: 1080, height: 1920, fps: 30 }, themeId: 'classic', styleProfileId: 'documentary',
      diversity: { enabled: false, seed: 'bach-dang-srt-v1', intensity: 'low' }, planner: { kind: 'manual', version: 'srt-storyboard-1' },
      scenes, audio: { voice: null, music: null }, captions: { enabled: true, styleId: 'default', offsetMs: 0, segments: parsed.segments },
      durationPolicy: 'manual', targetDurationMs: 116600, createdAt: new Date().toISOString(),
    };
    const quality = await (await fetch(`${base}/api/projects/${project.id}/quality`, json({ plan }))).json();
    assert.equal(quality.some((item) => item.level === 'error'), false, JSON.stringify(quality));
    const revision = await fetch(`${base}/api/projects/${project.id}/revisions`, json({ plan }));
    assert.equal(revision.status, 201, await revision.text());
    console.log(`Created project ${project.id}: ${scenes.length} text/graphic scenes, ${parsed.segments.length} SRT cues, 116.6s, voice empty`);
    if (quality.length) console.log(`Quality warnings: ${quality.map((item) => item.code).join(', ')}`);
  } finally {
    server.kill('SIGTERM');
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
