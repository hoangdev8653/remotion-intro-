const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const root = path.resolve(__dirname, '..');
  const projects = path.join(process.env.VIDEO_STUDIO_DATA_DIR || path.join(process.env.LOCALAPPDATA || '', 'VideoStudioV2'), 'projects');
  let match;
  for (const id of await fs.readdir(projects)) {
    const record = JSON.parse(await fs.readFile(path.join(projects, id, 'project.json'), 'utf8'));
    if (record.name === 'Bạch Đằng 1288 · video chữ từ input.srt') { match = record; break; }
  }
  if (!match) throw new Error('Bạch Đằng project not found');
  const plan = JSON.parse(await fs.readFile(path.join(projects, match.id, 'revisions', `${String(match.latestRevision).padStart(6, '0')}.json`), 'utf8'));
  const { captionsToSrt } = await import(pathToFileURL(path.join(root, 'src/v2/core/captionDraft.ts')).href);
  const destination = path.join(root, 'out', 'bach-dang-1288-display.srt');
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, captionsToSrt(plan.captions.segments, plan.captions.offsetMs), 'utf8');
  console.log(`${plan.captions.segments.length} display captions exported to ${destination}`);
})().catch((error) => { console.error(error); process.exitCode = 1; });
