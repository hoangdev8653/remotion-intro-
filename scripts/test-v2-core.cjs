const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
process.env.NODE_PATH = path.join(root, 'node_modules');
require('node:module').Module._initPaths();
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'video-studio-v2-core-'));
const files = ['src/v2/core/plan.ts', 'src/v2/core/timeline.ts', 'src/v2/core/migrateLegacy.ts', 'src/v2/core/subtitles.ts', 'src/v2/core/captionDraft.ts', 'src/v2/core/quality.ts', 'src/v2/core/capabilities.ts', 'src/v2/core/visualBeats.ts', 'src/v2/core/aiDirector.ts', 'src/v2/registry/scenes.ts', 'src/v2/core/planner.ts'];
for (const relative of files) {
  const source = fs.readFileSync(path.join(root, relative), 'utf8');
  const result = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } });
  const destination = path.join(out, relative.replace(/\.ts$/, '.js'));
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const javascript = result.outputText.replace(/((?:from\s*|require\()\s*["'][^"']+)\.ts(["'])/g, '$1.js$2');
  fs.writeFileSync(destination, javascript);
}
const { validateVideoPlan, migratePlanToV3 } = require(path.join(out, 'src/v2/core/plan.js'));
const { compileTimeline, TimelineCompileError } = require(path.join(out, 'src/v2/core/timeline.js'));
const { migrateLegacyScenes } = require(path.join(out, 'src/v2/core/migrateLegacy.js'));
const { parseSubtitles } = require(path.join(out, 'src/v2/core/subtitles.js'));
const { splitLongCaptionSegments } = require(path.join(out, 'src/v2/core/subtitles.js'));
const { sceneRegistry, validatePlanRegistryCompatibility } = require(path.join(out, 'src/v2/registry/scenes.js'));
const { createRulePlan } = require(path.join(out, 'src/v2/core/planner.js'));
const { checkPlanQuality } = require(path.join(out, 'src/v2/core/quality.js'));
const { planVisualBeats } = require(path.join(out, 'src/v2/core/visualBeats.js'));
const { applyAiProposal } = require(path.join(out, 'src/v2/core/aiDirector.js'));
const { draftCaptionsFromPlan, captionsToSrt } = require(path.join(out, 'src/v2/core/captionDraft.js'));
const fixture = JSON.parse(fs.readFileSync(path.join(root, 'src/v2/fixtures/minimal-plan.json'), 'utf8'));
const valid = validateVideoPlan(fixture);
assert.equal(valid.success, true, 'fixture validates');
if (!valid.success) throw new Error(JSON.stringify(valid.errors));
assert.equal(validatePlanRegistryCompatibility(valid.data).filter((issue) => issue.severity === 'error').length, 0, 'fixture matches registry');
assert.ok(sceneRegistry.every((definition) => definition.layouts.length >= 2), 'each registered scene has multiple real layout choices');
const layeredV3 = migratePlanToV3({ ...structuredClone(valid.data), scenes: [{ ...structuredClone(valid.data.scenes[0]), layers: [{ id: 'beat-title', type: 'text', text: 'A meaningful reveal', color: '#FFFFFF', fontSize: 72, fontWeight: 700, align: 'center', x: 0.1, y: 0.6, width: 0.8, height: 0.12, startMs: 1000, endMs: 2500, zIndex: 2, motion: { id: 'fade', durationMs: 300 } }] }] });
assert.equal(layeredV3.schemaVersion, 3);
assert.equal(validateVideoPlan(layeredV3).success, true, 'schemaVersion 3 accepts bounded, timed visual layers');
const legacyLayer = { ...structuredClone(layeredV3), schemaVersion: 2 };
assert.equal(validateVideoPlan(legacyLayer).success, false, 'schemaVersion 2 rejects V3 visual layers');
const beatPlan = { ...structuredClone(valid.data), captions: { enabled: true, styleId: 'default', offsetMs: 0, segments: [{ id: 'cross-scene-cue', startMs: 2800, endMs: 3200, text: 'One cue crosses a scene boundary', precision: 'segment', source: 'srt' }] } };
const mappedBeats = planVisualBeats(beatPlan);
assert.equal(mappedBeats[0].beats[0].endMs, 3000, 'cue beat is clipped at the end of the first scene');
assert.equal(mappedBeats[1].beats[0].startMs, 200, 'cue beat is clipped into local time in the overlapping next scene');
const compiled = compileTimeline(valid.data);
const splitExample = splitLongCaptionSegments([{ id: 'long', startMs: 0, endMs: 5000, text: 'Một đoạn phụ đề rất dài cần được chia để dễ đọc trên màn hình điện thoại nhỏ.' }], 30);
assert.ok(splitExample.length > 1);
assert.equal(splitExample.map((item) => item.text).join(' '), 'Một đoạn phụ đề rất dài cần được chia để dễ đọc trên màn hình điện thoại nhỏ.');
assert.equal(splitExample.at(-1).endMs, 5000);
const draftCaptions = draftCaptionsFromPlan(valid.data);
assert.ok(draftCaptions.length >= 2, 'caption draft covers scene text');
assert.ok(captionsToSrt(draftCaptions).includes('-->'), 'caption draft exports as SRT');
const aiPlan = applyAiProposal(valid.data, { direction: { themeId: 'classic', styleProfileId: 'documentary', summary: 'A historical documentary', visualRationale: 'Period imagery and restrained graphics', musicSuggestion: 'Low strings and quiet percussion' }, scenes: [
  { type: 'hook', title: 'AI hook', text: 'A sourced opening', layoutId: 'hook.typography', assetIds: [], items: [] },
  { type: 'text-story', title: 'AI scene', text: 'A sourced explanation', layoutId: 'text.center', iconId: 'book', graphicTemplate: 'diagram', motionId: 'rise', assetIds: [], items: [] },
] }, [], 'fixture-model');
assert.equal(aiPlan.planner.kind, 'ollama');
assert.equal(aiPlan.themeId, 'classic', 'AI chooses the video theme');
assert.equal(aiPlan.styleProfileId, 'documentary', 'AI chooses the video style');
assert.match(aiPlan.creativeDirection.musicSuggestion, /strings/, 'AI can suggest optional music');
assert.equal(aiPlan.scenes[1].data.iconId, 'book', 'AI chooses the scene icon');
assert.ok(sceneRegistry.find((definition) => definition.id === aiPlan.scenes[1].type).supportedMotions.includes(aiPlan.scenes[1].motion.id), 'AI motion diversity keeps the selected motion supported by the scene');
assert.equal(aiPlan.scenes[1].speakerText, 'A sourced explanation');
assert.equal(validateVideoPlan(aiPlan).success, true, 'AI proposal produces a schema-valid plan');
const flipPlan = structuredClone(aiPlan);
flipPlan.scenes[1].transitionIn = { id: 'flip-3d', durationMs: 450 };
assert.equal(validateVideoPlan(flipPlan).success, true, '3D transition is supported by the plan schema');
assert.ok(compileTimeline(flipPlan).durationInFrames > 0, '3D transition compiles into the timeline');
flipPlan.scenes[1].transitionIn.durationMs = 650;
assert.ok(compileTimeline(flipPlan).durationInFrames > 0, 'longer transition compiles into the timeline');
const aiFeatures = applyAiProposal(valid.data, { scenes: [
  { type: 'hook', title: 'AI hook', text: '', layoutId: 'hook.typography', assetIds: [], items: [] },
  { type: 'features', title: 'Two points', text: '', layoutId: 'features.cards', assetIds: [], items: [{ title: 'A', text: 'First' }, { title: 'B', text: 'Second' }] },
] }, [], 'fixture-model');
assert.equal(aiFeatures.scenes[1].type, 'features', 'AI can select a text-only graphic scene');
assert.equal(validateVideoPlan(aiFeatures).success, true);
const longComparison = structuredClone(aiFeatures);
longComparison.scenes[1].type = 'comparison';
longComparison.scenes[1].layoutId = 'comparison.columns';
longComparison.scenes[1].durationMs = 12000;
assert.ok(checkPlanQuality(longComparison, []).some((issue) => issue.code === 'static-scene'), 'long two-card scene is flagged');
const pendingImage = applyAiProposal(valid.data, { scenes: [
  { type: 'hook', title: 'Opening', text: 'Opening', narration: 'The river at dawn.', visualMode: 'graphics', imagePrompt: '', layoutId: 'hook.typography', assetIds: [], items: [] },
  { type: 'image-story', title: 'River scene', text: 'River', narration: 'The boats move along the river.', visualMode: 'image', imagePrompt: 'Historical reconstruction of boats on a river, vertical 9:16.', layoutId: 'image.full', assetIds: [], items: [] },
] }, [], 'fixture-model', false);
assert.equal(pendingImage.scenes[1].type, 'image-story', 'AI can plan an image scene before media exists');
assert.equal(pendingImage.scenes[1].assets.length, 0, 'AI does not assign an unrelated project image');
assert.match(pendingImage.scenes[1].data.imagePrompt, /boats/);
assert.equal(pendingImage.scenes[1].speakerText, 'The boats move along the river.');
assert.equal(validateVideoPlan(pendingImage).success, true, 'pending image scene can be saved');
assert.ok(draftCaptionsFromPlan(pendingImage).some((segment) => segment.text.includes('boats')), 'SRT draft uses narration');
const storyboard = applyAiProposal(valid.data, { scenes: [
  { type: 'hook', title: 'Opening', text: 'Opening', narration: 'What happened?', visualMode: 'graphics', layoutId: 'hook.typography', durationMs: 5000, assetIds: [], items: [] },
  { type: 'text-story', title: 'Ships retreat', text: 'Retreat', narration: 'Ships feign a retreat into the river.', visualMode: 'image', imagePrompt: 'Historical reconstruction of ships on a river, vertical 9:16.', layoutId: 'text.center', durationMs: 9000, assetIds: [], items: [] },
  { type: 'features', title: 'Plan', text: 'Plan', narration: 'The plan uses the river.', visualMode: 'graphics', graphicTemplate: 'diagram', layoutId: 'features.cards', durationMs: 7000, assetIds: [], items: [{ title: 'River', text: 'Location' }, { title: 'Fleet', text: 'Movement' }] },
  { type: 'outro', title: 'Conclusion', text: 'Conclusion', narration: 'The story ends.', visualMode: 'graphics', layoutId: 'outro.minimal', durationMs: 4000, assetIds: [], items: [] },
] }, [], 'fixture-model', false, true);
assert.equal(storyboard.scenes.length, 4, 'AI storyboard can change scene count');
assert.equal(storyboard.scenes[1].type, 'image-story', 'narrative action requests an illustration');
assert.equal(storyboard.scenes[1].assets.length, 0, 'illustration remains assigned to this scene only');
assert.equal(storyboard.scenes[1].durationMs, 9000, 'AI chooses scene duration');
assert.match(storyboard.scenes.at(-1).speakerText, /bình luận/u, 'outro voice includes a comment invitation');
assert.match(storyboard.scenes.at(-1).data.cta, /Hôm Nay Có Gì/u, 'outro displays the channel follow CTA');
assert.equal(storyboard.targetDurationMs, Math.round(compileTimeline(storyboard).durationInFrames * 1000 / storyboard.canvas.fps));
assert.equal(validateVideoPlan(storyboard).success, true, 'variable-length storyboard validates');
const sourceStory = 'The ships enter the river.\n\nThe defenders prepare a trap.\n\nThe fleet moves forward.\n\nThe battle ends.';
const sourced = applyAiProposal(valid.data, { scenes: [
  { type: 'hook', title: 'Opening', text: 'Opening', narration: 'Made up', sourcePartIndexes: [1], visualMode: 'graphics', layoutId: 'hook.typography', durationMs: 5000, assetIds: [], items: [] },
  { type: 'image-story', title: 'Trap', text: 'Trap', narration: 'Made up', sourcePartIndexes: [2], visualMode: 'image', layoutId: 'image.full', durationMs: 5000, assetIds: [], items: [] },
  { type: 'image-story', title: 'Fleet', text: 'Fleet', narration: 'Made up', sourcePartIndexes: [3], visualMode: 'image', layoutId: 'image.full', durationMs: 5000, assetIds: [], items: [] },
  { type: 'outro', title: 'End', text: 'End', narration: 'Made up', sourcePartIndexes: [4], visualMode: 'graphics', layoutId: 'outro.minimal', durationMs: 5000, assetIds: [], items: [] },
] }, [], 'fixture-model', false, true, sourceStory);
assert.equal(sourced.scenes[1].speakerText, 'The defenders prepare a trap.', 'voice text uses the exact selected source part');
const repeatedPart = applyAiProposal(valid.data, { scenes: [
  ...[1, 2, 3, 3, 4, 5].map((part, index) => ({ type: index === 0 ? 'hook' : 'text-story', title: `Part ${part}`, text: `Part ${part}`, sourcePartIndexes: [part], visualMode: 'graphics', layoutId: index === 0 ? 'hook.typography' : 'text.center', durationMs: 4000, assetIds: [], items: [] })),
] }, [], 'fixture-model', false, true, `${sourceStory}\n\nThe lesson remains.`);
assert.equal(repeatedPart.scenes.length, 5, 'duplicate source part does not create an empty scene');
assert.throws(() => applyAiProposal(valid.data, { scenes: [] }, [], 'fixture-model'), /Too small|expected/);
assert.equal(checkPlanQuality(valid.data, []).some((issue) => issue.level === 'error'), false, 'media-free fixture passes quality asset checks');
const quietScene = { ...structuredClone(valid.data), scenes: [{ ...structuredClone(valid.data.scenes[0]), type: 'text-story', layoutId: 'text.center', durationMs: 6000, assets: [], motion: { id: 'none' }, data: { lines: ['A quiet scene'] } }], captions: { enabled: false, styleId: 'default', offsetMs: 0, segments: [] } };
assert.ok(checkPlanQuality(quietScene, []).some((issue) => issue.code === 'static-scene'), 'long scene with no authored visual changes is warned');
const repeatedVisuals = { ...structuredClone(quietScene), scenes: Array.from({ length: 4 }, (_, index) => ({ ...quietScene.scenes[0], id: `repeat-${index}`, type: 'text-story', layoutId: 'text.center', durationMs: 4000, motion: { id: 'rise' }, data: { lines: ['Repeated visual'] } })) };
const repeatedIssues = checkPlanQuality(repeatedVisuals, []);
assert.ok(repeatedIssues.some((issue) => issue.code === 'repeated-layout'), 'repeated layout run is reported');
assert.ok(repeatedIssues.some((issue) => issue.code === 'repeated-motion'), 'repeated motion run is reported');
assert.ok(repeatedIssues.some((issue) => issue.code === 'repeated-scene-type'), 'long repeated scene-type run is reported');
const cuedScene = { ...structuredClone(quietScene), captions: { enabled: true, styleId: 'default', offsetMs: 0, segments: [
  { id: 'cue-1', startMs: 0, endMs: 2000, text: 'First cue', precision: 'segment', source: 'srt' },
  { id: 'cue-2', startMs: 2000, endMs: 4000, text: 'Second cue', precision: 'segment', source: 'srt' },
  { id: 'cue-3', startMs: 4000, endMs: 6000, text: 'Third cue', precision: 'segment', source: 'srt' },
] } };
assert.equal(checkPlanQuality(cuedScene, []).some((issue) => issue.code === 'static-scene'), false, 'caption cue changes count as authored visual activity');
const intentionalStatic = { ...structuredClone(quietScene), scenes: [{ ...quietScene.scenes[0], data: { lines: ['A quiet scene'], allowStatic: true, staticReason: 'Hold on the memorial image' } }] };
assert.equal(checkPlanQuality(intentionalStatic, []).some((issue) => issue.code === 'static-scene'), false, 'documented intentional stillness is exempt');
const brokenQuality = checkPlanQuality({ ...valid.data, scenes: valid.data.scenes.map((scene, index) => index === 0 ? { ...scene, assets: [{ assetId: 'missing', role: 'primary', fit: 'cover' }] } : scene) }, []);
assert.ok(brokenQuality.some((issue) => issue.code === 'missing-media'), 'quality check reports missing media');
assert.equal(compiled.durationInFrames, 168, 'fixture duration respects 400ms overlap');
assert.deepEqual(compiled.scenes.map(({ startFrame, endFrame }) => [startFrame, endFrame]), [[0, 90], [78, 168]]);
assert.equal(compileTimeline({ canvas: fixture.canvas, scenes: [
  { ...fixture.scenes[0], durationMs: 3000 },
  { ...fixture.scenes[1], durationMs: 4000, transitionIn: { id: 'crossfade', durationMs: 300 } },
  { ...fixture.scenes[0], id: 'fixture-third', durationMs: 3000, transitionIn: { id: 'crossfade', durationMs: 300 } },
] }).durationInFrames, 282, 'global boundaries produce exact expected frame count');
assert.equal(compileTimeline({ canvas: fixture.canvas, scenes: [fixture.scenes[0]] }).durationInFrames, 90, 'single scene works');
const malformed = validateVideoPlan({ ...fixture, scenes: [{ ...fixture.scenes[0], durationMs: -1 }] });
assert.equal(malformed.success, false, 'negative duration is rejected');
const unknown = validateVideoPlan({ ...fixture, extra: 'stripped' });
assert.equal(unknown.success && unknown.warnings.length, 1, 'unknown root field is reported and stripped');
const badLayout = { ...fixture, scenes: [{ ...fixture.scenes[0], layoutId: 'hook.not-registered' }] };
assert.ok(validatePlanRegistryCompatibility(badLayout).some((issue) => issue.severity === 'error'), 'unknown layout is rejected');
assert.throws(() => compileTimeline({ canvas: fixture.canvas, scenes: [fixture.scenes[0], { ...fixture.scenes[1], transitionIn: { id: 'crossfade', durationMs: 800 } }] }), TimelineCompileError, 'oversized transition is rejected');
const legacy = { style: 'modern', scenes: [{ type: 'features', durationInFrames: 120, data: { features: [{ title: 'A' }, { title: 'B' }, { title: 'C' }, { title: 'D' }] } }] };
const before = JSON.stringify(legacy);
const report = migrateLegacyScenes(legacy, '0123456789abcdef');
assert.equal(report.plan.scenes[0].durationMs, 4000);
assert.equal(report.plan.scenes[0].data.features.length, 4, 'all legacy items preserved');
assert.equal(JSON.stringify(legacy), before, 'migration does not mutate legacy input');
const captioned = migrateLegacyScenes({ scenes: [{ type: 'hook', durationInFrames: 30, data: {} }], subtitles: [{ start: 0.1, end: 0.5, words: [{ text: 'xin', start: 0.1, end: 0.3 }, { text: 'chào', start: 0.3, end: 0.5 }] }] }, 'fedcba9876543210');
assert.equal(captioned.plan.captions.segments[0].precision, 'estimated-word');
assert.equal(captioned.plan.captions.segments[1].endMs, 500);
const srt = parseSubtitles('\uFEFF1\r\n00:00:01,100 --> 00:00:02,400\r\nDòng một\r\nDòng hai\r\n\r\n2\r\n00:00:02,400 --> 00:00:02,300\r\nSai mốc', 'srt');
assert.equal(srt.segments.length, 1, 'valid multiline SRT cue is imported');
assert.equal(srt.segments[0].startMs, 1100);
assert.equal(srt.segments[0].text, 'Dòng một\nDòng hai');
assert.equal(srt.warnings.length, 1, 'invalid SRT cue is reported');
const vtt = parseSubtitles('WEBVTT\n\n00:01.000 --> 00:02.500\nHello', 'vtt');
assert.equal(vtt.segments[0].endMs, 2500, 'WebVTT minute timestamps are parsed');
const ruleInput = { projectId: 'rule-project', projectName: 'Kiến thức', script: 'Vì sao bầu trời có màu xanh? Ánh sáng xanh tán xạ mạnh hơn. Hiện tượng này gọi là tán xạ Rayleigh.', assets: [
  { id: 'photo-a', type: 'image', status: 'ready', url: 'http://localhost/a', mimeType: 'image/png' },
  { id: 'photo-b', type: 'image', status: 'ready', url: 'http://localhost/b', mimeType: 'image/png' },
], targetDurationMs: 30000, seed: 'repeatable-seed' };
const ruleA = createRulePlan(ruleInput);
const ruleB = createRulePlan(ruleInput);
assert.equal(ruleA.fingerprint, ruleB.fingerprint, 'rule planning is deterministic for the same seed and inputs');
assert.ok(ruleA.plan.scenes.length >= 3 && ruleA.plan.scenes.length <= 15, 'rule plan uses a bounded scene count');
assert.equal(validateVideoPlan(ruleA.plan).success, true, 'rule planner returns a schema-valid plan');
assert.equal(validatePlanRegistryCompatibility(ruleA.plan).filter((issue) => issue.severity === 'error').length, 0, 'rule planner uses supported layouts and asset counts');
assert.equal(compileTimeline(ruleA.plan).durationInFrames, 900, 'rule planner targets an exact 30 second output including transitions');
assert.ok(ruleA.plan.scenes.some((scene) => scene.type === 'gallery'), 'provided images are assigned to a gallery scene');
assert.equal(ruleA.plan.scenes.some((scene, index) => index > 0 && scene.layoutId === ruleA.plan.scenes[index - 1].layoutId), false, 'rule planner avoids adjacent repeated layouts');
assert.equal(ruleA.plan.scenes.some((scene, index) => index > 0 && scene.motion.id === ruleA.plan.scenes[index - 1].motion.id && sceneRegistry.find((definition) => definition.id === scene.type).supportedMotions.some((motion) => motion !== 'none' && motion !== scene.motion.id)), false, 'rule planner varies motion whenever the scene supports an alternative');
const varied = createRulePlan({ ...ruleInput, seed: 'another-seed', recentFingerprints: [ruleA.fingerprint] });
assert.notEqual(varied.fingerprint, ruleA.fingerprint, 'seed and recent history affect layout diversity');
assert.throws(() => createRulePlan({ ...ruleInput, script: '' }), /Enter a script/);

// Match-voice duration policy & locked scene preservation
const voiceRule = createRulePlan({
  ...ruleInput,
  assets: [...ruleInput.assets, { id: 'voice-1', type: 'audio', status: 'ready', url: 'http://localhost/v', mimeType: 'audio/wav', durationMs: 24000 }],
  durationPolicy: 'match-voice',
  voiceAssetId: 'voice-1',
});
assert.equal(voiceRule.plan.durationPolicy, 'match-voice', 'planner enables match-voice when probed voice asset exists');
assert.equal(voiceRule.plan.audio.voice?.assetId, 'voice-1', 'voice asset is attached to plan');
assert.equal(compileTimeline(voiceRule.plan).durationInFrames, 720, 'match-voice targets exact 24s frame count');

const lockedFirst = { ...ruleA.plan.scenes[0], title: 'LOCKED TITLE', lock: { all: true } };
const regen = createRulePlan({
  ...ruleInput,
  seed: 'regen-seed',
  existingScenes: [lockedFirst, ...ruleA.plan.scenes.slice(1)],
  preserveLocked: true,
});
assert.equal(regen.plan.scenes[0].title, 'LOCKED TITLE', 'locked scene is preserved during regeneration');
assert.equal(regen.plan.scenes[0].lock.all, true, 'locked flag stays set');
assert.equal(validateVideoPlan(regen.plan).success, true, 'regenerated plan with locked scene validates');
assert.ok(regen.warnings.some((w) => /Preserved 1 locked/.test(w)), 'planner reports preserved locked scene');

console.log('PASS plan schema, registry, exact timeline, read-only V1 migration, subtitles, deterministic rule planner, diversity, match-voice and scene locks');
