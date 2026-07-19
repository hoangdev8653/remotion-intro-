# Hướng dẫn Tối ưu hiệu năng & Tốc độ Render (Performance Optimization)

Tài liệu này hướng dẫn cách tối ưu mã nguồn React và cấu hình tham số dòng lệnh để tăng tốc kết xuất video (Rendering) nhanh nhất có thể.

## 1. Tối ưu hóa Tài nguyên Đồ họa
* **Kích thước hình ảnh:** Không sử dụng ảnh gốc có độ phân giải quá cao (như 4K, 8K) làm hình nền. Luôn crop và resize ảnh về đúng kích thước dọc **1080x1920** trước khi đưa vào thư mục `/public`. Việc này giúp giảm RAM tiêu thụ xuống 4 lần khi render.
* **Định dạng ảnh:** Dùng ảnh đuôi `.webp` hoặc `.jpg` đã nén chất lượng khoảng 80% thay vì `.png` dung lượng nặng nếu không cần tách nền (alpha channel).

---

## 2. Cấu hình Render Đa luồng (Multi-threading)
Remotion hỗ trợ tận dụng toàn bộ nhân CPU của máy bạn để render song song các phân đoạn video bằng cách sử dụng tham số `--concurrency`.

* **Lệnh chạy tối ưu đa nhân:**
  ```bash
  npx remotion render src/index.ts IntroVideo out/output.mp4 --concurrency=8
  ```
  *(Thay thế số `8` bằng số luồng CPU trên máy tính của bạn - thường là bằng tổng số luồng của CPU).*

---

## 3. Tránh rò rỉ bộ nhớ (Memory Leaks) trong React
* **Không tính toán nặng trực tiếp trong Component Render:** Các phép toán phức tạp hoặc xử lý mảng lớn nên được tối ưu bằng `useMemo` hoặc đưa ra ngoài component.
* **Tận dụng `staticFile`:** Hạn chế import file âm thanh/hình ảnh trực tiếp bằng lệnh `import` của ES6 ở đầu file nếu tệp đó lớn. Hãy gọi trực tiếp qua đường dẫn tĩnh `staticFile("ten-file.mp3")` để Remotion không phải đóng gói tệp đó vào bundle JavaScript chính.
