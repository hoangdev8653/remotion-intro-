const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'input.srt'), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
const lines = source.split(/\n\s*\n/).map((block) => block.split('\n').slice(2).join(' ').trim()).filter(Boolean);
const destination = path.join(root, 'out', 'bach-dang-1288-voice.txt');
fs.mkdirSync(path.dirname(destination), { recursive: true });
fs.writeFileSync(destination, lines.join('\n\n') + '\n', 'utf8');
console.log(`${lines.length} passages exported to ${destination}`);
