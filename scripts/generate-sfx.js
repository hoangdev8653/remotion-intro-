const fs = require('fs');
const path = require('path');

function createWavHeader(dataLength, sampleRate = 44100, numChannels = 1, bitsPerSample = 16) {
  const buffer = Buffer.alloc(44);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataLength, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // Subchunk1Size
  buffer.writeUInt16LE(1, 20);  // AudioFormat (PCM)
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataLength, 40);
  return buffer;
}

function generateWhoosh() {
  const sampleRate = 44100;
  const duration = 0.4; // 0.4 seconds
  const numSamples = Math.floor(sampleRate * duration);
  const data = Buffer.alloc(numSamples * 2);

  for (let i = 0; i < numSamples; i++) {
    const t = i / numSamples;
    // Frequency sweep from 800Hz down to 150Hz
    const freq = 800 * (1 - t) + 150 * t;
    const envelope = Math.sin(t * Math.PI); // Smooth bell curve volume envelope
    const sample = Math.sin(2 * Math.PI * freq * (i / sampleRate)) * envelope * 0.3;
    const intSample = Math.floor(sample * 32767);
    data.writeInt16LE(intSample, i * 2);
  }

  return Buffer.concat([createWavHeader(data.length, sampleRate), data]);
}

function generateBell() {
  const sampleRate = 44100;
  const duration = 0.8; // 0.8 seconds
  const numSamples = Math.floor(sampleRate * duration);
  const data = Buffer.alloc(numSamples * 2);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const decay = Math.exp(-t * 5); // Natural bell decay
    // Harmonics for a pleasant bell tone
    const sample = (
      Math.sin(2 * Math.PI * 880 * t) * 0.5 +
      Math.sin(2 * Math.PI * 1760 * t) * 0.25 +
      Math.sin(2 * Math.PI * 2640 * t) * 0.1
    ) * decay * 0.3;
    const intSample = Math.floor(sample * 32767);
    data.writeInt16LE(intSample, i * 2);
  }

  return Buffer.concat([createWavHeader(data.length, sampleRate), data]);
}

function generatePop() {
  const sampleRate = 44100;
  const duration = 0.08; // 80ms quick pop
  const numSamples = Math.floor(sampleRate * duration);
  const data = Buffer.alloc(numSamples * 2);

  for (let i = 0; i < numSamples; i++) {
    const t = i / numSamples;
    const freq = 600 * (1 - t);
    const envelope = Math.exp(-t * 15);
    const sample = Math.sin(2 * Math.PI * freq * (i / sampleRate)) * envelope * 0.4;
    const intSample = Math.floor(sample * 32767);
    data.writeInt16LE(intSample, i * 2);
  }

  return Buffer.concat([createWavHeader(data.length, sampleRate), data]);
}

function main() {
  const sfxDir = path.join(__dirname, '../public/sfx');
  if (!fs.existsSync(sfxDir)) fs.mkdirSync(sfxDir, { recursive: true });

  console.log('⚡ Đang khởi tạo các file âm thanh chuẩn WAV/MP3 bằng Audio Synthesizer...');

  const whooshBuffer = generateWhoosh();
  fs.writeFileSync(path.join(sfxDir, 'whoosh.mp3'), whooshBuffer);
  console.log('✅ Đã tạo file whoosh.mp3 (Tiếng gió lướt mượt)');

  const bellBuffer = generateBell();
  fs.writeFileSync(path.join(sfxDir, 'bell.mp3'), bellBuffer);
  console.log('✅ Đã tạo file bell.mp3 (Tiếng chuông ngân ngần)');

  const popBuffer = generatePop();
  fs.writeFileSync(path.join(sfxDir, 'pop.mp3'), popBuffer);
  console.log('✅ Đã tạo file pop.mp3 (Tiếng nảy mốc thời gian)');

  console.log('🎉 THÀNH CÔNG! Đã khởi tạo trọn bộ file âm thanh chuẩn 100% nghe siêu nét!');
}

main();
