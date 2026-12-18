// Đặt lịch phòng họp tầng 3. Chạy: node src/app.js <lệnh> [tham số]
// Hợp đồng các lệnh (kết quả in ra, câu lỗi, mã thoát): docs/contract.md.
const { readData, writeData } = require('./store');
const { today, isDate, formatDate, weekday } = require('./dates');

const USAGE = [
  'Cách dùng:',
  '  node src/app.js rooms                                                           danh sách phòng',
  '  node src/app.js schedule [YYYY-MM-DD]                                           lịch đặt của một ngày',
  '  node src/app.js book <mã phòng> <ngày> <giờ> <số phút> <số người> <người đặt>   đặt phòng',
  '  node src/app.js cancel <mã đặt>                                                 hủy một lịch đặt',
  '  node src/app.js available <ngày> <giờ> <số phút> [số người]                     phòng còn trống',
];

// '10:30' -> 630 (số phút từ 00:00)
function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// 630 -> '10:30'
function toTime(m) {
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}

function cmdRooms() {
  return { code: 0, lines: readData('rooms').map(r => `${r.code} | ${r.name} | ${r.seats} chỗ`) };
}

function cmdSchedule(args) {
  const date = args[0] === undefined ? today() : args[0];
  if (!isDate(date)) return { code: 1, errors: [`Ngày không hợp lệ: ${date}`] };
  const rooms = readData('rooms');
  const list = readData('bookings')
    .filter(b => b.date === date)
    .sort((a, b) => a.start.localeCompare(b.start) || a.room.localeCompare(b.room));
  if (!list.length) return { code: 0, lines: [`Ngày ${formatDate(date)} không có lịch đặt`] };
  return {
    code: 0,
    lines: list.map(b => {
      const room = rooms.find(r => r.code === b.room);
      const end = toTime(toMinutes(b.start) + b.minutes);
      return `${b.code} | ${b.room} ${room.name} | ${b.start}-${end} | ${b.booked_by} | ${b.people} người`;
    }),
  };
}

// Kiểm một khung giờ theo quy định tầng 3, đúng thứ tự của hợp đồng (book lỗi 3-9).
// Trả câu lỗi đầu tiên gặp, hoặc null nếu hợp lệ. people là undefined thì bỏ qua bước số người.
function checkSlot(date, start, minutes, people) {
  if (!isDate(date)) return `Ngày không hợp lệ: ${date}`;
  if (!/^([01]\d|2[0-3]):(00|30)$/.test(start)) return `Giờ không hợp lệ: ${start} (cần HH:MM, phút 00 hoặc 30)`;
  const n = Number(minutes);
  if (!/^\d+$/.test(minutes) || n % 30 !== 0 || n < 30 || n > 240) {
    return `Số phút không hợp lệ: ${minutes} (bội của 30, từ 30 đến 240)`;
  }
  if (people !== undefined && (!/^\d+$/.test(people) || Number(people) < 1)) return `Số người không hợp lệ: ${people}`;
  if (date < today()) return `Không đặt được ngày đã qua: ${formatDate(date)}`;
  if (['T7', 'CN'].includes(weekday(date))) return 'Phòng chỉ mở thứ Hai đến thứ Sáu';
  const from = toMinutes(start);
  if (from < 8 * 60 || from + n > 18 * 60) return 'Ngoài giờ mở cửa 08:00-18:00';
  return null;
}

// Mã phòng gõ vào: bỏ khoảng trắng hai đầu, không phân biệt hoa thường.
function findRoom(rooms, input) {
  return rooms.find(r => r.code === input.trim().toUpperCase());
}

// Lịch cùng phòng, cùng ngày chồng lên khoảng [startMin, endMin), lịch bắt đầu sớm nhất; không có thì null.
// Khoảng nửa mở: kết thúc 10:30 và bắt đầu 10:30 là sát nhau, không tính trùng.
function findConflict(bookings, room, date, startMin, endMin) {
  return bookings
    .filter(b => b.room === room && b.date === date)
    .filter(b => toMinutes(b.start) < endMin && toMinutes(b.start) + b.minutes > startMin)
    .sort((a, b) => a.start.localeCompare(b.start))[0] || null;
}

function cmdBook(args) {
  if (args.length < 6) {
    return { code: 1, errors: ['Cách dùng: node src/app.js book <mã phòng> <ngày> <giờ> <số phút> <số người> <người đặt>'] };
  }
  const [roomInput, date, start, minutes, people, ...name] = args;
  const room = findRoom(readData('rooms'), roomInput);
  if (!room) return { code: 1, errors: [`Không có phòng ${roomInput.trim()}`] };
  const error = checkSlot(date, start, minutes, people);
  if (error) return { code: 1, errors: [error] };
  if (Number(people) > room.seats) return { code: 1, errors: [`Phòng ${room.code} ${room.name} chỉ có ${room.seats} chỗ`] };

  const bookings = readData('bookings');
  const from = toMinutes(start);
  const conflict = findConflict(bookings, room.code, date, from, from + Number(minutes));
  if (conflict) {
    const end = toTime(toMinutes(conflict.start) + conflict.minutes);
    return { code: 1, errors: [`Trùng lịch ${conflict.code} (${conflict.start}-${end}) của ${conflict.booked_by}`] };
  }
  const next = Math.max(0, ...bookings.map(b => Number(b.code.slice(1)))) + 1;
  const booking = {
    code: 'D' + String(next).padStart(3, '0'), room: room.code, date, start,
    minutes: Number(minutes), people: Number(people), booked_by: name.join(' '),
  };
  bookings.push(booking);
  writeData('bookings', bookings);
  const end = toTime(toMinutes(start) + booking.minutes);
  return { code: 0, lines: [`Đã đặt ${booking.code}: ${room.code} ${room.name}, ${formatDate(date)} ${start}-${end}, ${booking.people} người`] };
}

function cmdCancel(args) {
  if (args.length < 1) return { code: 1, errors: ['Cách dùng: node src/app.js cancel <mã đặt>'] };
  const input = args[0].trim();
  const bookings = readData('bookings');
  const booking = bookings.find(b => b.code === input.toUpperCase());
  if (!booking) return { code: 1, errors: [`Không có lịch đặt ${input}`] };
  if (booking.date < today()) return { code: 1, errors: [`Không hủy được lịch đã qua: ${booking.code}`] };
  writeData('bookings', bookings.filter(b => b !== booking));
  return { code: 0, lines: [`Đã hủy ${booking.code}`] };
}

// Tra phòng còn trống cho một khung giờ, chỉ đọc dữ liệu (không ghi).
function cmdAvailable(args) {
  if (args.length < 3 || args.length > 4) {
    return { code: 1, errors: ['Cách dùng: node src/app.js available <ngày> <giờ> <số phút> [số người]'] };
  }
  const [date, start, minutes, people] = args;
  const error = checkSlot(date, start, minutes, people);
  if (error) return { code: 1, errors: [error] };
  const from = toMinutes(start);
  const to = from + Number(minutes);
  const bookings = readData('bookings');
  const free = readData('rooms').filter(r =>
    (people === undefined || r.seats >= Number(people)) && !findConflict(bookings, r.code, date, from, to));
  if (!free.length) return { code: 0, lines: [`Không còn phòng trống ${formatDate(date)} ${start}-${toTime(to)}`] };
  return { code: 0, lines: free.map(r => `${r.code} | ${r.name} | ${r.seats} chỗ`) };
}

// Tên lệnh -> hàm lệnh. Mỗi hàm nhận các chữ sau tên lệnh, trả cùng dạng với run.
const COMMANDS = { rooms: cmdRooms, schedule: cmdSchedule, book: cmdBook, cancel: cmdCancel, available: cmdAvailable };

// Chạy một lệnh. params: mảng chữ sau "node src/app.js", ví dụ ['schedule', '2026-12-21'].
// Trả { code: mã thoát, lines: các dòng in ra màn hình (console.log), errors: các dòng báo lỗi (console.error) }.
// Lệnh không có (hoặc không gõ lệnh): trả cách dùng, mã thoát 1.
function run(params) {
  const command = Object.hasOwn(COMMANDS, params[0]) ? COMMANDS[params[0]] : null;
  if (!command) return { code: 1, errors: USAGE };
  return command(params.slice(1));
}

if (require.main === module) {
  const result = run(process.argv.slice(2));
  if (result.lines) console.log(result.lines.join('\n'));
  if (result.errors) console.error(result.errors.join('\n'));
  process.exitCode = result.code;
}

module.exports = { run, USAGE };
