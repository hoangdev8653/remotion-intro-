const fs = require('fs');
const https = require('https');
const path = require('path');

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        return download(response.headers.location, dest).then(resolve).catch(reject);
      }
      if (response.statusCode !== 200) {
        file.close();
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
        return reject(new Error(`HTTP status ${response.statusCode}`));
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close(resolve);
      });
    }).on('error', (err) => {
      if (fs.existsSync(dest)) fs.unlinkSync(dest);
      reject(err);
    });
  });
}

async function main() {
  const publicDir = path.join(__dirname, '../public');
  const destPath = path.join(publicDir, 'bg_music.mp3');

  console.log('🔄 Đang tải file MP3 nhạc nền...');
  const bgMusicUrl = 'https://cdn.freesound.org/previews/411/411089_5121236-lq.mp3';

  try {
    await download(bgMusicUrl, destPath);
    console.log('🎉 Đã tải thành công public/bg_music.mp3!');
  } catch (err) {
    console.error('❌ Lỗi:', err.message);
    // Fallback: Copy whoosh.mp3 if download fails
    const fallbackPath = path.join(publicDir, 'sfx/whoosh.mp3');
    if (fs.existsSync(fallbackPath)) {
      fs.copyFileSync(fallbackPath, destPath);
      console.log('📦 Đã sử dụng fallback audio cho public/bg_music.mp3!');
    }
  }
}

main();
