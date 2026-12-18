# Spec: đặt lịch phòng họp tầng 3 và lệnh tra phòng trống `available`

Người duyệt: Hoàng Thái Minh · Trạng thái: đã duyệt

## User story

Là lễ tân tầng 3, mình muốn gõ ngày, giờ bắt đầu, số phút (và số người nếu có) để biết ngay phòng nào còn trống đủ chỗ, để trả lời nhanh các bạn hỏi "chiều mai còn phòng nào không" mà không phải mở lịch từng phòng ra dò.

Bốn lệnh rooms, schedule, book, cancel làm đúng hợp đồng docs/contract.md. Lệnh mới: available <ngày> <giờ> <số phút> [số người], chỉ đọc dữ liệu, không ghi.

Quy tắc của lệnh available:

- Một phòng trống khi không có lịch cùng phòng, cùng ngày chồng giờ với khung hỏi; kết thúc 10:30 và bắt đầu 10:30 là sát nhau, không tính trùng.
- Không ghi số người thì không lọc theo sức chứa; có ghi thì chỉ giữ phòng có số chỗ lớn hơn hoặc bằng số người.
- Mỗi phòng trống in một dòng dạng của lệnh rooms (mã | tên | số chỗ), theo thứ tự trong dữ liệu phòng, mã thoát 0.
- Không còn phòng nào (kín lịch hoặc không phòng nào đủ chỗ): in một dòng "Không còn phòng trống dd/mm/yyyy HH:MM-HH:MM" ra màn hình, mã thoát 0; không gợi ý giờ khác.
- Lỗi kiểm theo thứ tự, gặp lỗi đầu tiên thì in đúng một câu báo lỗi, mã thoát 1, dữ liệu không đổi: (1) dưới 3 hoặc trên 4 tham số thì in dòng cách dùng của lệnh; (2) ngày; (3) giờ; (4) số phút; (5) số người, chỉ kiểm khi có ghi; (6) ngày đã qua; (7) thứ Bảy, Chủ nhật; (8) ngoài giờ mở cửa. Câu lỗi (2) đến (8) giống hệt câu lỗi tương ứng của lệnh book.
- Khối cách dùng của app có thêm một dòng cho lệnh available.

## Tiêu chí chấp nhận

Hôm nay là 18/12/2026 (mặc định của scripts/try.js). Kết quả nhiều dòng ghi mỗi dòng trong một cặp backtick.

### Lệnh của hợp đồng

1. `node scripts/try.js rooms` → `R301 | Sen | 4 chỗ` `R302 | Mai | 8 chỗ` `R303 | Đào | 12 chỗ` → mã thoát 0
2. `node scripts/try.js schedule 2026-12-21` → `D004 | R301 Sen | 09:00-10:00 | Khánh | 4 người` `D005 | R302 Mai | 09:30-10:30 | Vy | 5 người` `D008 | R301 Sen | 10:00-10:30 | Long | 2 người` `D006 | R302 Mai | 13:00-13:30 | Thảo | 2 người` → mã thoát 0
3. `node scripts/try.js schedule 2026-12-19` → `Ngày 19/12/2026 không có lịch đặt` → mã thoát 0
4. `node scripts/try.js schedule 2026-02-30` → `Ngày không hợp lệ: 2026-02-30` → mã thoát 1
5. `node scripts/try.js book R302 2026-12-21 10:30 60 5 Hà` → `Đã đặt D010: R302 Mai, 21/12/2026 10:30-11:30, 5 người` → mã thoát 0
6. `node scripts/try.js book r301 2026-12-21 09:30 60 3 Nguyễn Văn An` (mã phòng viết thường, chồng cả D004 và D008, báo lịch bắt đầu sớm nhất) → `Trùng lịch D004 (09:00-10:00) của Khánh` → mã thoát 1
7. `node scripts/try.js book R301 2026-12-21 08:00 60 5 An` → `Phòng R301 Sen chỉ có 4 chỗ` → mã thoát 1
8. `node scripts/try.js book R302 2026-12-19 09:00 60 3 An` → `Phòng chỉ mở thứ Hai đến thứ Sáu` → mã thoát 1
9. `node scripts/try.js cancel D005 + schedule 2026-12-21` → `Đã hủy D005` `D004 | R301 Sen | 09:00-10:00 | Khánh | 4 người` `D008 | R301 Sen | 10:00-10:30 | Long | 2 người` `D006 | R302 Mai | 13:00-13:30 | Thảo | 2 người` → mã thoát 0
10. `node scripts/try.js cancel D099` → `Không có lịch đặt D099` → mã thoát 1
11. `node scripts/try.js cancel D001` → `Không hủy được lịch đã qua: D001` → mã thoát 1

### Lệnh mới available

12. `node scripts/try.js available 2026-12-21 09:30 60` (Sen trùng D004, Mai trùng D005) → `R303 | Đào | 12 chỗ` → mã thoát 0
13. `node scripts/try.js available 2026-12-21 10:30 60` (D005 và D008 kết thúc 10:30, sát giờ không tính trùng) → `R301 | Sen | 4 chỗ` `R302 | Mai | 8 chỗ` `R303 | Đào | 12 chỗ` → mã thoát 0
14. `node scripts/try.js available 2026-12-21 14:00 60 5` (Sen 4 chỗ bị bỏ) → `R302 | Mai | 8 chỗ` `R303 | Đào | 12 chỗ` → mã thoát 0
15. `node scripts/try.js available 2026-12-22 10:00 60 13` (không phòng nào đủ 13 chỗ) → `Không còn phòng trống 22/12/2026 10:00-11:00` → mã thoát 0
16. `node scripts/try.js book R303 2026-12-21 09:30 60 10 Quân + available 2026-12-21 09:30 60` (cả ba phòng kín lịch) → `Đã đặt D010: R303 Đào, 21/12/2026 09:30-10:30, 10 người` `Không còn phòng trống 21/12/2026 09:30-10:30` → mã thoát 0
17. `node scripts/try.js available 2026-12-21 17:00 60` (kết thúc đúng 18:00 vẫn được) → `R301 | Sen | 4 chỗ` `R302 | Mai | 8 chỗ` `R303 | Đào | 12 chỗ` → mã thoát 0
18. `node scripts/try.js available 2026-12-18 09:00 60` (hôm nay vẫn tra được; Mai trùng D002) → `R301 | Sen | 4 chỗ` `R303 | Đào | 12 chỗ` → mã thoát 0
19. `node scripts/try.js available 2026-12-21 09:30 60 + schedule 2026-12-21` → `R303 | Đào | 12 chỗ` `D004 | R301 Sen | 09:00-10:00 | Khánh | 4 người` `D005 | R302 Mai | 09:30-10:30 | Vy | 5 người` `D008 | R301 Sen | 10:00-10:30 | Long | 2 người` `D006 | R302 Mai | 13:00-13:30 | Thảo | 2 người` → mã thoát 0
20. `node scripts/try.js available 2026-12-21` (thiếu tham số) → `Cách dùng: node src/app.js available <ngày> <giờ> <số phút> [số người]` → mã thoát 1
21. `node scripts/try.js available 2026-13-01 09:00 60` → `Ngày không hợp lệ: 2026-13-01` → mã thoát 1
22. `node scripts/try.js available 2026-12-21 09:15 60` → `Giờ không hợp lệ: 09:15 (cần HH:MM, phút 00 hoặc 30)` → mã thoát 1
23. `node scripts/try.js available 2026-12-21 09:00 45` → `Số phút không hợp lệ: 45 (bội của 30, từ 30 đến 240)` → mã thoát 1
24. `node scripts/try.js available 2026-12-21 09:00 60 0` → `Số người không hợp lệ: 0` → mã thoát 1
25. `node scripts/try.js available 2026-12-17 09:00 60` → `Không đặt được ngày đã qua: 17/12/2026` → mã thoát 1
26. `node scripts/try.js available 2026-12-19 09:00 60` (thứ Bảy) → `Phòng chỉ mở thứ Hai đến thứ Sáu` → mã thoát 1
27. `node scripts/try.js available 2026-12-21 17:30 60` (kết thúc 18:30) → `Ngoài giờ mở cửa 08:00-18:00` → mã thoát 1
28. `node scripts/try.js help` (lệnh không có, khối cách dùng có dòng của lệnh mới) → `Cách dùng:` `node src/app.js available <ngày> <giờ> <số phút> [số người]` → mã thoát 1
29. `node scripts/try.js available 2026-12-21 09:00 60 5 extra` → `Cách dùng: node src/app.js available <ngày> <giờ> <số phút> [số người]` → mã thoát 1
30. `node scripts/try.js available 2026-02-30 09:15 45 0` → `Ngày không hợp lệ: 2026-02-30` → mã thoát 1

## Ngoài phạm vi

- Gợi ý giờ khác hoặc phòng khác khi không còn phòng trống.
- Đặt phòng ngay từ lệnh available; muốn đặt thì dùng lệnh book.
- Phòng ở tầng 5, thêm, sửa hay xóa phòng.
- Bỏ trống ngày để lấy hôm nay, tra nhiều ngày hoặc cả tuần trong một lệnh.
- Chặn khung giờ đã trôi qua trong chính ngày hôm nay (hợp đồng chỉ chặn theo ngày).
- Giao diện web, cơ sở dữ liệu, API hay gói npm mới.
