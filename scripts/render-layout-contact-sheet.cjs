const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const imageName = '__video_studio_v2_layout_fixture.png';
const videoName = '__video_studio_v2_layout_fixture.mp4';
const imagePath = path.join(root, 'public', imageName);
const videoPath = path.join(root, 'public', videoName);
if (fs.existsSync(imagePath) || fs.existsSync(videoPath)) throw new Error('Reserved layout fixture name already exists in public');
const matrix = [
  ['hook', ['hook.hero', 'hook.split', 'hook.typography']],
  ['image-story', ['image.full', 'image.split', 'image.editorial', 'image.framed']],
  ['text-story', ['text.center', 'text.stack', 'text.emphasis']],
  ['comparison', ['comparison.stack', 'comparison.columns', 'comparison.reveal']],
  ['features', ['features.cards', 'features.step', 'features.focus']],
  ['video-clip', ['video.full', 'video.split', 'video.framed']],
  ['gallery', ['gallery.grid', 'gallery.stack', 'gallery.sequence']],
  ['outro', ['outro.minimal', 'outro.card', 'outro.brand']],
];
const mediaImageId = 'layout-test-image';
const mediaVideoId = 'layout-test-video';
const asset = (id, role = 'primary') => ({ assetId: id, role, fit: 'cover' });
const sceneData = {
  hook: { headline: 'A short opening question', kicker: 'LAYOUT REVIEW', imageUrl: imageName },
  'image-story': { caption: 'Image supplied to the local project' },
  'text-story': { lines: ['A clear line of text', 'with a second supporting sentence.'] },
  comparison: { items: [{ label: 'Earlier', text: 'First distinct point.' }, { label: 'Later', text: 'Second distinct point.' }] },
  features: { items: [{ title: 'First point', text: 'Supporting detail.' }, { title: 'Second point', text: 'Supporting detail.' }, { title: 'Third point', text: 'Supporting detail.' }] },
  'video-clip': { caption: 'Synthetic local footage' },
  gallery: { caption: 'Two supplied images' },
  outro: { cta: 'Optional action' },
};
const scenes = matrix.flatMap(([type, layouts], group) => layouts.map((layoutId, variant) => ({
  id: `layout-${group}-${variant}`, type, layoutId, durationMs: 1800,
  title: type === 'hook' ? 'A short opening question' : `Review ${layoutId}`,
  speakerText: type === 'hook' ? 'A short supporting line.' : undefined,
  assets: type === 'image-story' ? [asset(mediaImageId)] : type === 'video-clip' ? [asset(mediaVideoId)] : type === 'gallery' ? [asset(mediaImageId), asset(mediaImageId, 'secondary')] : type === 'hook' && layoutId === 'hook.split' ? [asset(mediaImageId)] : [],
  motion: { id: 'none' }, transitionIn: { id: 'cut', durationMs: 0 }, lock: {}, data: sceneData[type],
})));
const plan = {
  schemaVersion: 2, id: 'layout-contact-sheet', projectId: 'layout-fixture', revision: 1, title: 'Scene layout review', language: 'en',
  canvas: { width: 1080, height: 1920, fps: 30 }, themeId: 'modern', styleProfileId: 'knowledge',
  diversity: { enabled: false, seed: 'layout-review', intensity: 'low' }, planner: { kind: 'manual', version: 'layout-review-1' }, scenes,
  audio: { voice: null, music: null }, captions: { enabled: false, styleId: 'default', offsetMs: 0, segments: [] }, durationPolicy: 'manual', createdAt: '2026-12-26T00:00:00.000Z',
};
const propsPath = path.join(root, 'out', 'layout-contact-sheet-props.json');
const videoOutput = path.join(root, 'out', 'layout-contact-sheet-video.mp4');
const contactOutput = path.join(root, 'out', 'layout-contact-sheet.png');

try {
  fs.mkdirSync(path.dirname(propsPath), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'color=c=0x307981:s=900x900:d=1', '-vf', 'drawbox=x=80:y=80:w=740:h=740:color=0xf6b759:t=24', '-frames:v', '1', imagePath], { stdio: 'ignore' });
  execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'color=c=0x253954:s=900x1200:r=30:d=2', '-vf', 'drawbox=x=80:y=80:w=740:h=1040:color=0xf6b759:t=20', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', videoPath], { stdio: 'ignore' });
  fs.writeFileSync(propsPath, JSON.stringify({ plan, assets: [
    { id: mediaImageId, type: 'image', status: 'ready', url: imageName, mimeType: 'image/png' },
    { id: mediaVideoId, type: 'video', status: 'ready', url: videoName, mimeType: 'video/mp4' },
  ] }));
  const render = spawnSync(process.execPath, ['node_modules/@remotion/cli/remotion-cli.js', 'render', 'src/index.ts', 'VideoStudioV2', videoOutput, `--props=${propsPath}`, '--concurrency=2'], { cwd: root, encoding: 'utf8', timeout: 300000, maxBuffer: 8 * 1024 * 1024 });
  if (render.status !== 0) throw new Error((render.stderr || '') + (render.stdout || ''));
  const filter = "select='not(mod(n-27,54))',scale=216:384,tile=5x5";
  execFileSync('ffmpeg', ['-y', '-i', videoOutput, '-vf', filter, '-frames:v', '1', '-update', '1', contactOutput], { stdio: 'ignore' });
  console.log(`PASS rendered ${scenes.length} registered layouts. Contact sheet: ${contactOutput}`);
} finally {
  for (const file of [imagePath, videoPath, propsPath]) if (fs.existsSync(file)) fs.unlinkSync(file);
}
