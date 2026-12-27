const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const port = process.env.VIDEO_STUDIO_PORT || '4317';
const api = spawn(process.execPath, ['--experimental-strip-types', 'src/v2/server.mts'], { cwd: root, stdio: 'inherit', windowsHide: true });
console.log(`Video Studio V2: http://127.0.0.1:${port}/studio`);
api.on('error', (error) => { console.error(error); process.exitCode = 1; });
api.on('exit', (code) => { process.exitCode = code || 0; });
process.on('SIGINT', () => api.kill('SIGTERM'));
process.on('SIGTERM', () => api.kill('SIGTERM'));
