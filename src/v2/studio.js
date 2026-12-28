let project = null, plan = null, assets = [], timer = null;
let savedPlanSnapshot = '';
let registry = { scenes: [], themes: [], transitions: ['cut', 'crossfade', 'slide-left', 'slide-right', 'wipe', 'zoom', 'iris', 'flip-3d'] };
let undoStack = [], redoStack = [], revisions = [];
const expandedLogs = new Set();
let previewReady = false, previewFrame = 0, previewTimer = null;
let focusSignature = '';
let aiBusy = false;
let selectedSceneId = '';
let soundControlsOpen = false;

const $ = (id) => document.getElementById(id);
const planningCard = document.querySelector('main > section.card');
planningCard.querySelector('.card-head p').textContent = 'Chỉ cần chủ đề project. AI viết kịch bản, chọn phong cách, thời lượng và dựng kế hoạch scene.';
document.querySelector('.page-sub').textContent = 'Tạo project từ một chủ đề, để AI lập kế hoạch rồi bổ sung ảnh và voice theo từng scene.';
const planningBody = document.createElement('div'); planningBody.className = 'planning-body';
const planningToggle = document.createElement('button'); planningToggle.type = 'button'; planningToggle.className = 'button ghost planning-toggle';
planningToggle.onclick = () => setPlanningCollapsed(!planningCard.classList.contains('planning-collapsed'));
planningCard.querySelector('.card-head').append(planningToggle);
for (const node of [...planningCard.children]) if (!node.classList?.contains('card-head') && node.id !== 'message') planningBody.append(node);
planningCard.append(planningBody);
function setPlanningCollapsed(collapsed) {
  planningCard.classList.toggle('planning-collapsed', collapsed);
  planningToggle.textContent = collapsed ? 'Mở kịch bản và AI' : 'Thu gọn';
  planningToggle.setAttribute('aria-expanded', String(!collapsed));
}
setPlanningCollapsed(false);
const aiStoryboardLabel = document.createElement('label'); aiStoryboardLabel.className = 'inline-check';
const aiStoryboard = document.createElement('input'); aiStoryboard.id = 'aiStoryboard'; aiStoryboard.type = 'checkbox'; aiStoryboard.checked = true;
aiStoryboardLabel.append(aiStoryboard, document.createTextNode('AI tự quyết thời lượng, số scene, hình minh họa và layout'));
$('aiStatus').before(aiStoryboardLabel);
const aiBox = $('aiStatus').closest('.subbox');
const manualSettings = document.createElement('details');
manualSettings.className = 'subbox';
const manualSummary = document.createElement('summary');
manualSummary.textContent = 'Kịch bản và tùy chỉnh thủ công (tùy chọn)';
manualSettings.append(manualSummary);
for (const node of [...planningBody.children]) {
  if (node === aiBox) break;
  manualSettings.append(node);
}
aiBox.after(manualSettings);
$('generateAi').textContent = 'AI tạo kế hoạch từ chủ đề →';
const directionBox = document.createElement('div');
directionBox.className = 'subbox';
directionBox.style.margin = '16px 0';
directionBox.hidden = true;
planningCard.after(directionBox);
const voiceBox = document.createElement('section');
voiceBox.className = 'card';
voiceBox.hidden = true;
directionBox.after(voiceBox);
function wholeVoiceText() {
  return (plan?.scenes || []).map((scene) => (scene.speakerText || scene.title || '').trim()).filter(Boolean).join('\n\n');
}
async function matchTimelineToWholeVoice(asset) {
  if (!asset?.durationMs) throw new Error('Không đọc được thời lượng file voice.');
  const overlapMs = plan.scenes.slice(1).reduce((sum, scene) => sum + (scene.transitionIn.id === 'cut' ? 0 : scene.transitionIn.durationMs), 0);
  const desiredSum = Math.round(asset.durationMs) + overlapMs;
  const currentSum = plan.scenes.reduce((sum, scene) => sum + scene.durationMs, 0);
  const proposed = plan.scenes.map((scene) => {
    const def = getSceneDef(scene.type);
    const min = def?.minDurationMs || 1000, max = def?.maxDurationMs || 120000;
    return Math.max(min, Math.min(max, Math.round(scene.durationMs * desiredSum / currentSum)));
  });
  let difference = desiredSum - proposed.reduce((sum, value) => sum + value, 0);
  for (let index = 0; index < proposed.length && difference; index++) {
    const def = getSceneDef(plan.scenes[index].type);
    const capacity = difference > 0 ? (def?.maxDurationMs || 120000) - proposed[index] : proposed[index] - (def?.minDurationMs || 1000);
    const change = Math.sign(difference) * Math.min(Math.abs(difference), capacity);
    proposed[index] += change; difference -= change;
  }
  if (difference) throw new Error('Voice dài hoặc ngắn hơn giới hạn timeline hiện tại; hãy chỉnh scene hoặc tạo lại kế hoạch.');
  pushUndo();
  plan.scenes.forEach((scene, index) => { scene.durationMs = proposed[index]; });
  normalizeTransitions();
  plan.durationPolicy = 'match-voice';
  plan.targetDurationMs = computeApproxDurationMs();
  if (plan.captions.segments.length && plan.captions.segments.every((segment) => segment.source === 'manual')) {
    const draft = await api(`/api/projects/${project.id}/captions/draft`, json({ plan }));
    plan.captions.segments = draft.segments;
  }
  renderScenes();
  message(`Đã khớp timeline với voice toàn video (${formatDuration(asset.durationMs)}). Kiểm tra lại phụ đề trước khi xuất.`);
}
function renderWholeVoiceBox() {
  voiceBox.hidden = !plan;
  if (!plan) return;
  voiceBox.replaceChildren();
  const heading = document.createElement('h2'); heading.textContent = 'Voice toàn video';
  const description = document.createElement('p'); description.textContent = 'Lời đọc của các scene được ghép theo thứ tự. Tạo một file voice duy nhất từ nội dung này rồi tải lên đây.';
  voiceBox.append(heading, description);
  const actions = document.createElement('div'); actions.className = 'button-row';
  const download = document.createElement('button'); download.className = 'button secondary'; download.textContent = 'Tải lời đọc toàn video .txt';
  download.onclick = () => {
    const url = URL.createObjectURL(new Blob([wholeVoiceText() + '\n'], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `${project.name.replace(/[^\p{L}\p{N}._-]+/gu, '_') || 'video'}-voice-toan-video.txt`;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const fileInput = document.createElement('input'); fileInput.type = 'file'; fileInput.accept = 'audio/*,.mp3,.wav,.m4a,.aac';
  fileInput.setAttribute('aria-label', 'Chọn file voice toàn video');
  const upload = document.createElement('button'); upload.className = 'button secondary'; upload.textContent = 'Tải voice toàn video lên';
  upload.onclick = () => run(async () => {
    const file = fileInput.files[0]; if (!file) throw new Error('Chọn một file voice MP3, WAV hoặc M4A.');
    const [asset] = await uploadFiles([file], false);
    if (asset.type !== 'audio') throw new Error('File đã chọn không phải âm thanh.');
    pushUndo(); plan.audio.voice = { assetId: asset.id, startMs: 0, trimInMs: 0, gain: 1 };
    renderScenes(); message(`Đã gắn ${asset.originalFilename} làm voice cho toàn bộ video. Kiểm tra thời lượng trước khi xuất.`);
  });
  actions.append(download, fileInput, upload); voiceBox.append(actions);
  const track = plan.audio.voice;
  if (track) {
    const asset = assets.find((item) => item.id === track.assetId);
    const status = document.createElement('p');
    const videoMs = computeApproxDurationMs();
    status.textContent = `Voice: ${asset?.originalFilename || track.assetId}${asset?.durationMs ? ` · ${formatDuration(asset.durationMs)}` : ''} · Video: ${formatDuration(videoMs)}`;
    voiceBox.append(status);
    if (asset?.url) { const player = document.createElement('audio'); player.controls = true; player.src = asset.url; player.style.width = '100%'; voiceBox.append(player); }
    if (asset?.durationMs && Math.abs(asset.durationMs - videoMs) > 1500) {
      const warning = document.createElement('p'); warning.className = 'hint'; warning.textContent = 'Thời lượng voice và video đang lệch. Hãy điều chỉnh timeline hoặc dùng nút khớp theo voice bên dưới.'; voiceBox.append(warning);
    }
    if (asset?.durationMs) {
      const match = document.createElement('button'); match.className = 'button secondary'; match.textContent = 'Khớp timeline theo voice';
      match.onclick = () => run(() => matchTimelineToWholeVoice(asset));
      voiceBox.append(match);
    }
    const remove = document.createElement('button'); remove.className = 'button ghost'; remove.textContent = 'Gỡ voice toàn video';
    remove.onclick = () => { pushUndo(); plan.audio.voice = null; renderScenes(); };
    voiceBox.append(remove);
  }
}
function renderCreativeDirection() {
  const direction = plan?.creativeDirection;
  directionBox.hidden = !direction;
  if (!direction) return;
  directionBox.replaceChildren();
  const heading = document.createElement('strong');
  heading.textContent = `Định hướng AI · ${plan.themeId} · ${plan.styleProfileId}`;
  directionBox.append(heading);
  for (const [label, value] of [['Phong cách', direction.summary], ['Hình ảnh', direction.visualRationale], ['Nhạc gợi ý', direction.musicSuggestion]]) {
    if (!value) continue;
    const row = document.createElement('p');
    row.style.margin = '10px 0 0';
    row.textContent = `${label}: ${value}`;
    directionBox.append(row);
  }
  if (project?.script) {
    const scriptDetails = document.createElement('details');
    scriptDetails.style.marginTop = '12px';
    const scriptSummary = document.createElement('summary');
    scriptSummary.textContent = 'Xem lời đọc video';
    const scriptText = document.createElement('p');
    scriptText.style.whiteSpace = 'pre-wrap';
    scriptText.style.lineHeight = '1.6';
    scriptText.textContent = project.script;
    scriptDetails.append(scriptSummary, scriptText);
    directionBox.append(scriptDetails);
  }
}
const projectCard = document.querySelector('.sidebar > section.card');
const createDetails = document.createElement('details'); createDetails.className = 'sidebar-details';
const createSummary = document.createElement('summary'); createSummary.textContent = 'Tạo project mới'; createDetails.append(createSummary);
for (const node of [...projectCard.children].slice(2)) createDetails.append(node);
projectCard.append(createDetails);
const optionalInitialScript = document.createElement('details');
const optionalInitialSummary = document.createElement('summary');
optionalInitialSummary.textContent = 'Có sẵn kịch bản? Nhập ở đây';
optionalInitialScript.append(optionalInitialSummary, document.querySelector('label[for="newScript"]'), $('newScript'));
createDetails.insertBefore(optionalInitialScript, $('create').parentElement);
document.querySelector('label[for="newName"]').textContent = 'Chủ đề hoặc tên video mới';
$('newName').placeholder = 'Ví dụ: Hành trình của một giọt nước';
function openSceneEditor(index) {
  const scene = plan?.scenes[index]; if (!scene) return;
  previewFrame = timelineData().scenes[index]?.start || 0;
  if (selectedSceneId !== scene.id) { selectedSceneId = scene.id; renderScenes(); }
  else renderTimeline();
  refreshPreview();
  $('scenes').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
const message = (value) => { $('message').textContent = value; };
const api = async (url, options) => {
  const response = await fetch(url, options);
  const text = await response.text();
  let value;
  try { value = text ? JSON.parse(text) : {}; } catch { value = { error: text || `HTTP ${response.status}` }; }
  if (!response.ok) throw new Error(value.error || `HTTP ${response.status}`);
  return value;
};
const json = (value, method = 'POST') => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) });
const run = async (action) => { try { await action(); } catch (error) { message(error.message); } };

const getSceneDef = (type) => registry.scenes.find((item) => item.id === type);
const formatBytes = (bytes) => !bytes ? '' : bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
const formatDuration = (ms) => ms ? `${(ms / 1000).toFixed(1)}s` : '';

function timelineData() {
  if (!plan?.scenes?.length) return { scenes: [], frames: 0, fps: 30 };
  const fps = plan.canvas.fps;
  let endMs = 0;
  const scenes = plan.scenes.map((scene, index) => {
    const overlap = index && scene.transitionIn.id !== 'cut' ? scene.transitionIn.durationMs : 0;
    const startMs = endMs - overlap;
    endMs = startMs + scene.durationMs;
    return { start: Math.round(startMs * fps / 1000), end: Math.round(endMs * fps / 1000), scene };
  });
  return { scenes, frames: scenes.at(-1).end, fps };
}

function normalizeTransitions() {
  plan.scenes.forEach((scene, index) => {
    if (!index || scene.transitionIn.id === 'cut') { scene.transitionIn = { id: 'cut', durationMs: 0 }; return; }
    const limit = Math.floor(Math.min(900, scene.durationMs * .25, plan.scenes[index - 1].durationMs * .25));
    scene.transitionIn.durationMs = Math.min(scene.transitionIn.durationMs, limit);
    if (!scene.transitionIn.durationMs) scene.transitionIn.id = 'cut';
  });
}

function refreshPreview() {
  if (!previewReady || !plan || !project) return;
  const catalog = assets.map((asset) => ({ id: asset.id, type: asset.type, status: asset.status, mimeType: asset.mimeType,
    url: asset.url || `/api/projects/${project.id}/assets/${asset.id}/content`, durationMs: asset.durationMs, width: asset.width, height: asset.height, hasAudio: asset.hasAudio }));
  $('preview').contentWindow.postMessage({ type: 'video-studio-preview', plan: structuredClone(plan), assets: catalog, selectedFrame: previewFrame }, location.origin);
}

function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => { renderTimeline(); refreshPreview(); }, 180);
}

function updateSceneFocus() {
  const focus = $('sceneFocus');
  if (!focus) return;
  const { scenes, fps } = timelineData();
  const index = scenes.findIndex((item) => previewFrame >= item.start && previewFrame < item.end);
  const activeScene = index < 0 ? null : scenes[index];
  const globalMs = previewFrame * 1000 / fps;
  const localMs = activeScene ? globalMs - activeScene.start * 1000 / fps : 0;
  const activeBeat = activeScene && plan.captions.enabled ? plan.captions.segments.find((cue) => {
    const start = cue.startMs + plan.captions.offsetMs;
    return globalMs >= start && globalMs < cue.endMs + plan.captions.offsetMs;
  }) : null;
  const activeLayers = activeScene ? (activeScene.scene.layers || []).filter((layer) => localMs >= layer.startMs && localMs < layer.endMs) : [];
  const signature = index < 0 ? 'empty' : `${index}:${activeScene.scene.title}:${activeScene.scene.speakerText}:${activeScene.scene.data.caption}:${activeScene.scene.layoutId}:${activeScene.scene.motion.id}:${activeScene.start}:${activeScene.end}:${activeBeat?.id || ''}:${activeLayers.map((layer) => layer.id).join(',')}`;
  if (signature === focusSignature) return;
  focusSignature = signature;
  focus.replaceChildren();
  const kicker = document.createElement('div'); kicker.className = 'scene-focus-kicker';
  kicker.textContent = index < 0 ? 'Chưa có scene' : `Scene ${index + 1} / ${scenes.length} · ${scenes[index].scene.type}`;
  const title = document.createElement('div'); title.className = 'scene-focus-title';
  const meta = document.createElement('div'); meta.className = 'scene-focus-meta';
  if (index < 0) {
    title.textContent = 'Tạo kế hoạch để bắt đầu';
    meta.textContent = 'Chọn một scene trên timeline để xem thông tin và chỉnh sửa.';
  } else {
    const { scene, start, end } = scenes[index];
    const asset = scene.assets[0] ? assets.find((item) => item.id === scene.assets[0].assetId) : null;
    title.textContent = scene.title || scene.speakerText || scene.data.caption || scene.data.headline || scene.type;
    const activity = [activeBeat ? `Beat: ${activeBeat.text}` : '', activeLayers.length ? `Layer đang hiện: ${activeLayers.map((layer) => layer.type).join(', ')}` : ''].filter(Boolean).join(' · ');
    meta.textContent = `${(start / fps).toFixed(1)}–${(end / fps).toFixed(1)}s · ${scene.layoutId} · ${scene.motion.id}${asset ? ` · ${asset.originalFilename}` : ''}${activity ? ` · ${activity}` : ''}`;
    const open = document.createElement('button'); open.className = 'button ghost'; open.textContent = 'Chỉnh scene này ↓';
    open.onclick = () => openSceneEditor(index);
    focus.append(kicker, title, meta, open);
    return;
  }
  focus.append(kicker, title, meta);
}

function renderTimelineLanes(frames, fps) {
  const ruler = $('timelineRuler'); const lanes = $('timelineLanes');
  ruler.replaceChildren(); lanes.replaceChildren();
  if (!frames || !plan) return;
  const seconds = frames / fps;
  const step = seconds <= 20 ? 2 : seconds <= 60 ? 5 : seconds <= 120 ? 10 : 20;
  for (let s = 0; s <= seconds; s += step) {
    const tick = document.createElement('span'); tick.className = 'timeline-tick';
    tick.style.left = `${s / seconds * 100}%`; tick.textContent = `${s}s`; ruler.append(tick);
  }
  const addLane = (name, items, style) => {
    const row = document.createElement('div'); row.className = 'timeline-lane';
    const label = document.createElement('span'); label.className = 'lane-name'; label.textContent = name;
    const track = document.createElement('div'); track.className = 'lane-track';
    for (const item of items) {
      const start = Math.max(0, Math.round(item.startMs * fps / 1000));
      const end = Math.min(frames, Math.round(item.endMs * fps / 1000));
      if (end <= start) continue;
      const segment = document.createElement('span'); segment.className = `lane-segment ${style}`;
      segment.style.left = `${start / frames * 100}%`; segment.style.width = `${(end - start) / frames * 100}%`;
      segment.textContent = item.label; segment.title = item.label; track.append(segment);
    }
    row.append(label, track); lanes.append(row);
  };
  for (const kind of ['voice', 'music']) {
    const track = plan.audio[kind];
    const asset = track ? assets.find((item) => item.id === track.assetId) : null;
    const endMs = track ? (kind === 'music' && track.loop ? seconds * 1000 : track.startMs + Math.max(0, (track.trimOutMs || asset?.durationMs || seconds * 1000) - track.trimInMs)) : 0;
    addLane(kind === 'voice' ? 'Voice' : 'Nhạc', track ? [{ startMs: track.startMs, endMs, label: asset?.originalFilename || kind }] : [], kind);
  }
  addLane('Phụ đề', plan.captions.enabled ? plan.captions.segments.map((item) => ({ startMs: item.startMs + plan.captions.offsetMs, endMs: item.endMs + plan.captions.offsetMs, label: item.text })) : [], 'caption');
  const beatItems = [];
  const layerItems = [];
  for (const [sceneIndex, timed] of timelineData().scenes.entries()) {
    const sceneStartMs = timed.start * 1000 / fps;
    const sceneEndMs = timed.end * 1000 / fps;
    if (plan.captions.enabled) for (const cue of plan.captions.segments) {
      const startMs = Math.max(sceneStartMs, cue.startMs + plan.captions.offsetMs);
      const endMs = Math.min(sceneEndMs, cue.endMs + plan.captions.offsetMs);
      if (endMs > startMs) beatItems.push({ startMs, endMs, label: `Scene ${sceneIndex + 1}: ${cue.text}` });
    }
    for (const layer of timed.scene.layers || []) layerItems.push({
      startMs: sceneStartMs + layer.startMs,
      endMs: sceneStartMs + layer.endMs,
      label: `Scene ${sceneIndex + 1}: ${layer.type} · ${layer.id}`,
    });
  }
  if (beatItems.length) addLane('Beat', beatItems, 'beat');
  if (layerItems.length) addLane('Layer', layerItems, 'layer');
}

function renderShotList(scenes, fps) {
  const list = $('shotList');
  list.replaceChildren();
  scenes.forEach(({ scene, start, end }, index) => {
    const card = document.createElement('button'); card.type = 'button';
    card.className = `shot-card${previewFrame >= start && previewFrame < end ? ' active' : ''}`;
    const number = document.createElement('span'); number.className = 'shot-number'; number.textContent = String(index + 1).padStart(2, '0');
    const copy = document.createElement('span'); copy.className = 'shot-copy';
    const title = document.createElement('strong'); title.textContent = scene.title || scene.speakerText || scene.data.caption || scene.type;
    const meta = document.createElement('span'); meta.textContent = `${(start / fps).toFixed(1)}s · ${((end - start) / fps).toFixed(1)}s · ${scene.type}`;
    copy.append(title, meta); card.append(number, copy);
    card.onclick = () => { previewFrame = start; refreshPreview(); renderTimeline(); openSceneEditor(index); };
    list.append(card);
  });
}

function renderTimeline() {
  const track = $('timelineTrack');
  if (!track) return;
  track.replaceChildren();
  const { scenes, frames, fps } = timelineData();
  const duration = frames ? (frames / fps).toFixed(1) : '0.0';
  $('timelineTime').textContent = `${(previewFrame / fps).toFixed(1)}s / ${duration}s`;
  renderTimelineLanes(frames, fps);
  renderShotList(scenes, fps);
  updateSceneFocus();
  if (!frames) return;
  const playhead = document.createElement('div'); playhead.className = 'timeline-playhead';
  playhead.style.left = `${Math.min(100, previewFrame / frames * 100)}%`;
  track.append(playhead);
  scenes.forEach(({ scene, start, end }, index) => {
    const block = document.createElement('div'); block.className = `timeline-block${previewFrame >= start && previewFrame < end ? ' active' : ''}`;
    block.style.left = `${start / frames * 100}%`; block.style.width = `${Math.max(1.5, (end - start) / frames * 100)}%`;
    block.textContent = `${index + 1} · ${scene.title || scene.type}`; block.title = `${scene.title || scene.type} · ${(scene.durationMs / 1000).toFixed(1)}s`;
    const handle = document.createElement('span'); handle.className = 'resize-handle'; block.append(handle);
    const transitionHandle = document.createElement('span'); transitionHandle.className = 'transition-handle';
    if (index > 0) block.append(transitionHandle);
    block.onpointerdown = (event) => {
      event.stopPropagation(); event.preventDefault();
      const originX = event.clientX, originalMs = scene.durationMs, originalTransitionMs = scene.transitionIn.durationMs;
      const resize = event.target === handle;
      const transitionResize = event.target === transitionHandle;
      let moved = false, snapshot = false;
      block.setPointerCapture(event.pointerId);
      block.onpointermove = (move) => {
        if (!block.hasPointerCapture(move.pointerId)) return;
        const dx = move.clientX - originX;
        if (Math.abs(dx) < 5) return;
        moved = true;
        if (resize || transitionResize) {
          if (!snapshot) { pushUndo(); snapshot = true; }
          const delta = dx / track.clientWidth * frames / fps * 1000;
          if (transitionResize) {
            const previous = plan.scenes[index - 1];
            const limit = Math.min(900, scene.durationMs * .25, previous.durationMs * .25);
            const next = Math.max(0, Math.min(limit, Math.round((originalTransitionMs - delta) / 50) * 50));
            scene.transitionIn = { id: next ? (scene.transitionIn.id === 'cut' ? 'crossfade' : scene.transitionIn.id) : 'cut', durationMs: next };
            updateSummary(); return;
          }
          const next = Math.max(1000, Math.min(120000, Math.round((originalMs + delta) / 100) * 100));
          const following = plan.scenes[index + 1];
          if (following?.transitionIn.id !== 'cut' && following.transitionIn.durationMs > next * .25) return;
          scene.durationMs = next;
          updateSummary();
        }
      };
      block.onpointerup = (up) => {
        block.releasePointerCapture(up.pointerId);
        if ((resize || transitionResize) && moved) { renderScenes(); return; }
        if (moved) {
          const rect = track.getBoundingClientRect();
          const targetFrame = Math.max(0, Math.min(frames - 1, (up.clientX - rect.left) / rect.width * frames));
          const target = scenes.findIndex((item) => targetFrame >= item.start && targetFrame < item.end);
          if (target >= 0 && target !== index) {
            pushUndo(); const [picked] = plan.scenes.splice(index, 1); plan.scenes.splice(target, 0, picked);
            normalizeTransitions(); renderScenes(); return;
          }
        }
        previewFrame = start;
        refreshPreview(); renderTimeline();
        openSceneEditor(index);
      };
    };
    track.append(block);
  });
  track.onclick = (event) => {
    if (event.target !== track) return;
    const rect = track.getBoundingClientRect();
    previewFrame = Math.max(0, Math.min(frames - 1, Math.round((event.clientX - rect.left) / rect.width * frames)));
    refreshPreview(); renderTimeline();
  };
}

window.addEventListener('message', (event) => {
  if (event.origin !== location.origin || event.source !== $('preview')?.contentWindow) return;
  if (event.data?.type === 'video-studio-preview-ready') { previewReady = true; refreshPreview(); }
  if (event.data?.type === 'video-studio-preview-frame') {
    previewFrame = event.data.frame;
    const { fps, frames } = timelineData();
    $('timelineTime').textContent = `${(previewFrame / fps).toFixed(1)}s / ${(frames / fps).toFixed(1)}s`;
    $('timelineTrack').querySelector('.timeline-playhead')?.style.setProperty('left', `${frames ? previewFrame / frames * 100 : 0}%`);
    const activeIndex = timelineData().scenes.findIndex((item) => previewFrame >= item.start && previewFrame < item.end);
    if (activeIndex >= 0 && plan?.scenes[activeIndex]?.id !== selectedSceneId) {
      selectedSceneId = plan.scenes[activeIndex].id;
      renderScenes();
      clearTimeout(previewTimer);
    }
    $('timelineTrack').querySelectorAll('.timeline-block').forEach((block, index) => block.classList.toggle('active', index === activeIndex));
    $('shotList').querySelectorAll('.shot-card').forEach((card, index) => card.classList.toggle('active', index === activeIndex));
    updateSceneFocus();
  }
});
$('preview').onload = () => { previewReady = true; refreshPreview(); };

function computeApproxDurationMs() {
  if (!plan || !plan.scenes.length) return 0;
  let end = 0;
  plan.scenes.forEach((scene, index) => {
    const overlap = index > 0 && scene.transitionIn.id !== 'cut' ? (scene.transitionIn.durationMs || 0) : 0;
    end = Math.max(0, end - overlap) + (Number(scene.durationMs) || 0);
  });
  return end;
}

function updateSummary() {
  const count = plan?.scenes.length || 0;
  const totalSec = (computeApproxDurationMs() / 1000).toFixed(1);
  const captions = plan?.captions?.enabled ? ` · ${plan.captions.segments.length} phụ đề` : '';
  $('timelineSummary').textContent = `${count} scene · ${totalSec}s${captions}`;
  $('undoBtn').disabled = undoStack.length === 0;
  $('redoBtn').disabled = redoStack.length === 0;
  $('addSceneBtn').disabled = !plan;
  $('loadRevisionBtn').disabled = !project || !$('revisionSelect').value;
  $('revisionSelect').disabled = !project || revisions.length === 0;
  schedulePreview();
}

function pushUndo() {
  if (!plan) return;
  undoStack.push(structuredClone(plan));
  if (undoStack.length > 30) undoStack.shift();
  redoStack = [];
  updateSummary();
}

function updateActions() {
  aiStoryboard.disabled = !$('script').value.trim();
  if (aiStoryboard.disabled) aiStoryboard.checked = true;
  $('create').disabled = !$('newName').value.trim();
  $('upload').disabled = !project || !$('files').files.length;
  $('generate').disabled = !project || !$('script').value.trim();
  $('generateAi').disabled = aiBusy || !project || !$('aiModel').value;
  $('saveMeta').disabled = !project;
  $('save').disabled = !plan;
  $('render').disabled = !plan;
  updateSummary();
}

async function loadAiModels() {
  const select = $('aiModel');
  try {
    const result = await api('/api/ai/models');
    select.replaceChildren();
    for (const model of result.models) {
      const option = document.createElement('option'); option.value = model; option.textContent = model; select.append(option);
    }
    select.disabled = !result.available || !result.models.length;
    $('aiStatus').textContent = select.disabled ? 'Ollama chưa chạy hoặc chưa có model. Mở Ollama, sau đó tải lại trang.' : `Đã kết nối Ollama · ${result.models.length} model cục bộ. Chỉ cần tên project: AI sẽ viết kịch bản, chọn phong cách, thời lượng và scene.`;
  } catch { select.disabled = true; $('aiStatus').textContent = 'Không kiểm tra được Ollama. Tải lại trang để thử lại.'; }
  updateActions();
}

async function loadRegistry() {
  registry = await api('/api/registry');
  const themeSelect = $('theme');
  themeSelect.replaceChildren();
  for (const theme of registry.themes) {
    const opt = document.createElement('option');
    opt.value = theme.id;
    opt.textContent = theme.labelVi || theme.id;
    themeSelect.append(opt);
  }
  const addType = $('addSceneType');
  addType.replaceChildren();
  for (const def of registry.scenes) {
    const opt = document.createElement('option');
    opt.value = def.id;
    opt.textContent = `${def.labelVi} (${def.id})`;
    addType.append(opt);
  }
}

async function refreshProjects() {
  const list = await api('/api/projects');
  $('projects').replaceChildren();
  for (const item of list) {
    const button = document.createElement('button');
    button.textContent = item.name;
    button.className = item.id === project?.id ? 'active' : '';
    button.onclick = () => run(() => selectProject(item.id));
    $('projects').append(button);
  }
}

async function refreshRevisions() {
  if (!project) return;
  revisions = await api(`/api/projects/${project.id}/revisions`);
  const select = $('revisionSelect');
  select.replaceChildren();
  for (const rev of revisions) {
    const opt = document.createElement('option');
    opt.value = String(rev);
    opt.textContent = `Revision ${rev}${rev === project.latestRevision ? ' (mới nhất)' : ''}`;
    select.append(opt);
  }
  if (plan) select.value = String(plan.revision);
  updateSummary();
}

async function selectProject(id) {
  project = await api(`/api/projects/${id}`);
  previewFrame = 0;
  focusSignature = '';
  plan = project.latestRevision ? await api(`/api/projects/${id}/revisions/${project.latestRevision}`) : null;
  selectedSceneId = plan?.scenes[0]?.id || '';
  setPlanningCollapsed(!!plan);
  createDetails.open = !plan;
  savedPlanSnapshot = plan ? JSON.stringify(plan) : '';
  undoStack = [];
  redoStack = [];
  assets = await api(`/api/projects/${id}/assets`);
  $('projectTitle').textContent = project.name;
  $('script').value = project.script || project.brief || '';
  $('profile').value = project.styleProfileId || 'knowledge';
  if (plan) {
    $('theme').value = plan.themeId || 'modern';
    $('matchVoice').checked = plan.durationPolicy === 'match-voice';
    $('seconds').value = String(Math.round(computeApproxDurationMs() / 1000));
    if (plan.diversity?.seed) $('seed').value = plan.diversity.seed;
  }
  aiStoryboard.checked = !plan?.audio?.voice;
  renderAssets();
  renderScenes();
  await Promise.all([refreshRevisions(), refreshJobs(), refreshProjects()]);
  message(`Revision hiện tại: ${project.latestRevision}`);
  updateActions();
}

function renderAssets() {
  $('assets').replaceChildren();
  for (const asset of assets) {
    const row = document.createElement('div');
    row.className = 'asset-row';
    const meta = document.createElement('div');
    meta.className = 'asset-meta';
    const name = document.createElement('strong');
    name.textContent = asset.originalFilename;
    const info = document.createElement('span');
    const dims = asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : '';
    const dur = asset.durationMs ? ` · ${formatDuration(asset.durationMs)}` : '';
    info.textContent = `${asset.type} · ${asset.status}${dims}${dur}`;
    if (asset.status !== 'ready') info.className = 'asset-bad';
    meta.append(name, info);
    const del = document.createElement('button');
    del.className = 'button danger';
    del.textContent = 'Xóa';
    del.onclick = () => run(async () => {
      if (!confirm(`Xóa tài nguyên "${asset.originalFilename}"?`)) return;
      await api(`/api/projects/${project.id}/assets/${asset.id}`, { method: 'DELETE' });
      assets = await api(`/api/projects/${project.id}/assets`);
      renderAssets();
      renderScenes();
      message(`Đã xóa ${asset.originalFilename}`);
    });
    row.append(meta, del);
    $('assets').append(row);
  }
}

function makeEmptyScene(type) {
  const def = getSceneDef(type);
  const baseAssets = [];
  const data = type === 'hook' ? { headline: 'Tiêu đề mở đầu', kicker: 'MỞ ĐẦU' }
    : type === 'comparison' ? { items: [{ label: 'Trước', text: '' }, { label: 'Sau', text: '' }] }
    : type === 'features' ? { items: [{ title: 'Điểm chính 1', text: '' }, { title: 'Điểm chính 2', text: '' }] }
    : type === 'outro' ? { headline: 'Cảm ơn bạn đã xem', commentCta: 'Bạn nghĩ sao? Hãy bình luận ý kiến bên dưới.', cta: 'Theo dõi Hôm Nay Có Gì để biết thêm thông tin hữu ích.', ctaAnimation: 'subscribe-bell' }
    : type === 'text-story' ? { lines: ['Nội dung mới'] }
    : { caption: '' };
  return {
    id: `${project.id}-scene-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`,
    type,
    layoutId: def?.layouts[0] || `${type}.default`,
    durationMs: def?.preferredDurationMs?.[0] || 4000,
    title: type === 'hook' || type === 'outro' ? data.headline : undefined,
    speakerText: type === 'text-story' ? 'Nội dung mới' : undefined,
    assets: baseAssets,
    motion: { id: def?.supportedMotions.find((m) => m !== 'none') || 'none', intensity: 'subtle' },
    transitionIn: { id: plan.scenes.length ? 'crossfade' : 'cut', durationMs: plan.scenes.length ? Math.min(600, Math.floor(plan.scenes.at(-1).durationMs * .25), Math.floor((def?.minDurationMs || 3000) * .25)) : 0 },
    lock: {},
    data: { ...data, visualMode: type === 'image-story' ? 'image' : 'graphics' },
  };
}

function labeled(container, text, node) {
  const wrap = document.createElement('div');
  const label = document.createElement('label');
  label.textContent = text;
  wrap.append(label, node);
  container.append(wrap);
}

function renderScenes() {
  renderCreativeDirection();
  renderWholeVoiceBox();
  $('scenes').replaceChildren();
  if (!plan) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'Tạo kế hoạch để xem và chỉnh từng scene tại đây.';
    $('scenes').append(empty);
    updateActions();
    return;
  }

  if (!plan.scenes.some((scene) => scene.id === selectedSceneId)) selectedSceneId = plan.scenes[0]?.id || '';

  plan.scenes.forEach((scene, index) => {
    if (scene.id !== selectedSceneId) return;
    const def = getSceneDef(scene.type);
    const card = document.createElement('div');
    card.className = `scene${scene.lock?.all ? ' locked' : ''}`;

    const head = document.createElement('div');
    head.className = 'scene-head';
    const heading = document.createElement('h3');
    heading.textContent = `${index + 1}. ${def?.labelVi || scene.type} (${scene.type})`;
    const actions = document.createElement('div');
    actions.className = 'scene-actions';
    const previousScene = document.createElement('button'); previousScene.className = 'button ghost'; previousScene.textContent = '← Scene trước'; previousScene.disabled = index === 0;
    previousScene.onclick = () => openSceneEditor(index - 1);
    const nextScene = document.createElement('button'); nextScene.className = 'button ghost'; nextScene.textContent = 'Scene sau →'; nextScene.disabled = index === plan.scenes.length - 1;
    nextScene.onclick = () => openSceneEditor(index + 1);

    const lockBtn = document.createElement('button');
    lockBtn.className = 'button ghost';
    lockBtn.textContent = scene.lock?.all ? '🔒 Đã khóa' : '🔓 Khóa';
    lockBtn.onclick = () => { pushUndo(); scene.lock = { ...(scene.lock || {}), all: !scene.lock?.all }; renderScenes(); };

    const upBtn = document.createElement('button');
    upBtn.className = 'button ghost';
    upBtn.textContent = '↑';
    upBtn.disabled = index === 0;
    upBtn.onclick = () => {
      pushUndo();
      [plan.scenes[index - 1], plan.scenes[index]] = [plan.scenes[index], plan.scenes[index - 1]];
      normalizeTransitions();
      previewFrame = timelineData().scenes[index - 1]?.start || 0;
      renderScenes();
    };

    const downBtn = document.createElement('button');
    downBtn.className = 'button ghost';
    downBtn.textContent = '↓';
    downBtn.disabled = index === plan.scenes.length - 1;
    downBtn.onclick = () => {
      pushUndo();
      [plan.scenes[index], plan.scenes[index + 1]] = [plan.scenes[index + 1], plan.scenes[index]];
      normalizeTransitions();
      previewFrame = timelineData().scenes[index + 1]?.start || 0;
      renderScenes();
    };

    const dupBtn = document.createElement('button');
    dupBtn.className = 'button ghost';
    dupBtn.textContent = '⧉ Nhân bản';
    dupBtn.onclick = () => {
      pushUndo();
      const copy = structuredClone(scene);
      copy.id = `${project.id}-scene-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;
      copy.lock = {};
      plan.scenes.splice(index + 1, 0, copy);
      selectedSceneId = copy.id;
      previewFrame = timelineData().scenes[index + 1]?.start || 0;
      renderScenes();
    };

    const delBtn = document.createElement('button');
    delBtn.className = 'button danger';
    delBtn.textContent = 'Xóa';
    delBtn.disabled = plan.scenes.length <= 1;
    delBtn.onclick = () => {
      pushUndo();
      plan.scenes.splice(index, 1);
      normalizeTransitions();
      selectedSceneId = plan.scenes[Math.min(index, plan.scenes.length - 1)]?.id || '';
      previewFrame = timelineData().scenes[Math.min(index, plan.scenes.length - 1)]?.start || 0;
      renderScenes();
    };

    actions.append(previousScene, nextScene, lockBtn, upBtn, downBtn, dupBtn, delBtn);
    head.append(heading, actions);
    card.append(head);

    const textRow = document.createElement('div');
    textRow.className = 'field-grid-2';
    const titleInput = document.createElement('input');
    titleInput.value = scene.title || scene.data.headline || '';
    titleInput.oninput = () => { scene.title = titleInput.value; scene.data.headline = titleInput.value; };
    labeled(textRow, 'Tiêu đề', titleInput);

    const duration = document.createElement('input');
    duration.type = 'number';
    duration.min = '1000';
    duration.max = '120000';
    duration.step = '100';
    duration.value = scene.durationMs;
    duration.oninput = () => {
      const parsed = Math.round(Number(duration.value));
      if (Number.isFinite(parsed) && parsed > 0) { scene.durationMs = parsed; updatePace(); updateSummary(); }
    };
    labeled(textRow, 'Thời lượng (ms)', duration);
    card.append(textRow);

    const sceneContentRow = document.createElement('div'); sceneContentRow.className = 'scene-content-grid';
    const narrativePanel = document.createElement('div');
    const body = document.createElement('textarea');
    body.value = scene.speakerText || (Array.isArray(scene.data.lines) ? scene.data.lines.join('\n') : (scene.data.caption || ''));
    const pace = document.createElement('div'); pace.className = 'hint';
    const updatePace = () => {
      const words = body.value.trim().split(/\s+/).filter(Boolean).length;
      const seconds = Math.max(1, scene.durationMs / 1000);
      const wordsPerSecond = words / seconds;
      pace.textContent = `${words} từ / ${seconds.toFixed(1)} giây · ${wordsPerSecond.toFixed(1)} từ/giây${wordsPerSecond > 3.2 ? ' · Lời đọc có thể quá nhanh' : ''}`;
      pace.style.color = wordsPerSecond > 3.2 ? 'var(--amber)' : 'var(--muted)';
    };
    body.oninput = () => { scene.speakerText = body.value; updatePace(); };
    labeled(narrativePanel, 'Đoạn lời đọc (ghép vào voice toàn video)', body);
    narrativePanel.append(pace); updatePace();

    const displayText = document.createElement('input');
    displayText.value = scene.data.displayText || scene.data.caption || (Array.isArray(scene.data.lines) ? scene.data.lines.join(' ') : '') || '';
    displayText.placeholder = 'Chữ ngắn xuất hiện trên video';
    displayText.oninput = () => { scene.data.displayText = displayText.value; schedulePreview(); };
    labeled(narrativePanel, 'Chữ hiển thị trên scene', displayText);
    sceneContentRow.append(narrativePanel);

    if (!['video-clip', 'gallery'].includes(scene.type)) {
      const visual = document.createElement('div'); visual.className = 'subbox visual-box';
      const visualTitle = document.createElement('div'); visualTitle.className = 'subbox-title'; visualTitle.textContent = 'Minh họa cho scene này'; visual.append(visualTitle);
      const mode = document.createElement('select');
      for (const [value, label] of [['graphics', 'Không cần ảnh · dùng nền và icon'], ['image', 'Cần ảnh minh họa']]) {
        const option = document.createElement('option'); option.value = value; option.textContent = label; mode.append(option);
      }
      mode.value = scene.type === 'outro' ? 'graphics' : scene.data.visualMode || (scene.type === 'image-story' ? 'image' : 'graphics');
      mode.disabled = scene.type === 'outro';
      mode.onchange = () => {
        pushUndo(); scene.data.visualMode = mode.value;
        if (mode.value === 'image' && scene.type !== 'hook' && scene.type !== 'image-story') { scene.type = 'image-story'; scene.layoutId = 'image.full'; scene.motion.id = 'ken-burns'; }
        if (mode.value === 'graphics' && scene.type === 'image-story') { scene.type = 'text-story'; scene.layoutId = 'text.center'; scene.motion.id = 'rise'; scene.assets = []; }
        if (scene.type === 'hook') { scene.layoutId = mode.value === 'image' ? 'hook.split' : 'hook.typography'; if (mode.value === 'graphics') scene.assets = []; }
        renderScenes();
      };
      visual.append(mode);
      const needsImage = mode.value === 'image';
      const status = document.createElement('div'); status.className = `visual-status${scene.assets[0] ? ' ready' : ''}`;
      status.textContent = needsImage ? (scene.assets[0] ? 'Đã gắn ảnh vào scene này' : 'Đang chờ ảnh minh họa cho scene này') : 'Scene này dùng nền đồ họa và icon; không cần tải ảnh.';
      visual.append(status);
      if (!needsImage) {
        const graphicTemplate = document.createElement('select');
        for (const [value, label] of [['orbit', 'Quỹ đạo chuyển động'], ['constellation', 'Chòm sao và điểm sáng'], ['diagram', 'Sơ đồ hình khối']]) {
          const option = document.createElement('option'); option.value = value; option.textContent = label; graphicTemplate.append(option);
        }
        graphicTemplate.value = scene.data.graphicTemplate || 'orbit';
        graphicTemplate.onchange = () => { pushUndo(); scene.data.graphicTemplate = graphicTemplate.value; schedulePreview(); };
        labeled(visual, 'Mẫu nền Remotion', graphicTemplate);
        const iconSelect = document.createElement('select');
        for (const value of ['', 'sparkles', 'ship', 'waves', 'anchor', 'swords', 'crown', 'shield', 'map', 'target', 'compass', 'book', 'scroll', 'flag']) {
          const option = document.createElement('option'); option.value = value; option.textContent = value || 'Tự chọn theo nội dung'; iconSelect.append(option);
        }
        iconSelect.value = scene.data.iconId || '';
        iconSelect.onchange = () => { pushUndo(); if (iconSelect.value) scene.data.iconId = iconSelect.value; else delete scene.data.iconId; schedulePreview(); };
        labeled(visual, 'Icon', iconSelect);
      }
      if (needsImage) {
        const prompt = document.createElement('textarea'); prompt.value = scene.data.imagePrompt || '';
        prompt.placeholder = 'Prompt tạo tranh minh họa cho riêng scene này';
        prompt.oninput = () => { scene.data.imagePrompt = prompt.value; };
        labeled(visual, 'Prompt tạo ảnh (có thể sửa và sao chép)', prompt);
        const current = assets.find((asset) => asset.id === scene.assets[0]?.assetId);
        if (current?.type === 'image') {
          const image = document.createElement('img'); image.className = 'scene-image-preview'; image.src = current.url; image.alt = `Ảnh scene ${index + 1}`; visual.append(image);
          const remove = document.createElement('button'); remove.className = 'button ghost'; remove.textContent = 'Gỡ ảnh khỏi scene';
          remove.onclick = () => { pushUndo(); scene.assets = []; renderScenes(); };
          visual.append(remove);
        }
        const uploadRow = document.createElement('div'); uploadRow.className = 'visual-upload';
        const fileInput = document.createElement('input'); fileInput.type = 'file'; fileInput.accept = 'image/png,image/jpeg,image/webp,image/gif';
        const uploadButton = document.createElement('button'); uploadButton.className = 'button secondary'; uploadButton.textContent = 'Tải ảnh vào scene này';
        uploadButton.onclick = () => run(async () => {
          const file = fileInput.files[0]; if (!file) throw new Error('Hãy chọn ảnh cho scene này.');
          const targetProjectId = project.id; const targetPlan = plan; const targetSceneId = scene.id;
          uploadButton.disabled = true; uploadButton.textContent = 'Đang tải ảnh...';
          const [asset] = await uploadFiles([file], false);
          if (!asset || asset.status !== 'ready') throw new Error('Ảnh tải lên không hợp lệ.');
          if (project?.id !== targetProjectId || plan !== targetPlan || !plan.scenes.some((item) => item.id === targetSceneId)) throw new Error('Project hoặc scene đã thay đổi trong lúc tải ảnh; ảnh đã nằm trong tài nguyên chung, hãy chọn lại scene.');
          pushUndo(); scene.assets = [{ assetId: asset.id, role: 'primary', fit: 'cover' }];
          renderScenes(); message(`Đã gắn ${file.name} vào scene ${index + 1}. Bấm Lưu thay đổi để tạo revision mới.`);
        });
        uploadRow.append(fileInput, uploadButton); visual.append(uploadRow);
      }
      sceneContentRow.append(visual);
    }
    card.append(sceneContentRow);

    const metaRow = document.createElement('div');
    metaRow.className = 'field-grid-3';
    const layout = document.createElement('select');
    for (const choice of (def?.layouts || [scene.layoutId])) {
      const opt = document.createElement('option'); opt.value = choice; opt.textContent = choice; layout.append(opt);
    }
    layout.value = scene.layoutId;
    layout.onchange = () => { pushUndo(); scene.layoutId = layout.value; };
    labeled(metaRow, 'Bố cục (layout)', layout);

    const motion = document.createElement('select');
    for (const choice of (def?.supportedMotions || [scene.motion.id])) {
      const opt = document.createElement('option'); opt.value = choice; opt.textContent = choice; motion.append(opt);
    }
    motion.value = scene.motion.id;
    motion.onchange = () => { pushUndo(); scene.motion = { ...scene.motion, id: motion.value }; };
    labeled(metaRow, 'Chuyển động', motion);

    const staticOverride = document.createElement('input');
    staticOverride.type = 'checkbox';
    staticOverride.checked = scene.data.allowStatic === true;
    staticOverride.onchange = () => {
      pushUndo();
      scene.data.allowStatic = staticOverride.checked;
      if (!staticOverride.checked) delete scene.data.staticReason;
      renderScenes();
    };
    labeled(metaRow, 'Giữ tĩnh có chủ ý', staticOverride);
    if (staticOverride.checked) {
      const reason = document.createElement('input');
      reason.type = 'text'; reason.maxLength = 180; reason.value = typeof scene.data.staticReason === 'string' ? scene.data.staticReason : '';
      reason.placeholder = 'Lý do giữ khung hình tĩnh';
      let savedReasonUndo = false;
      reason.oninput = () => { if (!savedReasonUndo) { pushUndo(); savedReasonUndo = true; } scene.data.staticReason = reason.value; schedulePreview(); };
      reason.onblur = () => { savedReasonUndo = false; };
      labeled(metaRow, 'Lý do', reason);
    }

    const transition = document.createElement('select');
    for (const choice of registry.transitions) {
      const opt = document.createElement('option'); opt.value = choice; opt.textContent = index === 0 ? 'cut' : choice === 'flip-3d' ? 'Xoay 3D' : choice; transition.append(opt);
    }
    transition.value = index === 0 ? 'cut' : scene.transitionIn.id;
    transition.disabled = index === 0;
    transition.onchange = () => {
      pushUndo();
      scene.transitionIn = {
        id: transition.value,
        durationMs: transition.value === 'cut' ? 0 : Math.min(900, Math.floor(scene.durationMs * .25), Math.floor(plan.scenes[index - 1].durationMs * .25), scene.transitionIn.durationMs || 600),
      };
      renderScenes();
    };
    labeled(metaRow, 'Chuyển cảnh vào', transition);
    card.append(metaRow);

    if (index > 0 && scene.transitionIn.id !== 'cut') {
      const trDur = document.createElement('input');
      trDur.type = 'number'; trDur.min = '0'; trDur.max = String(Math.floor(Math.min(900, scene.durationMs * .25, plan.scenes[index - 1].durationMs * .25))); trDur.step = '50'; trDur.value = scene.transitionIn.durationMs;
      trDur.oninput = () => {
        const val = Math.round(Number(trDur.value));
        if (Number.isFinite(val) && val >= 0 && val <= Number(trDur.max)) { scene.transitionIn.durationMs = val; updateSummary(); }
      };
      labeled(card, 'Thời lượng chuyển cảnh (ms, tối đa 900)', trDur);
    }

    if (scene.type === 'image-story' || scene.type === 'video-clip') {
      const sub = document.createElement('div');
      sub.className = 'subbox';
      const title = document.createElement('div'); title.className = 'subbox-title'; title.textContent = scene.type === 'image-story' ? 'Hiển thị ảnh' : 'Media chính';
      sub.append(title);
      const grid = document.createElement('div'); grid.className = 'field-grid-2';
      const allowedType = scene.type === 'image-story' ? 'image' : 'video';
      if (scene.type === 'video-clip') {
        const select = document.createElement('select');
        const none = document.createElement('option'); none.value = ''; none.textContent = 'Chọn video'; select.append(none);
        for (const asset of assets.filter((item) => item.status === 'ready' && item.type === allowedType)) {
          const opt = document.createElement('option'); opt.value = asset.id; opt.textContent = asset.originalFilename; select.append(opt);
        }
        select.value = scene.assets[0]?.assetId || '';
        select.onchange = () => {
          pushUndo();
          const prev = scene.assets[0] || { role: 'primary', fit: 'cover', mute: true };
          scene.assets = select.value ? [{ ...prev, assetId: select.value }] : [];
        };
        labeled(grid, 'Chọn video', select);
      }
      const fit = document.createElement('select');
      ['cover', 'contain'].forEach((f) => { const opt = document.createElement('option'); opt.value = f; opt.textContent = f; fit.append(opt); });
      fit.value = scene.assets[0]?.fit || 'cover';
      fit.onchange = () => { if (scene.assets[0]) scene.assets[0].fit = fit.value; };
      labeled(grid, 'Khung hiển thị (fit)', fit);
      sub.append(grid);
      if (scene.type === 'video-clip') {
        const muteLabel = document.createElement('label'); muteLabel.className = 'inline-check';
        const muteBox = document.createElement('input'); muteBox.type = 'checkbox'; muteBox.checked = scene.assets[0]?.mute !== false;
        muteBox.onchange = () => { if (scene.assets[0]) scene.assets[0].mute = muteBox.checked; };
        muteLabel.append(muteBox, document.createTextNode('Tắt tiếng clip gốc'));
        sub.append(muteLabel);
      }
      card.append(sub);
    }

    if (scene.type === 'gallery') {
      const sub = document.createElement('div');
      sub.className = 'subbox';
      const st = document.createElement('div'); st.className = 'subbox-title'; st.textContent = 'Ảnh trong thư viện (chọn 2–4 ảnh)';
      sub.append(st);
      const uploadRow = document.createElement('div'); uploadRow.className = 'visual-upload';
      const fileInput = document.createElement('input'); fileInput.type = 'file'; fileInput.multiple = true; fileInput.accept = 'image/png,image/jpeg,image/webp,image/gif';
      const uploadButton = document.createElement('button'); uploadButton.className = 'button secondary'; uploadButton.textContent = 'Tải ảnh vào gallery này';
      uploadButton.onclick = () => run(async () => {
        const files = [...fileInput.files].slice(0, 4 - scene.assets.length);
        if (!files.length) throw new Error('Chọn từ 1 đến 4 ảnh cho gallery này.');
        const uploaded = await uploadFiles(files, false);
        pushUndo();
        scene.assets.push(...uploaded.map((asset, offset) => ({ assetId: asset.id, role: scene.assets.length + offset === 0 ? 'primary' : 'secondary', fit: 'cover' })));
        renderScenes(); message(`Đã gắn ${uploaded.length} ảnh vào gallery ${index + 1}.`);
      });
      uploadRow.append(fileInput, uploadButton); sub.append(uploadRow);
      const selected = document.createElement('div'); selected.className = 'check-grid';
      scene.assets.forEach((placement, placementIndex) => {
        const asset = assets.find((item) => item.id === placement.assetId);
        const row = document.createElement('div'); row.className = 'check-item';
        const name = document.createElement('span'); name.textContent = asset?.originalFilename || placement.assetId;
        const remove = document.createElement('button'); remove.className = 'button ghost'; remove.textContent = 'Gỡ';
        remove.onclick = () => { pushUndo(); scene.assets.splice(placementIndex, 1); scene.assets.forEach((item, i) => { item.role = i === 0 ? 'primary' : 'secondary'; }); renderScenes(); };
        row.append(name, remove); selected.append(row);
      });
      sub.append(selected);
      card.append(sub);
    }

    if (scene.type === 'comparison') {
      const sub = document.createElement('div'); sub.className = 'subbox';
      const st = document.createElement('div'); st.className = 'subbox-title'; st.textContent = 'Hai mục so sánh';
      sub.append(st);
      if (!Array.isArray(scene.data.items) || scene.data.items.length < 2) {
        scene.data.items = [{ label: 'Trước', text: '' }, { label: 'Sau', text: '' }];
      }
      scene.data.items.slice(0, 2).forEach((item, i) => {
        const row = document.createElement('div'); row.className = 'field-grid-2';
        const lbl = document.createElement('input'); lbl.value = item.label || ''; lbl.placeholder = `Nhãn ${i + 1}`;
        lbl.oninput = () => { item.label = lbl.value; };
        const txt = document.createElement('input'); txt.value = item.text || ''; txt.placeholder = `Nội dung ${i + 1}`;
        txt.oninput = () => { item.text = txt.value; };
        labeled(row, `Mục ${i + 1} · Nhãn`, lbl);
        labeled(row, `Mục ${i + 1} · Nội dung`, txt);
        sub.append(row);
      });
      card.append(sub);
    }

    if (scene.type === 'features') {
      const sub = document.createElement('div'); sub.className = 'subbox';
      const st = document.createElement('div'); st.className = 'subbox-title'; st.textContent = 'Các điểm chính (tối đa 4)';
      sub.append(st);
      if (!Array.isArray(scene.data.items)) scene.data.items = [];
      scene.data.items.forEach((item, i) => {
        const row = document.createElement('div'); row.className = 'field-grid-2';
        const ti = document.createElement('input'); ti.value = item.title || item.label || ''; ti.placeholder = `Điểm ${i + 1}`;
        ti.oninput = () => { item.title = ti.value; };
        const tx = document.createElement('input'); tx.value = item.text || item.description || ''; tx.placeholder = 'Mô tả ngắn';
        tx.oninput = () => { item.text = tx.value; };
        labeled(row, `#${i + 1} Tiêu đề`, ti);
        labeled(row, `#${i + 1} Mô tả`, tx);
        sub.append(row);
      });
      if (scene.data.items.length < 4) {
        const addBtn = document.createElement('button'); addBtn.className = 'button ghost'; addBtn.style.marginTop = '8px';
        addBtn.textContent = '＋ Thêm điểm';
        addBtn.onclick = () => { pushUndo(); scene.data.items.push({ title: '', text: '' }); renderScenes(); };
        sub.append(addBtn);
      }
      card.append(sub);
    }

    $('scenes').append(card);
  });

  renderSoundControls();
  updateActions();
  renderTimeline();
}

$('scenes').addEventListener('input', schedulePreview);
$('scenes').addEventListener('change', schedulePreview);

function renderSoundControls() {
  const controls = document.createElement('details');
  controls.className = 'scene sound-details'; controls.open = soundControlsOpen;
  controls.ontoggle = () => { if (controls.isConnected) soundControlsOpen = controls.open; };
  const heading = document.createElement('summary');
  heading.textContent = `Âm thanh và phụ đề · ${plan.captions.segments.length} đoạn`;
  controls.append(heading);

  for (const kind of ['voice', 'music']) {
    const sub = document.createElement('div'); sub.className = 'subbox';
    const st = document.createElement('div'); st.className = 'subbox-title'; st.textContent = kind === 'voice' ? 'Voice toàn video · chỉnh nâng cao' : 'Nhạc nền';
    sub.append(st);

    const select = document.createElement('select');
    const none = document.createElement('option'); none.value = ''; none.textContent = 'Không dùng'; select.append(none);
    for (const asset of assets.filter((item) => item.status === 'ready' && item.type === 'audio')) {
      const opt = document.createElement('option'); opt.value = asset.id;
      opt.textContent = `${asset.originalFilename}${asset.durationMs ? ` (${formatDuration(asset.durationMs)})` : ''}`;
      select.append(opt);
    }
    select.value = plan.audio[kind]?.assetId || '';
    select.onchange = () => {
      pushUndo();
      plan.audio[kind] = select.value
        ? (kind === 'voice'
          ? { assetId: select.value, startMs: 0, trimInMs: 0, gain: 1 }
          : { assetId: select.value, startMs: 0, trimInMs: 0, gain: 0.3, loop: true, fadeInMs: 500, fadeOutMs: 500, ducking: true })
        : null;
      renderScenes();
    };
    sub.append(select);

    const track = plan.audio[kind];
    if (track) {
      const row = document.createElement('div'); row.className = 'field-grid-3';
      const gain = document.createElement('input'); gain.type = 'number'; gain.min = '0'; gain.max = '1'; gain.step = '0.05'; gain.value = track.gain;
      gain.oninput = () => { const v = Number(gain.value); if (Number.isFinite(v) && v >= 0 && v <= 1) track.gain = v; };
      labeled(row, 'Âm lượng (0–1)', gain);

      const trimIn = document.createElement('input'); trimIn.type = 'number'; trimIn.min = '0'; trimIn.step = '100'; trimIn.value = track.trimInMs || 0;
      trimIn.oninput = () => { const v = Math.round(Number(trimIn.value)); if (Number.isFinite(v) && v >= 0) track.trimInMs = v; };
      labeled(row, 'Trim vào (ms)', trimIn);

      const trimOut = document.createElement('input'); trimOut.type = 'number'; trimOut.min = '0'; trimOut.step = '100'; trimOut.value = track.trimOutMs ?? '';
      trimOut.placeholder = 'Hết file';
      trimOut.oninput = () => {
        if (trimOut.value === '') { delete track.trimOutMs; return; }
        const v = Math.round(Number(trimOut.value)); if (Number.isFinite(v) && v > (track.trimInMs || 0)) track.trimOutMs = v;
      };
      labeled(row, 'Trim ra (ms)', trimOut);
      sub.append(row);

      if (kind === 'music') {
        const mRow = document.createElement('div'); mRow.className = 'field-grid-2';
        const fadeIn = document.createElement('input'); fadeIn.type = 'number'; fadeIn.min = '0'; fadeIn.step = '100'; fadeIn.value = track.fadeInMs ?? 500;
        fadeIn.oninput = () => { const v = Math.round(Number(fadeIn.value)); if (Number.isFinite(v) && v >= 0) track.fadeInMs = v; };
        labeled(mRow, 'Fade in (ms)', fadeIn);
        const fadeOut = document.createElement('input'); fadeOut.type = 'number'; fadeOut.min = '0'; fadeOut.step = '100'; fadeOut.value = track.fadeOutMs ?? 500;
        fadeOut.oninput = () => { const v = Math.round(Number(fadeOut.value)); if (Number.isFinite(v) && v >= 0) track.fadeOutMs = v; };
        labeled(mRow, 'Fade out (ms)', fadeOut);
        sub.append(mRow);

        const flags = document.createElement('div'); flags.style.display = 'flex'; flags.style.gap = '18px';
        for (const [key, label] of [['loop', 'Lặp lại'], ['ducking', 'Tự hạ nhạc khi có phụ đề']]) {
          const l = document.createElement('label'); l.className = 'inline-check';
          const b = document.createElement('input'); b.type = 'checkbox'; b.checked = !!track[key];
          b.onchange = () => { track[key] = b.checked; };
          l.append(b, document.createTextNode(label));
          flags.append(l);
        }
        sub.append(flags);
      }
    }
    controls.append(sub);
  }

  const capBox = document.createElement('div'); capBox.className = 'subbox';
  const cst = document.createElement('div'); cst.className = 'subbox-title';
  cst.textContent = `Phụ đề (${plan.captions.segments.length} đoạn)`;
  capBox.append(cst);
  const cRow = document.createElement('div'); cRow.className = 'field-grid-2';
  const capEnabledWrap = document.createElement('label'); capEnabledWrap.className = 'inline-check';
  const capEnabled = document.createElement('input'); capEnabled.type = 'checkbox'; capEnabled.checked = !!plan.captions.enabled;
  capEnabled.onchange = () => { plan.captions.enabled = capEnabled.checked; updateSummary(); };
  capEnabledWrap.append(capEnabled, document.createTextNode('Hiển thị phụ đề'));
  cRow.append(capEnabledWrap);
  const offset = document.createElement('input'); offset.type = 'number'; offset.step = '50'; offset.value = plan.captions.offsetMs || 0;
  offset.oninput = () => { const v = Math.round(Number(offset.value)); if (Number.isFinite(v)) plan.captions.offsetMs = v; };
  labeled(cRow, 'Độ trễ phụ đề (ms)', offset);
  capBox.append(cRow);

  const subtitle = document.createElement('input'); subtitle.type = 'file'; subtitle.accept = '.srt,.vtt'; subtitle.style.marginTop = '10px';
  const importButton = document.createElement('button'); importButton.className = 'button secondary'; importButton.style.marginTop = '8px'; importButton.textContent = 'Nhập SRT/VTT';
  importButton.onclick = () => run(async () => {
    const file = subtitle.files[0]; if (!file) throw new Error('Chọn file SRT hoặc VTT');
    const format = file.name.toLowerCase().endsWith('.vtt') ? 'vtt' : 'srt';
    const result = await api(`/api/projects/${project.id}/captions/import`, json({ format, text: await file.text() }));
    pushUndo();
    plan.captions.enabled = true;
    plan.captions.segments = result.segments;
    renderScenes();
    message(`Đã nhập ${result.segments.length} đoạn phụ đề. Bấm Lưu thay đổi.`);
  });
  const draftButton = document.createElement('button'); draftButton.className = 'button secondary'; draftButton.style.marginTop = '8px'; draftButton.style.marginLeft = '8px'; draftButton.textContent = 'Tạo SRT nháp từ scene';
  draftButton.onclick = () => run(async () => {
    const result = await api(`/api/projects/${project.id}/captions/draft`, json({ plan }));
    pushUndo(); plan.captions.enabled = true; plan.captions.offsetMs = 0; plan.captions.segments = result.segments;
    renderScenes(); message(`Đã tạo ${result.segments.length} đoạn phụ đề. ${result.warning}`);
  });
  const exportButton = document.createElement('button'); exportButton.className = 'button ghost'; exportButton.style.marginTop = '8px'; exportButton.style.marginLeft = '8px'; exportButton.textContent = 'Tải SRT';
  exportButton.disabled = !plan.captions.segments.length;
  exportButton.onclick = () => run(async () => {
    const result = await api(`/api/projects/${project.id}/captions/export`, json({ plan }));
    const url = URL.createObjectURL(new Blob([result.srt], { type: 'application/x-subrip;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `${project.name.replace(/[^\p{L}\p{N}._-]+/gu, '_') || 'video'}.srt`;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const voiceTextButton = document.createElement('button'); voiceTextButton.className = 'button ghost'; voiceTextButton.style.marginTop = '8px'; voiceTextButton.style.marginLeft = '8px'; voiceTextButton.textContent = 'Tải lời đọc .txt';
  voiceTextButton.onclick = () => {
    const content = plan.scenes.map((scene) => (scene.speakerText || scene.title || '').trim()).filter(Boolean).join('\n\n') + '\n';
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `${project.name.replace(/[^\p{L}\p{N}._-]+/gu, '_') || 'video'}-loi-doc.txt`;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const splitButton = document.createElement('button'); splitButton.className = 'button ghost'; splitButton.style.marginTop = '8px'; splitButton.style.marginLeft = '8px'; splitButton.textContent = 'Chia phụ đề dài';
  splitButton.disabled = !plan.captions.segments.length;
  splitButton.onclick = () => run(async () => {
    const result = await api(`/api/projects/${project.id}/captions/split`, json({ plan }));
    pushUndo(); plan.captions.segments = result.segments; renderScenes();
    message(`Đã chia thành ${result.segments.length} đoạn phụ đề ngắn. Bấm Lưu thay đổi.`);
  });
  capBox.append(subtitle, importButton, draftButton, splitButton, exportButton, voiceTextButton);
  controls.append(capBox);
  $('scenes').append(controls);
}

function scheduleJobPolling(jobs) {
  if (timer) { clearTimeout(timer); timer = null; }
  const hasActive = jobs.some((job) => job.status === 'queued' || job.status === 'running');
  if (!hasActive || document.hidden || !project) return;
  timer = setTimeout(() => run(refreshJobs), 1500);
}

function jobSignature(job) {
  return `${job.status}|${job.progress ?? ''}|${job.stage ?? ''}|${job.outputBytes ?? ''}|${expandedLogs.has(job.id)}`;
}

function renderJobRow(job) {
  const row = document.createElement('div');
  row.className = 'job-row';
  row.dataset.jobId = job.id;
  row.dataset.jobSig = jobSignature(job);

  const top = document.createElement('div'); top.className = 'job-top';
  const info = document.createElement('div'); info.className = 'job-info';
  const rev = document.createElement('strong'); rev.textContent = `Revision ${job.revision}`;
  const badge = document.createElement('span'); badge.className = `job-badge ${job.status}`;
  badge.textContent = job.stage || job.status;
  info.append(rev, badge);
  if (job.status === 'running' || job.status === 'queued') {
    const pct = document.createElement('span'); pct.textContent = `${job.progress ?? 0}%`;
    info.append(pct);
  }
  if (job.status === 'completed') {
    const meta = document.createElement('span');
    meta.style.color = 'var(--muted)';
    meta.textContent = [formatDuration(job.durationMs), formatBytes(job.outputBytes)].filter(Boolean).join(' · ');
    info.append(meta);
  }

  const btns = document.createElement('div'); btns.style.display = 'flex'; btns.style.gap = '8px'; btns.style.flexWrap = 'wrap';
  if (job.status === 'completed') {
    const link = document.createElement('a');
    link.href = `/api/projects/${project.id}/renders/${job.id}/content`;
    link.download = `video-${job.id}.mp4`;
    link.textContent = 'Tải MP4';
    btns.append(link);
    const contactButton = document.createElement('button');
    contactButton.className = 'button secondary';
    contactButton.textContent = 'Tạo contact sheet';
    contactButton.onclick = () => run(async () => {
      contactButton.disabled = true; contactButton.textContent = 'Đang tạo sheet...';
      try {
        const result = await api(`/api/projects/${project.id}/renders/${job.id}/contact-sheet`, { method: 'POST' });
        const preview = document.createElement('div'); preview.className = 'contact-sheet-preview';
        const image = document.createElement('img'); image.src = `${result.url}?v=${Date.now()}`; image.alt = `Contact sheet gồm ${result.samples} frame của revision ${job.revision}`;
        const download = document.createElement('a'); download.href = result.url; download.download = `revision-${job.revision}-contact-sheet.png`; download.textContent = 'Tải contact sheet PNG';
        preview.append(image, download); row.append(preview);
        contactButton.textContent = 'Tạo lại contact sheet'; contactButton.disabled = false;
      } catch (error) { contactButton.disabled = false; contactButton.textContent = 'Tạo contact sheet'; throw error; }
    });
    btns.append(contactButton);
  }
  if (job.status === 'failed') {
    const logBtn = document.createElement('button'); logBtn.className = 'button ghost';
    logBtn.textContent = expandedLogs.has(job.id) ? 'Ẩn log' : 'Xem log';
    logBtn.onclick = () => run(async () => {
      if (expandedLogs.has(job.id)) expandedLogs.delete(job.id);
      else expandedLogs.add(job.id);
      await refreshJobs();
    });
    btns.append(logBtn);
  }
  if (job.status === 'queued' || job.status === 'running') {
    const cancelBtn = document.createElement('button'); cancelBtn.className = 'button danger';
    cancelBtn.textContent = 'Hủy';
    cancelBtn.onclick = () => run(async () => { await api(`/api/projects/${project.id}/renders/${job.id}/cancel`, json({})); await refreshJobs(); });
    btns.append(cancelBtn);
  } else {
    const delBtn = document.createElement('button'); delBtn.className = 'button danger';
    delBtn.textContent = 'Xóa';
    delBtn.onclick = () => run(async () => { await api(`/api/projects/${project.id}/renders/${job.id}`, { method: 'DELETE' }); await refreshJobs(); });
    btns.append(delBtn);
  }
  top.append(info, btns);
  row.append(top);

  if (job.status === 'running' || job.status === 'queued') {
    const bar = document.createElement('div'); bar.className = 'progress-bar';
    const fill = document.createElement('div'); fill.className = 'progress-fill';
    fill.style.width = `${Math.max(2, job.progress ?? 0)}%`;
    bar.append(fill); row.append(bar);
  }
  if (job.status === 'completed') {
    const video = document.createElement('video');
    video.controls = true;
    video.preload = 'metadata';
    video.src = `/api/projects/${project.id}/renders/${job.id}/content`;
    row.append(video);
  }
  if (job.status === 'failed') {
    const err = document.createElement('div'); err.style.color = 'var(--red)'; err.style.fontSize = '13px';
    err.textContent = job.error || 'Render lỗi';
    row.append(err);
    if (expandedLogs.has(job.id)) {
      const pre = document.createElement('pre'); pre.className = 'job-log'; pre.textContent = 'Đang tải log...';
      row.append(pre);
      fetch(`/api/projects/${project.id}/renders/${job.id}/log`).then((r) => r.text()).then((t) => { pre.textContent = t || '(Không có log)'; }).catch(() => { pre.textContent = 'Không tải được log'; });
    }
  }
  return row;
}

async function refreshJobs() {
  if (!project) return;
  const targetProjectId = project.id;
  const jobs = await api(`/api/projects/${targetProjectId}/renders`);
  if (!project || project.id !== targetProjectId) return;
  const container = $('jobs');
  if (!jobs.length) {
    container.replaceChildren();
    const empty = document.createElement('div'); empty.className = 'empty';
    empty.textContent = 'Video đã xuất sẽ hiện ở đây để bạn xem và tải xuống.';
    container.append(empty);
    scheduleJobPolling(jobs);
    return;
  }
  const existingEmpty = container.querySelector('.empty');
  if (existingEmpty) existingEmpty.remove();
  const existingById = new Map([...container.querySelectorAll('[data-job-id]')].map((node) => [node.dataset.jobId, node]));
  const seen = new Set();
  jobs.forEach((job, index) => {
    seen.add(job.id);
    const sig = jobSignature(job);
    const current = existingById.get(job.id);
    const nextNode = (!current || current.dataset.jobSig !== sig) ? renderJobRow(job) : current;
    const atIndex = container.children[index];
    if (atIndex !== nextNode) container.insertBefore(nextNode, atIndex || null);
  });
  for (const [id, node] of existingById) { if (!seen.has(id)) node.remove(); }
  scheduleJobPolling(jobs);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && project) run(refreshJobs);
  else if (timer) { clearTimeout(timer); timer = null; }
});

$('create').onclick = () => run(async () => {
  const created = await api('/api/projects', json({ name: $('newName').value, script: $('newScript').value }));
  $('newName').value = ''; $('newScript').value = '';
  await refreshProjects(); await selectProject(created.id);
  if (!$('generateAi').disabled) $('generateAi').click();
  else message('Project đã tạo. Hãy mở Ollama và chọn model để AI tự dựng kế hoạch.');
});
$('newName').oninput = updateActions;
$('script').oninput = updateActions;
$('theme').onchange = () => { if (plan) { pushUndo(); plan.themeId = $('theme').value; } };
$('undoBtn').onclick = () => {
  if (!undoStack.length) return;
  redoStack.push(structuredClone(plan));
  plan = undoStack.pop();
  $('theme').value = plan.themeId || 'modern';
  renderScenes();
};
$('redoBtn').onclick = () => {
  if (!redoStack.length) return;
  undoStack.push(structuredClone(plan));
  plan = redoStack.pop();
  $('theme').value = plan.themeId || 'modern';
  renderScenes();
};
$('addSceneBtn').onclick = () => {
  if (!plan) return;
  pushUndo();
  const added = makeEmptyScene($('addSceneType').value || 'text-story');
  plan.scenes.push(added); selectedSceneId = added.id;
  previewFrame = timelineData().scenes.at(-1)?.start || 0;
  renderScenes();
};
$('revisionSelect').onchange = updateSummary;
$('loadRevisionBtn').onclick = () => run(async () => {
  const rev = $('revisionSelect').value;
  if (!project || !rev) return;
  pushUndo();
  plan = await api(`/api/projects/${project.id}/revisions/${rev}`);
  $('theme').value = plan.themeId || 'modern';
  renderScenes();
  message(`Đã nạp revision ${rev} vào bàn dựng (bấm Lưu để tạo revision mới từ bản này).`);
});
$('saveMeta').onclick = () => run(async () => {
  if (!project) return;
  project = await api(`/api/projects/${project.id}`, json({ script: $('script').value, styleProfileId: $('profile').value }, 'PATCH'));
  message('Đã lưu kịch bản và phong cách project.');
});

$('files').onchange = () => {
  dropzone.querySelector('.dropzone-note').textContent = $('files').files.length
    ? `Đã chọn ${$('files').files.length} file · Bấm Nhập file đã chọn`
    : 'Hỗ trợ JPG, PNG, MP4, MP3, WAV';
  updateActions();
};

async function uploadFiles(files, refreshScenes = true) {
  if (!project) throw new Error('Chọn project trước');
  if (!files.length) throw new Error('Chọn hoặc kéo file vào vùng nhập');
  const uploaded = [];
  for (const file of files) {
    const ext = file.name.toLowerCase().split('.').pop();
    const type = file.type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext) ? 'image'
      : file.type.startsWith('video/') || ['mp4', 'mov', 'mkv', 'webm'].includes(ext) ? 'video'
      : file.type.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'aac'].includes(ext) ? 'audio' : 'subtitle';
    const response = await fetch(`/api/projects/${project.id}/assets`, {
      method: 'POST',
      headers: { 'x-file-name': encodeURIComponent(file.name), 'x-asset-type': type },
      body: file,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Không đọc được ${file.name}`);
    uploaded.push(result);
  }
  assets = await api(`/api/projects/${project.id}/assets`);
  renderAssets(); if (refreshScenes) renderScenes();
  message(`Đã nhập ${files.length} file`);
  return uploaded;
}
$('upload').onclick = () => run(() => uploadFiles([...$('files').files]));

const dropzone = document.createElement('div');
dropzone.className = 'dropzone';
dropzone.innerHTML = '<div class="dropzone-icon" aria-hidden="true">↥</div><div class="dropzone-title">Kéo thả file vào đây</div><div class="dropzone-note">Ảnh, video, voice hoặc nhạc</div>';
dropzone.setAttribute('role', 'button'); dropzone.tabIndex = 0;
dropzone.onclick = () => $('files').click();
dropzone.onkeydown = (event) => { if (event.key === 'Enter' || event.key === ' ') $('files').click(); };
dropzone.ondragover = (event) => { event.preventDefault(); dropzone.classList.add('dragging'); };
dropzone.ondragleave = () => { dropzone.classList.remove('dragging'); };
dropzone.ondrop = (event) => { event.preventDefault(); dropzone.classList.remove('dragging'); run(() => uploadFiles([...event.dataTransfer.files])); };
$('files').before(dropzone);

$('generate').onclick = () => run(async () => {
  if (!project) throw new Error('Chọn project trước');
  const seedValue = $('seed').value.trim();
  const payload = {
    script: $('script').value,
    profileId: $('profile').value,
    themeId: $('theme').value,
    targetDurationMs: Number($('seconds').value) * 1000,
    durationPolicy: $('matchVoice').checked ? 'match-voice' : 'manual',
    voiceAssetId: plan?.audio?.voice?.assetId || undefined,
    preserveLocked: true,
    ...(seedValue ? { seed: seedValue } : { seed: `${project.id}:${Date.now()}` }),
  };
  const result = await api(`/api/projects/${project.id}/plan`, json(payload));
  pushUndo();
  plan = result.plan;
  savedPlanSnapshot = JSON.stringify(plan);
  project.latestRevision = plan.revision;
  project.script = payload.script;
  project.styleProfileId = payload.profileId;
  selectedSceneId = plan.scenes[0]?.id || '';
  setPlanningCollapsed(true);
  renderScenes();
  await refreshRevisions();
  message(`Đã tạo revision ${plan.revision}. ${result.warnings.join(' ')}`);
});

$('generateAi').onclick = () => run(async () => {
  if (!project) throw new Error('Chọn project trước');
  const seedValue = $('seed').value.trim();
  const targetDurationMs = Number($('seconds').value) * 1000;
  const autoStoryboard = !$('script').value.trim() || aiStoryboard.checked;
  const keepTimeline = !autoStoryboard && !!plan && Math.abs(computeApproxDurationMs() - targetDurationMs) < 1000;
  const payload = {
    script: $('script').value, model: $('aiModel').value, profileId: $('profile').value,
    themeId: $('theme').value, targetDurationMs,
    durationPolicy: $('matchVoice').checked ? 'match-voice' : 'manual',
    voiceAssetId: plan?.audio?.voice?.assetId || undefined, existingPlan: plan || undefined, useExistingTimeline: keepTimeline, autoStoryboard, preserveLocked: !autoStoryboard,
    ...(seedValue ? { seed: seedValue } : {}),
  };
  aiBusy = true; updateActions();
  $('generateAi').textContent = 'AI đang tạo video...';
  message($('script').value.trim() ? 'Ollama đang phân tích kịch bản và tạo scene.' : 'Ollama đang viết kịch bản từ chủ đề, sau đó tạo scene. Việc này có thể mất vài phút.');
  try {
    const result = await api(`/api/projects/${project.id}/ai-plan`, json(payload));
    pushUndo(); plan = result.plan; savedPlanSnapshot = JSON.stringify(plan);
    $('seconds').value = String(Math.round(computeApproxDurationMs() / 1000));
    project.latestRevision = plan.revision; project.script = result.script; project.styleProfileId = plan.styleProfileId;
    $('script').value = result.script;
    $('theme').value = plan.themeId;
    $('profile').value = plan.styleProfileId;
    selectedSceneId = plan.scenes[0]?.id || '';
    setPlanningCollapsed(true);
    if (result.generatedScript) manualSettings.open = true;
    renderScenes(); await refreshRevisions();
    message(`Đã tạo revision ${plan.revision} bằng ${result.model}. Hãy kiểm tra nội dung và dữ kiện trước khi xuất. ${result.warnings.join(' ')}`);
  } finally {
    aiBusy = false; $('generateAi').textContent = 'AI tạo kế hoạch từ chủ đề →'; updateActions();
  }
});

$('save').onclick = () => run(async () => {
  if (!project || !plan) throw new Error('Tạo kế hoạch trước');
  const next = structuredClone(plan);
  next.themeId = $('theme').value || next.themeId;
  next.revision = project.latestRevision + 1;
  next.id = `${project.id}-revision-${next.revision}`;
  next.planner = { kind: 'manual', version: 'editor-2' };
  const saved = await api(`/api/projects/${project.id}/revisions`, json({ plan: next }));
  plan = saved;
  savedPlanSnapshot = JSON.stringify(plan);
  project.latestRevision = saved.revision;
  await refreshRevisions();
  message(`Đã lưu revision ${saved.revision}`);
});

async function runQualityCheck() {
  if (!project || !plan) throw new Error('Tạo kế hoạch trước khi kiểm tra');
  const issues = await api(`/api/projects/${project.id}/quality`, json({ plan }));
  const box = $('qualityIssues'); box.replaceChildren();
  if (!issues.length) { box.textContent = 'Không phát hiện vấn đề trong kiểm tra tự động. Hãy xem lại khung hình và nghe bản xuất.'; return issues; }
  const list = document.createElement('ul');
  for (const issue of issues) {
    const row = document.createElement('li');
    row.textContent = `${issue.level === 'error' ? 'Lỗi' : 'Cảnh báo'}: ${issue.message}`;
    row.style.color = issue.level === 'error' ? 'var(--red)' : 'var(--amber)';
    list.append(row);
  }
  box.append(list);
  return issues;
}

$('quality').onclick = () => run(runQualityCheck);

$('render').onclick = () => run(async () => {
  if (!project || !plan) throw new Error('Tạo kế hoạch trước');
  const issues = await runQualityCheck();
  if (issues.some((issue) => issue.level === 'error')) throw new Error('Hãy sửa các lỗi chất lượng trước khi xuất.');
  if (JSON.stringify(plan) !== savedPlanSnapshot) {
    const next = structuredClone(plan);
    next.themeId = $('theme').value || next.themeId;
    next.revision = project.latestRevision + 1;
    next.id = `${project.id}-revision-${next.revision}`;
    next.planner = { kind: 'manual', version: 'editor-2' };
    plan = await api(`/api/projects/${project.id}/revisions`, json({ plan: next }));
    project.latestRevision = plan.revision;
    savedPlanSnapshot = JSON.stringify(plan);
    await refreshRevisions();
  }
  await api(`/api/projects/${project.id}/renders`, json({ revision: project.latestRevision }));
  await refreshJobs();
  message('Đã đưa video vào hàng đợi xuất MP4');
});

updateActions();
run(async () => { await Promise.all([loadRegistry(), loadAiModels()]); await refreshProjects(); });
