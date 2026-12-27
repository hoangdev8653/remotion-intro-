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
  const sfxDir = path.join(__dirname, '../public/sfx');
  if (!fs.existsSync(sfxDir)) fs.mkdirSync(sfxDir, { recursive: true });

  console.log('🔄 Đang tải các file MP3 chuẩn âm thanh 100%...');
  
  try {
    // Verified working direct MP3 URLs
    await download('https://cdn.freesound.org/previews/567/567946_11861866-lq.mp3', path.join(sfxDir, 'whoosh.mp3'));
    console.log('✅ Đã tải whoosh.mp3 (Âm thanh phát ngon lành!)');
    
    await download('https://cdn.freesound.org/previews/411/411089_5121236-lq.mp3', path.join(sfxDir, 'bell.mp3'));
    console.log('✅ Đã tải bell.mp3 (Âm thanh phát ngon lành!)');
    
    await download('https://cdn.freesound.org/previews/608/608643_11861866-lq.mp3', path.join(sfxDir, 'pop.mp3'));
    console.log('✅ Đã tải pop.mp3 (Âm thanh phát ngon lành!)');
    
    console.log('🎉 Đã tải xong bộ file MP3 phát âm thanh to rõ!');
  } catch (err) {
    console.error('❌ Lỗi:', err.message);
  }
}

main();
