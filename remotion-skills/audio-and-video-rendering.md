# Quy trình Kết xuất Video & Quản lý Tài nguyên (Audio & Video Rendering)

Tài liệu này hướng dẫn cách chuẩn bị tài nguyên (âm thanh, phụ đề) và kết xuất video thành phẩm một cách tự động.

## 1. Quản lý thư mục chứa tài nguyên (`/public`)
Mọi file tài liệu truyền thông (âm thanh, hình ảnh) được tải động hoặc sử dụng trong video đều phải nằm trong thư mục `/public` gốc của dự án.
* **`public/voiceover.mp3`**: File âm thanh giọng đọc của video.
* **`public/music.mp3`**: File nhạc nền (nếu có, âm lượng mặc định tự động cấu hình giảm nhẹ về mức thích hợp tránh đè giọng đọc).

---

## 2. Đồng bộ tệp phụ đề (`input.srt`)
Đặt file phụ đề tiếng Việt `input.srt` ở thư mục gốc của dự án. 
* Chạy lệnh sau để tự động phân tách và đồng hóa phụ đề vào file cấu hình dữ liệu JSON:
  ```bash
  node scripts/import-srt.js
  ```
* Việc này sẽ tự động cập nhật mảng `subtitles` và điều chỉnh chính xác thời lượng từng scene tương thích khớp với giọng nói.

---

## 3. Lệnh Kết xuất Video (`render.js`)
Lệnh chạy chính để xuất video:
```bash
node render.js
```
Video xuất ra sẽ được lưu tại thư mục `/out` với tên định dạng: `out/video-YYYY-MM-DD.mp4`.

### Cấu hình tham số ép buộc giao diện (CLI Mode):
Bạn có thể bỏ qua lịch xoay vòng tự động bằng cách gõ trực tiếp tên giao diện muốn xuất:
```bash
node render.js modern      # Xuất giao diện Tím - Hiện đại
node render.js classic     # Xuất giao diện Vàng cổ điển (Mặc định cho Lịch sử)
node render.js cyberpunk   # Xuất giao diện Neon viễn tưởng
```

---

## 4. Quản lý lỗi tự động (Safe Failsafe)
Script `render.js` đã được tích hợp cơ chế tự động sửa lỗi:
* Nếu thiếu file `voiceover.mp3` hoặc `music.mp3`, script sẽ tự động chuyển cấu hình URL trong JSON về rỗng để Remotion biên dịch bình thường (tắt tiếng) mà không bị crash lỗi render.
* Nếu giá trị `"style"` trong JSON không hợp lệ, hệ thống sẽ tự động cấu hình fallback an toàn về style `"classic"`.
