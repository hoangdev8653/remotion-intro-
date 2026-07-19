# Thư mục chứa các tệp tĩnh (Public Assets)

Đây là nơi bạn đặt các tài nguyên phục vụ cho video, bao gồm:
- Giọng đọc: `voiceover.mp3`
- Nhạc nền: `music.mp3`
- Hình ảnh/Video phụ trợ (nếu có).

## 🚀 Cách chuẩn bị cho quy trình 1 video/ngày:
1. **Xuất giọng đọc**: Tạo file giọng nói (TTS) từ các dịch vụ như ElevenLabs, Vbee, FPT.AI và lưu tên thành `voiceover.mp3`, ném vào thư mục này.
2. **Xuất file sub từ giọng đọc**: Dùng các dịch vụ transcription (hoặc API của OpenAI Whisper, CapCut) để lấy mốc thời gian chi tiết từng từ, sau đó cập nhật vào mục `"subtitles"` trong file `src/data/video-data.json`.
3. **Cập nhật nội dung text** cho 4 phân cảnh tương ứng trong file `src/data/video-data.json`.
4. **Nhấn render** để có video thành phẩm hoàn toàn mới.
