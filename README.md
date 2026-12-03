# VỊ TRÍ GIẤY LỖI SAU SC (PWA)

Ứng dụng web (PWA) thay thế và nâng cấp từ file `VỊ TRÍ GIẤY LỖI CA A2 (thêm nhập số mét từng lần) .xlsm`, chạy trực tiếp trên trình duyệt máy tính & điện thoại (iOS/Android), hoạt động offline.

## Tính năng & Cải tiến
- **Nhập nhiều dòng cùng lúc:** Có sẵn nhiều dòng nhập **Số mét đầu cuồn**, nhấn `Enter` để nhảy nhanh sang dòng tiếp theo, `+ 1 dòng` / `+ 3 dòng` tùy ý; bấm **Lưu vào nhật ký** để lưu, xóa dòng và tự tăng mã cuồn `+1`, hoặc bấm **Nhập lại** để xóa trắng nhập lại.
- **Sửa các lỗi từ bản Excel:**
  - Tùy chỉnh từng lần cắt (`Lần 1`..`Lần N`) chỉ cần nhập các lần khác biệt, các lần còn lại để trống sẽ lấy theo TB/lần.
  - Chọn nhanh vị trí ngang `TĐ` / `TT` (mm).
  - Lưu kèm thông số `Trừ hao` và `Tùy chỉnh từng lần` vào nhật ký để dễ đối chiếu.
  - Hỗ trợ nhập biểu thức cộng/trừ đơn giản ở ô Tổng mét (VD: `40800+500`).
- **Nhật ký & Copy nhanh:** Tự động sắp xếp theo **mã cuồn giảm dần** và trong cùng cuồn xếp từ **Lần 1 → Lần N**; nút **Copy báo cáo** ngoài màn hình chính copy nhanh các lỗi của mã cuồn mới nhất trong nhật ký.

## Cách chạy để test
1. **Trên máy tính:** Mở trực tiếp file `index.html` bằng Chrome/Edge.
2. **Trên điện thoại (cùng Wi-Fi hoặc GitHub Pages):**
   - Tương tự `tinh-cuon-giay-pwa`, có thể đưa toàn bộ thư mục lên **GitHub Pages** để mở bằng Safari/Chrome trên điện thoại và chọn **Thêm vào màn hình chính**.
