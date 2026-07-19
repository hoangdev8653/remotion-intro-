# Hướng dẫn Hoạt ảnh Remotion (Animation Guidelines)

Tài liệu này chứa các quy tắc và thực hành tốt nhất để tạo các hiệu ứng chuyển động mượt mà, chuyên nghiệp cho các Scene video dọc của dự án.

## 1. Sử dụng Spring Physics thay vì Linear Transitions
Hạn chế tối đa sử dụng các hàm chuyển động tuyến tính (linear). Thay vào đó, hãy dùng hàm `spring()` để tạo cảm giác chuyển động đàn hồi tự nhiên (như thật).

### Cú pháp chuẩn:
```tsx
import { spring, useCurrentFrame, useVideoConfig } from "remotion";

const frame = useCurrentFrame();
const { fps } = useVideoConfig();

const progress = spring({
  frame: frame - 15, // Delay 15 frames trước khi bắt đầu chạy
  fps,
  config: { 
    damping: 15,    // Kiểm soát độ nảy (lớn hơn = ít nảy hơn)
    stiffness: 100, // Độ cứng lò xo (lớn hơn = chuyển động nhanh hơn)
    mass: 1         // Trọng lượng vật thể
  },
});
```

---

## 2. Áp dụng Hàm `interpolate()` để biến đổi thuộc tính
Dùng `interpolate()` để ánh xạ giá trị tiến trình `progress` (thường từ 0 đến 1) ra các thuộc tính CSS như vị trí (`translateY`), độ mờ (`opacity`), tỷ lệ (`scale`), góc xoay (`rotate`).

### Ví dụ chuẩn cho hiệu ứng Fade-in và Trượt lên:
```tsx
import { interpolate } from "remotion";

// Trượt từ dưới lên (từ 40px lên 0px)
const translateY = interpolate(progress, [0, 1], [40, 0]);

// Tăng dần độ mờ (từ 0 lên 1)
const opacity = interpolate(progress, [0, 1], [0, 1]);

// Scale zoom nhẹ (từ 0.8 lên 1)
const scale = interpolate(progress, [0, 1], [0.8, 1]);
```

---

## 3. Hoạt ảnh xuất hiện so le (Staggered Animations)
Để giao diện sinh động và cuốn hút, không cho tất cả các phần tử xuất hiện cùng một lúc. Hãy cho chúng xuất hiện so le bằng cách lùi số frame bắt đầu (`frame - delay`):

```tsx
// Phần tử 1: Bắt đầu ở frame 25
const item1Progress = spring({ frame: frame - 25, fps });

// Phần tử 2: Bắt đầu ở frame 45 (Delay 20 frames)
const item2Progress = spring({ frame: frame - 45, fps });

// Phần tử 3: Bắt đầu ở frame 65 (Delay 40 frames)
const item3Progress = spring({ frame: frame - 65, fps });
```

---

## 4. Hiệu ứng Biến mất khi chuyển Scene (Exit Transition)
Mỗi Scene cần có hoạt ảnh mờ dần ở cuối thời lượng (30 frame cuối) để tránh việc chuyển cảnh bị giật cục đột ngột.

```tsx
const exitOpacity = interpolate(
  frame, 
  [durationInFrames - 30, durationInFrames], 
  [1, 0], 
  {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  }
);

return (
  <AbsoluteFill style={{ opacity: exitOpacity }}>
    {/* Nội dung scene */}
  </AbsoluteFill>
);
```
