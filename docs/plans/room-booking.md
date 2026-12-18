# Plan: đặt lịch phòng họp tầng 3 và lệnh `available`

**Spec:** `docs/specs/room-booking.md`

Nguồn: spec đã duyệt, `docs/contract.md`, `AGENTS.md`. Mọi mã nằm trong `src/app.js` (Node thuần, CommonJS, không cài gói). Đọc, ghi dữ liệu chỉ qua `readData`, `writeData` của `src/store.js`; hôm nay lấy qua `today()` của `src/dates.js`; ngày in ra qua `formatDate`, thứ trong tuần qua `weekday`. Không task nào sửa `data/`, `scripts/`, `package.json`, `test/contract.test.js`, `docs/contract.md` hay spec.

Mỗi hàm lệnh nhận mảng tham số sau tên lệnh và trả cùng dạng với `run`: `{ code: 0, lines: [...] }` khi thành công, `{ code: 1, errors: [một câu] }` khi người dùng gõ sai.

Thứ tự: Task 1 dựng khung lệnh và hai lệnh chỉ đọc; Task 2 tạo phần kiểm khung giờ dùng chung và lệnh `book` (chưa kiểm trùng lịch); Task 3 thêm kiểm trùng lịch; Task 4 lệnh `cancel`; Task 5 lệnh mới `available`, dùng lại phần kiểm của Task 2 và Task 3.

### Task 1: khung lệnh, `rooms` và `schedule`

**Files:**
- Modify: `src/app.js`

**Interfaces:**
- Consumes: không có task trước; dùng `readData` của `src/store.js`, `today`, `isDate`, `formatDate` của `src/dates.js` (có sẵn).
- Produces: `COMMANDS` (bảng tên lệnh → hàm lệnh; `run` tra bảng này, lệnh không có hoặc không gõ lệnh thì trả `USAGE`, mã thoát 1), `toMinutes(hhmm)` (`'10:30'` → 630), `toTime(m)` (630 → `'10:30'`), `cmdRooms(args)`, `cmdSchedule(args)`.

Các bước:
1. Thêm `toMinutes`, `toTime` để cộng giờ bắt đầu với số phút.
2. Viết `cmdRooms`: mỗi phòng trong `rooms` một dòng `<mã> | <tên> | <số chỗ> chỗ`, theo thứ tự trong dữ liệu.
3. Viết `cmdSchedule`: ngày là `args[0]` hoặc `today()`; ngày sai (`isDate` trả false) thì lỗi `Ngày không hợp lệ: <ngày gõ vào>`; lấy lịch cùng ngày, sắp theo giờ bắt đầu rồi theo mã phòng; mỗi lịch một dòng `<mã đặt> | <mã phòng> <tên phòng> | <bắt đầu>-<kết thúc> | <người đặt> | <số người> người`; không có lịch thì in `Ngày <dd/mm/yyyy> không có lịch đặt`.
4. Đổi `run`: lấy `COMMANDS[params[0]]`, có thì gọi với `params.slice(1)`, không thì trả `USAGE` như cũ.
5. Chạy các lệnh kiểm dưới đây.
6. Dừng để mình đọc `git diff` và `git status --short`; không commit.

Run: `node scripts/try.js rooms`
Expected: `R301 | Sen | 4 chỗ` / `R302 | Mai | 8 chỗ` / `R303 | Đào | 12 chỗ` / `mã thoát 0` (tiêu chí 1)

Run: `node scripts/try.js schedule 2026-12-21`
Expected: `D004 | R301 Sen | 09:00-10:00 | Khánh | 4 người` / `D005 | R302 Mai | 09:30-10:30 | Vy | 5 người` / `D008 | R301 Sen | 10:00-10:30 | Long | 2 người` / `D006 | R302 Mai | 13:00-13:30 | Thảo | 2 người` / `mã thoát 0` (tiêu chí 2)

Run: `node scripts/try.js schedule 2026-12-19`
Expected: `Ngày 19/12/2026 không có lịch đặt` / `mã thoát 0` (tiêu chí 3)

Run: `node scripts/try.js schedule 2026-02-30`
Expected: `Ngày không hợp lệ: 2026-02-30` / `mã thoát 1` (tiêu chí 4)

Run: `node scripts/try.js schedule`
Expected: `D002 | R302 Mai | 08:30-10:00 | Thảo | 6 người` / `D003 | R303 Đào | 14:00-16:00 | Quân | 10 người` / `mã thoát 0` (không ghi ngày thì lấy hôm nay 18/12/2026)

Run: `node scripts/try.js delete-all`
Expected: dòng đầu `Cách dùng:` / `mã thoát 1`

Run: `npm test`
Expected: `# pass 6` và `# fail 14` (2 ca cách dùng + 4 ca rooms, schedule; các ca book, cancel chưa làm)

### Task 2: phần kiểm khung giờ dùng chung và lệnh `book`

**Files:**
- Modify: `src/app.js`

**Interfaces:**
- Consumes: Task 1 (`COMMANDS`, `toMinutes`, `toTime`); `readData`, `writeData`, `today`, `isDate`, `formatDate`, `weekday` (có sẵn).
- Produces: `checkSlot(date, start, minutes, people)` (trả câu lỗi đầu tiên hoặc `null`; `people` là `undefined` thì bỏ qua bước số người), `findRoom(rooms, input)` (so mã đã bỏ khoảng trắng hai đầu, không phân biệt hoa thường), `cmdBook(args)`, mục `book` trong `COMMANDS`.

Các bước:
1. Viết `checkSlot`, kiểm đúng thứ tự, gặp lỗi đầu tiên thì trả câu đó:
   1. `isDate(date)` sai: `Ngày không hợp lệ: <date>`.
   2. Giờ không khớp `HH:MM` (giờ 00 đến 23) hoặc phút khác 00, 30: `Giờ không hợp lệ: <start> (cần HH:MM, phút 00 hoặc 30)`.
   3. Số phút không phải số nguyên, không chia hết cho 30, ngoài 30 đến 240: `Số phút không hợp lệ: <minutes> (bội của 30, từ 30 đến 240)`.
   4. Nếu có `people`, mà không phải số nguyên từ 1: `Số người không hợp lệ: <people>`.
   5. `date < today()`: `Không đặt được ngày đã qua: <formatDate(date)>`.
   6. `weekday(date)` là `T7` hoặc `CN`: `Phòng chỉ mở thứ Hai đến thứ Sáu`.
   7. Bắt đầu trước 08:00 hoặc kết thúc sau 18:00: `Ngoài giờ mở cửa 08:00-18:00`.
2. Viết `findRoom`.
3. Viết `cmdBook`. Dưới 6 tham số thì lỗi `Cách dùng: node src/app.js book <mã phòng> <ngày> <giờ> <số phút> <số người> <người đặt>`. Không thấy phòng thì lỗi `Không có phòng <chữ đã gõ, bỏ khoảng trắng hai đầu>`. Sau đó gọi `checkSlot`. Số người lớn hơn số chỗ thì lỗi `Phòng <mã> <tên> chỉ có <số chỗ> chỗ`.
4. Khi hợp lệ, `cmdBook` tạo mã mới bằng số lớn nhất đang có cộng 1, đủ 3 chữ số. Thêm `{ code, room, date, start, minutes, people, booked_by }` vào cuối danh sách, trong đó `booked_by` là các chữ sau số người nối bằng một dấu cách. Ghi bằng `writeData`. In `Đã đặt <mã>: <mã phòng> <tên phòng>, <dd/mm/yyyy> <bắt đầu>-<kết thúc>, <số người> người`.
5. Chưa kiểm trùng lịch: phần đó làm ở Task 3.
6. Chạy các lệnh kiểm dưới đây.
7. Dừng để mình đọc `git diff` và `git status --short`; không commit.

Run: `node scripts/try.js book R302 2026-12-21 10:30 60 5 Hà`
Expected: `Đã đặt D010: R302 Mai, 21/12/2026 10:30-11:30, 5 người` / `mã thoát 0` (tiêu chí 5)

Run: `node scripts/try.js book r303 2026-12-22 08:00 30 12 Nguyễn Văn An + schedule 2026-12-22`
Expected: `$ node src/app.js book r303 2026-12-22 08:00 30 12 Nguyễn Văn An` / `Đã đặt D010: R303 Đào, 22/12/2026 08:00-08:30, 12 người` / `mã thoát 0` / `$ node src/app.js schedule 2026-12-22` / `D010 | R303 Đào | 08:00-08:30 | Nguyễn Văn An | 12 người` / `D007 | R303 Đào | 10:00-11:30 | Quân | 12 người` / `mã thoát 0`

Run: `node scripts/try.js book R301 2026-12-21 08:00 60 5 An`
Expected: `Phòng R301 Sen chỉ có 4 chỗ` / `mã thoát 1` (tiêu chí 7)

Run: `node scripts/try.js book R302 2026-12-19 09:00 60 3 An`
Expected: `Phòng chỉ mở thứ Hai đến thứ Sáu` / `mã thoát 1` (tiêu chí 8)

Run: `node scripts/try.js book R301 2026-12-22 09:00`
Expected: `Cách dùng: node src/app.js book <mã phòng> <ngày> <giờ> <số phút> <số người> <người đặt>` / `mã thoát 1`

Run: `node scripts/try.js book R399 2026-12-22 09:00 60 2 Hà`
Expected: `Không có phòng R399` / `mã thoát 1`

Run: `node scripts/try.js book R301 2026-12-22 09:15 60 2 Hà`
Expected: `Giờ không hợp lệ: 09:15 (cần HH:MM, phút 00 hoặc 30)` / `mã thoát 1`

Run: `node scripts/try.js book R301 2026-12-22 09:00 45 2 Hà`
Expected: `Số phút không hợp lệ: 45 (bội của 30, từ 30 đến 240)` / `mã thoát 1`

Run: `node scripts/try.js book R301 2026-12-22 09:00 60 0 Hà`
Expected: `Số người không hợp lệ: 0` / `mã thoát 1`

Run: `node scripts/try.js book R301 2026-12-17 15:00 60 2 Hà`
Expected: `Không đặt được ngày đã qua: 17/12/2026` / `mã thoát 1`

Run: `node scripts/try.js book R303 2026-12-22 17:30 60 4 Hà`
Expected: `Ngoài giờ mở cửa 08:00-18:00` / `mã thoát 1`

Run: `node scripts/try.js book R303 2026-12-22 17:00 60 4 Hà`
Expected: `Đã đặt D010: R303 Đào, 22/12/2026 17:00-18:00, 4 người` / `mã thoát 0` (kết thúc đúng 18:00 vẫn đặt được)

Run: `npm test`
Expected: `# pass 16` và `# fail 4` (còn trượt: ca "book: trùng lịch" và 3 ca cancel)

### Task 3: kiểm trùng lịch khi đặt phòng

**Files:**
- Modify: `src/app.js`

**Interfaces:**
- Consumes: Task 2 (`cmdBook`, `checkSlot`), Task 1 (`toMinutes`).
- Produces: `findConflict(bookings, room, date, startMin, endMin)` (trả lịch cùng phòng, cùng ngày có `start < endMin` và `end > startMin`, chọn lịch bắt đầu sớm nhất; không có thì `null`; sát nhau không tính trùng); `cmdBook(args)` bản cập nhật, gọi `findConflict` sau bước kiểm sức chứa và trước khi ghi (Task 4, Task 5 dùng bản này).

Các bước:
1. Viết `findConflict`.
2. Trong `cmdBook`, sau bước quá số chỗ và trước khi ghi, gọi `findConflict`. Có lịch trùng thì lỗi `Trùng lịch <mã đặt> (<bắt đầu>-<kết thúc>) của <người đặt>`.
3. Chạy các lệnh kiểm dưới đây.
4. Dừng để mình đọc `git diff` và `git status --short`; không commit.

Run: `node scripts/try.js book r301 2026-12-21 09:30 60 3 Nguyễn Văn An`
Expected: `Trùng lịch D004 (09:00-10:00) của Khánh` / `mã thoát 1` (tiêu chí 6: chồng cả D004 và D008, báo lịch bắt đầu sớm nhất)

Run: `node scripts/try.js book R302 2026-12-21 09:00 60 3 Hà`
Expected: `Trùng lịch D005 (09:30-10:30) của Vy` / `mã thoát 1`

Run: `node scripts/try.js book R302 2026-12-21 08:30 60 2 Hà`
Expected: `Đã đặt D010: R302 Mai, 21/12/2026 08:30-09:30, 2 người` / `mã thoát 0` (kết thúc 09:30 sát D005, không trùng)

Run: `node scripts/try.js book R302 2026-12-21 10:30 60 5 Hà`
Expected: `Đã đặt D010: R302 Mai, 21/12/2026 10:30-11:30, 5 người` / `mã thoát 0` (tiêu chí 5: bắt đầu 10:30 sát D005)

Run: `npm test`
Expected: `# pass 17` và `# fail 3` (còn trượt: 3 ca cancel)

### Task 4: lệnh `cancel`

**Files:**
- Modify: `src/app.js`

**Interfaces:**
- Consumes: Task 3 (`cmdBook` đã kiểm trùng lịch, dùng trong lệnh nối để thử), Task 1 (`COMMANDS`).
- Produces: `cmdCancel(args)`, mục `cancel` trong `COMMANDS`.

Các bước:
1. Viết `cmdCancel`. Không có tham số thì lỗi `Cách dùng: node src/app.js cancel <mã đặt>`. Tìm mã đặt đã bỏ khoảng trắng hai đầu, không phân biệt hoa thường. Không thấy thì lỗi `Không có lịch đặt <chữ đã gõ, bỏ khoảng trắng hai đầu>`.
2. Nếu `date < today()` thì lỗi `Không hủy được lịch đã qua: <mã trong dữ liệu>`. Ngày hôm nay vẫn hủy được.
3. Khi hợp lệ, bỏ lịch khỏi danh sách, ghi bằng `writeData`, in `Đã hủy <mã>`.
4. Chạy các lệnh kiểm dưới đây.
5. Dừng để mình đọc `git diff` và `git status --short`; không commit.

Run: `node scripts/try.js cancel D005 + schedule 2026-12-21`
Expected: `$ node src/app.js cancel D005` / `Đã hủy D005` / `mã thoát 0` / `$ node src/app.js schedule 2026-12-21` / `D004 | R301 Sen | 09:00-10:00 | Khánh | 4 người` / `D008 | R301 Sen | 10:00-10:30 | Long | 2 người` / `D006 | R302 Mai | 13:00-13:30 | Thảo | 2 người` / `mã thoát 0` (tiêu chí 9)

Run: `node scripts/try.js cancel D099`
Expected: `Không có lịch đặt D099` / `mã thoát 1` (tiêu chí 10)

Run: `node scripts/try.js cancel D001`
Expected: `Không hủy được lịch đã qua: D001` / `mã thoát 1` (tiêu chí 11)

Run: `node scripts/try.js cancel d002`
Expected: `Đã hủy D002` / `mã thoát 0` (mã viết thường; lịch của hôm nay vẫn hủy được)

Run: `node scripts/try.js cancel`
Expected: `Cách dùng: node src/app.js cancel <mã đặt>` / `mã thoát 1`

Run: `node scripts/try.js cancel D005 + book R302 2026-12-21 09:30 60 5 Hà`
Expected: `$ node src/app.js cancel D005` / `Đã hủy D005` / `mã thoát 0` / `$ node src/app.js book R302 2026-12-21 09:30 60 5 Hà` / `Đã đặt D010: R302 Mai, 21/12/2026 09:30-10:30, 5 người` / `mã thoát 0` (hủy xong thì khung giờ trống lại; mã mới vẫn theo số lớn nhất D009)

Run: `npm test`
Expected: `# pass 20` và `# fail 0`

### Task 5: lệnh mới `available`

**Files:**
- Modify: `src/app.js`

**Interfaces:**
- Consumes: Task 2 (`checkSlot`), Task 3 (`findConflict`), Task 1 (`COMMANDS`, `toMinutes`, `toTime`); `readData`, `formatDate` (có sẵn).
- Produces: `cmdAvailable(args)`, mục `available` trong `COMMANDS`, dòng `node src/app.js available <ngày> <giờ> <số phút> [số người]` trong `USAGE`.

Các bước:
1. Thêm vào `USAGE`, sau dòng `cancel`, dòng `  node src/app.js available <ngày> <giờ> <số phút> [số người]` cùng lề với các dòng trên, kèm mô tả `phòng còn trống`.
2. Viết `cmdAvailable`. Số tham số khác 3 và 4 thì lỗi `Cách dùng: node src/app.js available <ngày> <giờ> <số phút> [số người]`. Gọi `checkSlot(date, start, minutes, people)`, trong đó `people` là `args[3]` (có thể `undefined`), có lỗi thì trả lỗi đó.
3. Lọc `rooms` theo thứ tự trong dữ liệu. Giữ phòng thỏa hai điều: (không ghi số người hoặc `seats >= số người`) và `findConflict` trả `null`. Mỗi phòng giữ lại in một dòng `<mã> | <tên> | <số chỗ> chỗ`.
4. Không còn phòng nào thì in `Không còn phòng trống <dd/mm/yyyy> <bắt đầu>-<kết thúc>`, mã thoát 0.
5. Không gọi `writeData` trong lệnh này.
6. Chạy các lệnh kiểm dưới đây.
7. Dừng để mình đọc `git diff` và `git status --short`; không commit.

Run: `node scripts/try.js available 2026-12-21 09:30 60`
Expected: `R303 | Đào | 12 chỗ` / `mã thoát 0` (tiêu chí 12)

Run: `node scripts/try.js available 2026-12-21 10:30 60`
Expected: `R301 | Sen | 4 chỗ` / `R302 | Mai | 8 chỗ` / `R303 | Đào | 12 chỗ` / `mã thoát 0` (tiêu chí 13)

Run: `node scripts/try.js available 2026-12-21 14:00 60 5`
Expected: `R302 | Mai | 8 chỗ` / `R303 | Đào | 12 chỗ` / `mã thoát 0` (tiêu chí 14)

Run: `node scripts/try.js available 2026-12-22 10:00 60 13`
Expected: `Không còn phòng trống 22/12/2026 10:00-11:00` / `mã thoát 0` (tiêu chí 15)

Run: `node scripts/try.js book R303 2026-12-21 09:30 60 10 Quân + available 2026-12-21 09:30 60`
Expected: `$ node src/app.js book R303 2026-12-21 09:30 60 10 Quân` / `Đã đặt D010: R303 Đào, 21/12/2026 09:30-10:30, 10 người` / `mã thoát 0` / `$ node src/app.js available 2026-12-21 09:30 60` / `Không còn phòng trống 21/12/2026 09:30-10:30` / `mã thoát 0` (tiêu chí 16)

Run: `node scripts/try.js available 2026-12-21 17:00 60`
Expected: `R301 | Sen | 4 chỗ` / `R302 | Mai | 8 chỗ` / `R303 | Đào | 12 chỗ` / `mã thoát 0` (tiêu chí 17)

Run: `node scripts/try.js available 2026-12-18 09:00 60`
Expected: `R301 | Sen | 4 chỗ` / `R303 | Đào | 12 chỗ` / `mã thoát 0` (tiêu chí 18)

Run: `node scripts/try.js available 2026-12-21 09:30 60 + schedule 2026-12-21`
Expected: `$ node src/app.js available 2026-12-21 09:30 60` / `R303 | Đào | 12 chỗ` / `mã thoát 0` / `$ node src/app.js schedule 2026-12-21` / `D004 | R301 Sen | 09:00-10:00 | Khánh | 4 người` / `D005 | R302 Mai | 09:30-10:30 | Vy | 5 người` / `D008 | R301 Sen | 10:00-10:30 | Long | 2 người` / `D006 | R302 Mai | 13:00-13:30 | Thảo | 2 người` / `mã thoát 0` (tiêu chí 19)

Run: `node scripts/try.js available 2026-12-21`
Expected: `Cách dùng: node src/app.js available <ngày> <giờ> <số phút> [số người]` / `mã thoát 1` (tiêu chí 20)

Run: `node scripts/try.js available 2026-13-01 09:00 60`
Expected: `Ngày không hợp lệ: 2026-13-01` / `mã thoát 1` (tiêu chí 21)

Run: `node scripts/try.js available 2026-12-21 09:15 60`
Expected: `Giờ không hợp lệ: 09:15 (cần HH:MM, phút 00 hoặc 30)` / `mã thoát 1` (tiêu chí 22)

Run: `node scripts/try.js available 2026-12-21 09:00 45`
Expected: `Số phút không hợp lệ: 45 (bội của 30, từ 30 đến 240)` / `mã thoát 1` (tiêu chí 23)

Run: `node scripts/try.js available 2026-12-21 09:00 60 0`
Expected: `Số người không hợp lệ: 0` / `mã thoát 1` (tiêu chí 24)

Run: `node scripts/try.js available 2026-12-17 09:00 60`
Expected: `Không đặt được ngày đã qua: 17/12/2026` / `mã thoát 1` (tiêu chí 25)

Run: `node scripts/try.js available 2026-12-19 09:00 60`
Expected: `Phòng chỉ mở thứ Hai đến thứ Sáu` / `mã thoát 1` (tiêu chí 26)

Run: `node scripts/try.js available 2026-12-21 17:30 60`
Expected: `Ngoài giờ mở cửa 08:00-18:00` / `mã thoát 1` (tiêu chí 27)

Run: `node scripts/try.js help`
Expected: `Cách dùng:` / `node src/app.js available <ngày> <giờ> <số phút> [số người]` / `mã thoát 1` (tiêu chí 28)

Run: `node scripts/try.js available 2026-12-21 09:00 60 5 extra`
Expected: `Cách dùng: node src/app.js available <ngày> <giờ> <số phút> [số người]` / `mã thoát 1` (tiêu chí 29)

Run: `node scripts/try.js available 2026-02-30 09:15 45 0`
Expected: `Ngày không hợp lệ: 2026-02-30` / `mã thoát 1` (tiêu chí 30)

Run: `npm test`
Expected: `# pass 20` và `# fail 0`
