// Âm lịch Việt Nam (múi giờ 7), theo thuật toán thiên văn của Hồ Ngọc Đức.
{
const PI = Math.PI, INT = Math.floor, TZ = 7;
const jdn = (d, m, y) => {
  const a = INT((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
  return d + INT((153 * mm + 2) / 5) + 365 * yy + INT(yy / 4) - INT(yy / 100) + INT(yy / 400) - 32045;
};
const newMoon = k => {
  const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = PI / 180;
  let j = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  j += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const P = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let c = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  c += -0.4068 * Math.sin(P * dr) + 0.0161 * Math.sin(dr * 2 * P) - 0.0004 * Math.sin(dr * 3 * P);
  c += 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + P)) - 0.0074 * Math.sin(dr * (M - P));
  c += 0.0004 * Math.sin(dr * (2 * F + M)) - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + P));
  c += 0.0010 * Math.sin(dr * (2 * F - P)) + 0.0005 * Math.sin(dr * (2 * P + M));
  const dt = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
                     : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return INT(j + c - dt + 0.5 + TZ / 24);
};
const sunLong = j => {
  const T = (j - 2451545.5 - TZ / 24) / 36525, T2 = T * T, dr = PI / 180;
  const M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let L = L0 + (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M)
        + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.000290 * Math.sin(dr * 3 * M);
  L = L * dr; L -= PI * 2 * INT(L / (PI * 2));
  return INT(L / PI * 6);
};
const month11 = y => {
  const k = INT((jdn(31, 12, y) - 2415021) / 29.530588853), n = newMoon(k);
  return sunLong(n) >= 9 ? newMoon(k - 1) : n;
};
const leapOffset = a11 => {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last, i = 1, arc = sunLong(newMoon(k + i));
  do { last = arc; i++; arc = sunLong(newMoon(k + i)); } while (arc !== last && i < 14);
  return i - 1;
};
// Trả về { day, month, year, leap, length }: length là số ngày của tháng âm (29 hoặc 30).
globalThis.lunar = (d, m, y) => {
  const day = jdn(d, m, y), k = INT((day - 2415021.076998695) / 29.530588853);
  let i = k + 1, start = newMoon(i);
  if (start > day) start = newMoon(--i);
  let a11 = month11(y), b11 = a11, year;
  if (a11 >= start) { year = y; a11 = month11(y - 1); } else { year = y + 1; b11 = month11(y + 1); }
  const diff = INT((start - a11) / 29);
  let leap = false, month = diff + 11;
  if (b11 - a11 > 365) {
    const l = leapOffset(a11);
    if (diff >= l) { month = diff + 10; leap = diff === l; }
  }
  if (month > 12) month -= 12;
  if (month >= 11 && diff < 4) year--;
  return { day: day - start + 1, month, year, leap, length: newMoon(i + 1) - start };
};
}
