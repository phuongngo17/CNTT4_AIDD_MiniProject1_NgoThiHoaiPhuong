# AGENTS.md — room-booking (đặt lịch phòng họp tầng 3)

App CLI Node.js thuần, CommonJS, dữ liệu JSON. Hợp đồng 4 lệnh `rooms`, `schedule`, `book`, `cancel` nằm ở `docs/contract.md` và là nguồn sự thật cao nhất.

## Lệnh

- `npm test`: chạy bộ test hợp đồng `test/contract.test.js` (20 ca).
- `node scripts/try.js rooms`: thử một lệnh trên bản sao `data/`, hôm nay là 2026-12-18, in thêm dòng `mã thoát N`.
- `node scripts/try.js schedule 2026-12-21`: xem lịch một ngày trên bản sao dữ liệu.
- `node scripts/try.js book R302 2026-12-21 10:30 60 5 Hà + schedule 2026-12-21`: nối nhiều lệnh bằng `+` trên cùng một bản sao.
- `node src/app.js <lệnh> [tham số]`: cú pháp chạy app trực tiếp (ghi vào dữ liệu thật, chỉ dùng khi thật sự đặt/hủy).

## Cấu trúc thư mục

- `src/app.js`: điểm vào; hàm `run(params)` trả `{ code, lines, errors }`; khối `USAGE`.
- `src/store.js`: `readData(name)`, `writeData(name, data)` (theo biến `APP_DATA`).
- `src/dates.js`: `today()`, `isDate`, `formatDate`, `weekday`, `addDays`, `daysBetween`.
- `data/`: `rooms.json`, `bookings.json` — dữ liệu thật của tầng 3.
- `scripts/try.js`: chạy lệnh trên bản sao dữ liệu.
- `test/contract.test.js`: test hợp đồng của người soạn.
- `docs/contract.md`: hợp đồng lệnh; spec và plan đặt trong docs/specs và docs/plans.

## Quy ước code

- Node thuần, CommonJS (`require`, `module.exports`), không cài gói npm.
- Đọc và ghi dữ liệu chỉ qua `readData`, `writeData` của `src/store.js`.
- Lấy ngày hôm nay chỉ qua `today()` của `src/dates.js`, không gọi `new Date()` để lấy hôm nay.
- Kết quả thành công: trả `lines` (in bằng `console.log`), mã thoát 0.
- Lỗi do người dùng gõ: trả đúng một câu trong `errors` (in bằng `console.error`), không có `lines`, mã thoát 1, không ghi dữ liệu.
- Câu in ra, câu lỗi, thứ tự kiểm lỗi giữ đúng từng chữ như `docs/contract.md`.
- Mã phòng, mã đặt: bỏ khoảng trắng hai đầu, so không phân biệt hoa thường; in mã viết hoa như trong dữ liệu.
- Ngày lưu `YYYY-MM-DD`, in `dd/mm/yyyy` qua `formatDate`; giờ `HH:MM`.
- Khoảng giờ là nửa mở: hai lịch trùng khi `start1 < end2 && end1 > start2` (sát nhau không trùng).
- Lệnh mới phải có một dòng trong khối `USAGE` của `src/app.js`.

## Không được làm

- Không sửa tay dữ liệu trong `data/`; muốn thử thì dùng `node scripts/try.js ...`.
- Không sửa `test/contract.test.js`, `docs/contract.md`, `scripts/try.js`, `package.json`.
- Không đổi câu in ra, câu lỗi hay mã thoát của 4 lệnh hợp đồng.
- Không cài package, không chạy `npm install`, không thêm web, database hay API.
- Không sửa spec đã duyệt khi đang làm task; không làm trước việc của task sau.
- Không tự commit khi chưa được yêu cầu và chưa chạy lệnh kiểm, chưa đọc `git diff`.
