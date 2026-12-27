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
        fs.unlinkSync(dest);
        return reject(new Error(`HTTP status ${response.statusCode}`));
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close(resolve);
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => reject(err));
    });
  });
}

async function main() {
  const videoDir = path.join(__dirname, '../public/videos');
  if (!fs.existsSync(videoDir)) fs.mkdirSync(videoDir, { recursive: true });

  console.log('🔄 Đang tải video clip mẫu MP4 chuyển động từ W3Schools...');
  
  try {
    await download('https://www.w3schools.com/html/mov_bbb.mp4', path.join(videoDir, 'test.mp4'));
    console.log('✅ Đã tải thành công file public/videos/test.mp4!');
  } catch (err) {
    console.error('❌ Lỗi:', err.message);
  }
}

main();
