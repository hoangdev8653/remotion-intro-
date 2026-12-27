const fs = require("fs");
const path = require("path");

console.log("=========================================");
console.log("📝 SRT SUBTITLE TO KARAOKE JSON IMPORT TOOL");
console.log("=========================================");

const srtPath = path.join(__dirname, "..", "input.srt");
const jsonPath = path.join(__dirname, "..", "src", "data", "video-data.json");

// 1. Helper function to parse HH:MM:SS,mmm to seconds
function timeToSeconds(timeStr) {
  const parts = timeStr.trim().split(":");
  const secondsParts = parts[2].split(",");
  
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  const seconds = parseInt(secondsParts[0], 10);
  const ms = parseInt(secondsParts[1], 10);
  
  return hours * 3600 + minutes * 60 + seconds + ms / 1000;
}

// 2. Check if input.srt exists
if (!fs.existsSync(srtPath)) {
  console.error("❌ Lỗi: Không tìm thấy file 'input.srt' ở thư mục gốc của dự án.");
  console.log("👉 Vui lòng xuất phụ đề từ CapCut dưới dạng .srt, đổi tên thành 'input.srt' và để ngoài thư mục gốc.");
  process.exit(1);
}

try {
  const srtContent = fs.readFileSync(srtPath, "utf-8");
  
  // 3. Parse các block SRT
  const blocks = srtContent.trim().replace(/\r/g, "").split(/\n\s*\n/);
  const subtitles = [];
  
  for (const block of blocks) {
    const lines = block.split("\n");
    if (lines.length >= 3) {
      // Dòng 1: Số thứ tự (bỏ qua)
      // Dòng 2: Mốc thời gian (00:00:01,200 --> 00:00:04,500)
      const timeLine = lines[1];
      // Các dòng sau: Nội dung phụ đề
      const textLines = lines.slice(2).join(" ").trim();
      
      const timeMatch = timeLine.match(/(\d{2}:\d{2}:\d{2},\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2},\d{3})/);
      if (timeMatch) {
        const start = timeToSeconds(timeMatch[1]);
        const end = timeToSeconds(timeMatch[2]);
        
        // Tách câu thành các từ đơn
        const wordsText = textLines.split(/\s+/).filter(w => w.length > 0);
        const wordCount = wordsText.length;
        const duration = end - start;
        
        // Chia đều thời lượng của câu cho các từ đơn
        const wordDuration = duration / wordCount;
        
        const words = wordsText.map((word, index) => {
          return {
            text: word,
            // Giới hạn 2 chữ số thập phân
            start: parseFloat((start + index * wordDuration).toFixed(2)),
            end: parseFloat((start + (index + 1) * wordDuration).toFixed(2))
          };
        });
        
        subtitles.push({
          start: parseFloat(start.toFixed(2)),
          end: parseFloat(end.toFixed(2)),
          words: words
        });
      }
    }
  }
  
  console.log(`✅ Đã phân tích thành công ${subtitles.length} phân đoạn phụ đề.`);
  
  // 4. Đọc file video-data.json hiện tại và ghi đè phần subtitles
  if (!fs.existsSync(jsonPath)) {
    console.error(`❌ Lỗi: Không tìm thấy file cấu hình tại: ${jsonPath}`);
    process.exit(1);
  }
  
  const videoData = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
  videoData.subtitles = subtitles;

  // Tự động tính toán thời lượng các Scene dựa trên mốc thời gian phụ đề SRT
  const FPS = 30;
  const TRANSITION_FRAMES = 22;
  let accumulatedFrames = 0;

  if (videoData.scenes && Array.isArray(videoData.scenes)) {
    console.log("\n🔄 Đang tính toán lại thời lượng cho các slide/scene...");
    videoData.scenes.forEach((scene, index) => {
      const isLastScene = index === videoData.scenes.length - 1;
      const from = index === 0 ? 0 : accumulatedFrames - TRANSITION_FRAMES;

      if (isLastScene && subtitles.length > 0) {
        // Auto trim Outro scene duration to match the last subtitle end timestamp + 60 static frames (2s CTA hold)
        const lastSubEnd = subtitles[subtitles.length - 1].end;
        const targetEndFrame = Math.round((lastSubEnd + 2.0) * FPS);
        const duration = Math.max(90, targetEndFrame - from);
        scene.durationInFrames = duration;
      } else if (!scene.durationInFrames || scene.durationInFrames <= 0) {
        let targetEndTime;
        const endIdx = scene.endSubtitleIndex;
        
        if (typeof endIdx === "number" && subtitles[endIdx]) {
          targetEndTime = subtitles[endIdx].end;
        } else {
          const defaults = [5, 17, 35, 46];
          targetEndTime = defaults[index] || (5 + index * 10);
        }

        const targetEndFrame = Math.round(targetEndTime * FPS);
        const duration = Math.max(90, targetEndFrame - from);

        scene.durationInFrames = duration;
      }
      
      accumulatedFrames = from + scene.durationInFrames;
      
      console.log(`  🎬 Scene ${index + 1} (${scene.type}): duration = ${scene.durationInFrames} frames (${(scene.durationInFrames / FPS).toFixed(2)}s), từ frame ${from} đến ${accumulatedFrames}`);
    });
    console.log(`⏱️ Tổng thời lượng video mới: ${(accumulatedFrames / FPS).toFixed(2)}s (${accumulatedFrames} frames)\n`);
  }
  
  fs.writeFileSync(jsonPath, JSON.stringify(videoData, null, 2), "utf-8");
  
  console.log("🎉 THÀNH CÔNG! Đã cập nhật phụ đề Karaoke & thời lượng Scene vào file 'src/data/video-data.json'.");
  console.log("🚀 Giờ bạn có thể chạy 'node render.js' để xuất video!");
  
} catch (error) {
  console.error("❌ Đã xảy ra lỗi khi xử lý file:", error.message);
  process.exit(1);
}
