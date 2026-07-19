# Remotion Intro Video

Video intro dạng "Đây là Remotion" — chữ xuất hiện dần, subtitle, khung logo — dựng bằng code React (Remotion).

## Cách chạy

1. Cài Node.js (>= 18) nếu chưa có.
2. Giải nén project, mở terminal tại thư mục này, chạy:

   ```bash
   npm install
   ```

3. Xem preview trực tiếp (có thanh timeline, kéo chỉnh từng khung hình):

   ```bash
   npm start
   ```

   Trình duyệt sẽ tự mở Remotion Studio tại `localhost:3000`.

4. Khi ưng ý, xuất ra file **mp4** thật:

   ```bash
   npm run build
   ```

   File kết quả nằm ở `out/intro.mp4`.

## Tùy chỉnh

Mở `src/Root.tsx` để đổi text (`title`, `highlight`, `subtitle`), đổi thời lượng (`durationInFrames`), kích thước (`width`/`height` — hiện đang là 1080x1920 cho video dọc TikTok/Reels).

Mở `src/IntroVideo.tsx` để chỉnh màu sắc, font, tốc độ animation (các hàm `spring`/`interpolate`).
