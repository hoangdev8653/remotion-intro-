# Hướng dẫn Hiệu ứng Phụ đề Karaoke (Subtitle & Karaoke Effects)

Tài liệu này chứa các quy tắc thiết kế và cách tùy biến hiển thị của phụ đề karaoke chạy chữ word-by-word.

## 1. Nguyên lý hoạt động của KaraokeSubtitles
Phụ đề được chia nhỏ thành các từ (words), mỗi từ có thời gian bắt đầu (`start`) và kết thúc (`end`) tính bằng frame.
Component `KaraokeSubtitles` kiểm tra frame hiện tại:
* Từ đang được nói (Active): `frame >= word.start && frame <= word.end`.
* Từ chưa được nói (Inactive): `frame < word.start`.

---

## 2. Tùy biến Style & Màu sắc chạy chữ
Để đổi kiểu chữ hoặc màu sắc cho phụ đề karaoke, hãy chỉnh sửa component `src/components/KaraokeSubtitles.tsx`.

### Màu sắc và Font chữ tiêu chuẩn:
* **Kích thước font chữ di động tối ưu:** `fontSize: 42` (đã được tối ưu hóa cho màn hình điện thoại).
* **Màu chữ mặc định (Inactive):** Màu trắng `#ffffff` hoặc màu xám nhẹ `#dcdcdc` để người xem tập trung vào chữ đang nói.
* **Màu chữ đang nói (Active):** Màu vàng sáng `#ffcc00` hoặc màu đỏ chủ đạo của theme để tạo hiệu ứng hát karaoke nổi bật.
* **Đổ bóng chữ (Text Shadow):** Luôn dùng `textShadow` màu đen để chữ nổi bật trên mọi nền ảnh/video sáng tối khác nhau:
  ```css
  textShadow: 2px 2px 4px rgba(0, 0, 0, 0.8)
  ```

---

## 3. Khoảng cách an toàn (Safe Zones)
Trên các nền tảng như TikTok, Shorts hay Reels, phần dưới cùng màn hình (khoảng 300px từ đáy lên) là nơi hiển thị caption của bài viết và thanh công cụ tương tác (Like, Comment, Share).
* **Quy tắc quan trọng:** Luôn giữ phụ đề ở vị trí tối thiểu **350px - 450px** cách biên dưới (`bottom: 400px`).
* Không đặt phụ đề quá sát cạnh dưới để tránh bị che mất bởi giao diện của ứng dụng điện thoại.
