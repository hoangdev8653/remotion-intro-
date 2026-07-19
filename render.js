const { execSync } = require("child_process");
const path = require("path");
const fs = require("fs");

console.log("=========================================");
console.log("🎥 REMOTION DAILY VIDEO RENDERER");
console.log("=========================================");

// 1. Kiểm tra các file âm thanh trong thư mục public
const publicDir = path.join(__dirname, "public");
const hasVoice = fs.existsSync(path.join(publicDir, "voiceover.mp3"));
const hasMusic = fs.existsSync(path.join(publicDir, "music.mp3"));

console.log(`🎙️ Giọng đọc (voiceover.mp3): ${hasVoice ? "✅ Đã tìm thấy" : "❌ Chưa có (Sẽ tắt tiếng)"}`);
console.log(`🎵 Nhạc nền (music.mp3):      ${hasMusic ? "✅ Đã tìm thấy" : "❌ Chưa có (Sẽ tắt tiếng)"}`);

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

  if (hasMusic && data.musicUrl !== "music.mp3") {
    data.musicUrl = "music.mp3";
    modified = true;
  } else if (!hasMusic && data.musicUrl !== "") {
    data.musicUrl = "";
    modified = true;
  }

  // Tự động xoay vòng định dạng video (style: modern, classic, cyberpunk)
  const forcedStyle = process.argv[2];
  const styles = ["modern", "classic", "cyberpunk"];
  let targetStyle = "classic"; // mặc định mặc định là classic

  // 1. Kiểm tra tham số dòng lệnh trước (độ ưu tiên cao nhất)
  if (forcedStyle && styles.includes(forcedStyle.toLowerCase())) {
    targetStyle = forcedStyle.toLowerCase();
    console.log(`🎯 Ép buộc định dạng video qua CLI: "${targetStyle.toUpperCase()}"`);
  } 
  // 2. Tiếp theo kiểm tra style trong file JSON (nếu không phải là "auto" hoặc rỗng)
  else if (data.style && data.style !== "auto" && data.style !== "") {
    const jsonStyle = data.style.toLowerCase();
    if (jsonStyle === "history") {
      targetStyle = "classic";
      console.log(`📜 Phát hiện style "history" trong JSON. Mặc định chuyển về: "CLASSIC"`);
    } else if (styles.includes(jsonStyle)) {
      targetStyle = jsonStyle;
      console.log(`⚙️ Sử dụng định dạng được chỉ định trong JSON: "${targetStyle.toUpperCase()}"`);
    } else {
      targetStyle = "classic";
      console.log(`⚠️ Giao diện "${data.style}" không hợp lệ. Mặc định về: "CLASSIC"`);
    }
  } 
  // 3. Cuối cùng, nếu JSON để rỗng hoặc là "auto", ta tự động xoay vòng theo ngày
  else {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const diff = now - start;
    const oneDay = 1000 * 60 * 60 * 24;
    const dayOfYear = Math.floor(diff / oneDay);
    targetStyle = styles[dayOfYear % styles.length];
    console.log(`🎨 Xoay vòng định dạng tự động theo lịch ngày hôm nay: "${targetStyle.toUpperCase()}"`);
  }

  if (data.style !== targetStyle) {
    data.style = targetStyle;
    modified = true;
  }

  if (modified) {
    fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2), "utf-8");
    console.log("⚙️ Tự động cập nhật file cấu hình video-data.json khớp với tài nguyên & style mới.");
  }
}

// 3. Tiến hành Render video
const dateStr = new Date().toISOString().slice(0, 10);
const outputDir = path.join(__dirname, "out");

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir);
}

const outputFile = `out/video-${dateStr}.mp4`;
console.log(`🚀 Bắt đầu render video: ${outputFile}...`);

try {
  // Chạy lệnh render chính thức của Remotion
  execSync(`npx remotion render src/index.ts IntroVideo ${outputFile}`, {
    stdio: "inherit",
  });
  console.log(`\n🎉 THÀNH CÔNG! Video đã được xuất tại: ${outputFile}`);
} catch (error) {
  console.error("\n❌ LỖI RENDER:", error.message);
  process.exit(1);
}
