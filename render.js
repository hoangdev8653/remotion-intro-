const { execSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");

console.log("=========================================");
console.log("🎥 REMOTION DAILY VIDEO RENDERER");
console.log("=========================================");

// 1. Tự động kiểm tra và copy logo.jpg từ thư mục gốc vào public/logo.jpg
const rootLogoPath = path.join(__dirname, "logo.jpg");
const publicLogoPath = path.join(__dirname, "public", "logo.jpg");
if (fs.existsSync(rootLogoPath)) {
  fs.copyFileSync(rootLogoPath, publicLogoPath);
  console.log("🖼️ Logo kênh (logo.jpg):       ✅ Đã tự động đồng bộ từ thư mục gốc vào public/logo.jpg");
} else if (fs.existsSync(publicLogoPath)) {
  console.log("🖼️ Logo kênh (logo.jpg):       ✅ Đã tìm thấy trong thư mục public");
} else {
  console.log("🖼️ Logo kênh (logo.jpg):       ❌ Chưa tìm thấy (Sẽ tự động dùng avatar mặc định)");
}

const publicDir = path.join(__dirname, "public");
const musicDir = path.join(publicDir, "music");
if (!fs.existsSync(musicDir)) {
  fs.mkdirSync(musicDir, { recursive: true });
}

const hasVoice = fs.existsSync(path.join(publicDir, "voiceover.mp3"));

// 2. Đọc file JSON và cập nhật trạng thái âm thanh & phong cách video (style)
const jsonPath = path.join(__dirname, "src", "data", "video-data.json");
if (fs.existsSync(jsonPath)) {
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
  let modified = false;

  if (hasVoice && data.voiceoverUrl !== "voiceover.mp3") {
    data.voiceoverUrl = "voiceover.mp3";
    modified = true;
  } else if (!hasVoice && data.voiceoverUrl !== "") {
    data.voiceoverUrl = "";
    modified = true;
  }

  // Determine target style first
  const forcedStyle = process.argv[2];
  const styles = ["modern", "classic", "cyberpunk", "patriotic", "navy"];
  let targetStyle = "navy";

  if (forcedStyle && styles.includes(forcedStyle.toLowerCase())) {
    targetStyle = forcedStyle.toLowerCase();
    console.log(`🎯 Ép buộc định dạng video qua CLI: "${targetStyle.toUpperCase()}"`);
  } else if (data.style && data.style !== "auto" && data.style !== "") {
    const jsonStyle = data.style.toLowerCase();
    if (styles.includes(jsonStyle)) {
      targetStyle = jsonStyle;
      console.log(`⚙️ Sử dụng định dạng được chỉ định trong JSON: "${targetStyle.toUpperCase()}"`);
    }
  }

  if (data.style !== targetStyle) {
    data.style = targetStyle;
    modified = true;
  }

  // Smart Theme-based Audio Selector
  const themeMusicFile = `music/music_${targetStyle}.mp3`;
  const themeMusicPath = path.join(publicDir, themeMusicFile);
  const fallbackBgPath = path.join(publicDir, "bg_music.mp3");
  const fallbackMusicPath = path.join(publicDir, "music.mp3");

  if (fs.existsSync(themeMusicPath)) {
    data.musicUrl = themeMusicFile;
    modified = true;
    console.log(`🎵 Nhạc nền chủ đề (${targetStyle.toUpperCase()}): ✅ Đã chọn 'public/${themeMusicFile}'`);
  } else if (fs.existsSync(fallbackBgPath)) {
    data.musicUrl = "bg_music.mp3";
    modified = true;
    console.log(`🎵 Nhạc nền chung (bg_music.mp3): ✅ Đã chọn 'public/bg_music.mp3'`);
  } else if (fs.existsSync(fallbackMusicPath)) {
    data.musicUrl = "music.mp3";
    modified = true;
    console.log(`🎵 Nhạc nền chung (music.mp3):    ✅ Đã chọn 'public/music.mp3'`);
  } else {
    data.musicUrl = "";
    modified = true;
    console.log(`🎵 Nhạc nền:                       ❌ Chưa có (Sẽ tắt tiếng nhạc)`);
  }

  if (modified) {
    fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2), "utf-8");
    console.log("⚙️ Tự động cập nhật file cấu hình video-data.json khớp với tài nguyên & style mới.");
  }
}

// Hàm chuyển tiếng Việt có dấu thành không dấu & slugify để đặt tên file
function slugify(text) {
  if (!text) return "";
  return text
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

let titleSlug = "";
if (fs.existsSync(jsonPath)) {
  try {
    const data = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
    const titleScene = data.scenes && data.scenes.find((s) => s.data && s.data.title);
    if (titleScene && titleScene.data.title) {
      titleSlug = slugify(titleScene.data.title);
    }
  } catch (e) {
    // Ignored
  }
}

const outputDir = path.join(__dirname, "out");
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir);
}

const dateStr = new Date().toISOString().slice(0, 10);
const suffix = titleSlug ? `-${titleSlug}` : "";
const outputFilename = `video-${dateStr}${suffix}.mp4`;
const outputFile = `out/${outputFilename}`;
console.log(`🚀 Bắt đầu render video: ${outputFile}...`);

try {
  const threads = Math.min(os.cpus().length, 6);
  console.log(`⚡ Chạy render đa luồng với concurrency = ${threads}, timeout = 120s`);
  // Chạy lệnh render chính thức của Remotion với timeout 120s & concurrency ổn định
  execSync(`npx remotion render src/index.ts IntroVideo ${outputFile} --concurrency=${threads} --timeout=120000`, {
    stdio: "inherit",
  });
  console.log(`\n🎉 THÀNH CÔNG! Video đã được xuất tại: ${outputFile}`);
} catch (error) {
  console.error("\n❌ LỖI RENDER:", error.message);
  process.exit(1);
}
