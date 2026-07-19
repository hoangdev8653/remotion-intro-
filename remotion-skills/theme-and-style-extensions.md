# Hướng dẫn Mở rộng Chủ đề & Giao diện (Theme & Style Extensions)

Dự án sử dụng cơ chế Theme-Driven để thay đổi toàn bộ phong cách đồ họa của video một cách linh hoạt mà không cần lập trình lại giao diện các Scene.

## 1. Cấu trúc tệp Theme (`src/styles/themes.ts`)
Mỗi giao diện (Theme) được định nghĩa dưới dạng một object thuộc type `ThemeConfig` trong file `src/styles/themes.ts`.

### Các biến cấu hình chính:
* `fontFamily`: Nhóm phông chữ hiển thị (nạp qua Google Fonts trong `Root.tsx`).
* `background`: Gradient hoặc màu nền của video.
* `gridType`: Kiểu hình nền phủ (`"dots"`, `"squares"`, hoặc `"none"`).
* `align`: Căn lề của toàn bộ chữ trong các Scene (`"left"` hoặc `"center"`).
* `glow1`, `glow2`: Màu sắc của 2 quầng sáng chuyển động mờ làm nền ảo diệu.
* `labelColor`, `highlightColor`, `titleColor`, `descColor`: Tông màu tương ứng cho văn bản.
* `cardOldBg`, `cardNewBg`, `cardBorderRadius`: Tông màu, viền và góc bo của các Card so sánh.

---

## 2. Cách thêm một Giao diện (Theme) mới
Ví dụ: Bạn muốn thêm theme **`patriotic`** (Màu cờ Tổ quốc Việt Nam Đỏ - Vàng, trang trọng):

### Bước 1: Khởi tạo cấu hình trong `src/styles/themes.ts`
Thêm phần tử `patriotic` vào object `themes`:
```typescript
export const themes = {
  // ... các theme cũ
  patriotic: {
    fontFamily: "Lora, Georgia, serif",
    background: "radial-gradient(circle at 50% 30%, #1c0508 0%, #0d0103 70%, #000000 100%)",
    gridType: "none",
    gridOpacity: 0,
    align: "center",
    glow1: "rgba(230, 57, 70, 0.05)",
    glow2: "rgba(255, 204, 0, 0.04)",
    labelColor: "#ffcc00",       // Vàng sao
    labelBarColor: "#e63946",    // Đỏ cờ
    titleColor: "#fbf8f3",
    highlightColor: "#e63946",   // Đỏ cờ làm nổi bật chữ quan trọng
    descColor: "#d5c9be",
    // ... các trường card và cta khác cấu hình tương tự
  }
}
```

### Bước 2: Khai báo Types bổ sung
Cập nhật kiểu dữ liệu của `style` trong các file:
* `src/IntroVideo.tsx` (kiểu dữ liệu của `style` prop):
  ```typescript
  style?: "modern" | "classic" | "cyberpunk" | "patriotic";
  ```
* `render.js` (danh sách styles hợp lệ):
  ```javascript
  const styles = ["modern", "classic", "cyberpunk", "patriotic"];
  ```

---

## 3. Liên kết Theme trong React Component
Trong các Scene, luôn truy cập theme thông qua thuộc tính `theme` truyền từ `IntroVideo.tsx`:

```tsx
import { themes } from "../styles/themes";

const t = themes[theme] || themes.classic;

return (
  <div style={{ color: t.titleColor, fontFamily: t.fontFamily }}>
    {titleText}
  </div>
);
```
