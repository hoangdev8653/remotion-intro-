# Hướng dẫn Thiết lập và Trộn Âm thanh (Audio Mixing)

Tài liệu này cung cấp các tiêu chuẩn kỹ thuật để xử lý âm thanh đầu vào, nhạc nền và các kỹ thuật cân bằng âm lượng cho video ngắn.

## 1. Cấu hình Âm lượng Tiêu chuẩn
Để đảm bảo người nghe trên điện thoại nghe rõ giọng nói (voiceover) mà không bị nhạc nền (music) lấn át:
* **Giọng đọc (Voiceover):** Luôn để âm lượng ở mức tối đa `volume={1.0}`.
* **Nhạc nền (Background Music):** Nên dao động từ `0.05` đến `0.15` tùy thuộc vào thể loại nhạc (nhạc sôi động hay nhẹ nhàng). Có thể cấu hình trường này trực tiếp qua khóa `"musicVolume"` trong file JSON dữ liệu.

---

## 2. Kỹ thuật Giảm âm lượng nhạc nền tự động (Audio Ducking)
Nếu muốn nhạc nền nhỏ lại khi có giọng đọc nói và to lên khi có khoảng dừng, ta có thể dùng hàm `interpolate` theo frame:

```tsx
import { Audio, useCurrentFrame } from "remotion";

// Ví dụ: Nhạc nền giảm xuống 0.08 ở đoạn cao trào nói và tăng lên 0.2 khi ngắt
const frame = useCurrentFrame();
const musicVolume = interpolate(
  frame,
  [0, 100, 200], // frame mốc tương ứng
  [0.15, 0.05, 0.15], // âm lượng tương ứng
  { extrapolateRight: "clamp" }
);
```

---

## 3. Định dạng Tệp Âm thanh hỗ trợ
* **Định dạng:** Ưu tiên tệp `.mp3` (cho nén dung lượng nhẹ) hoặc `.wav` (cho chất lượng âm thanh gốc cao nhất).
* **Tần số lấy mẫu (Sample Rate):** Nên là **44.1 kHz** hoặc **48 kHz** để tránh hiện tượng lệch pha âm thanh (audio drift) khi render thời lượng dài.
* **Độ lớn đỉnh (Peak Level):** Giọng đọc voiceover nên được xử lý (normalize) trước ở mức **-3dB** đến **-1dB** để tránh bị rè tiếng (clipping).
