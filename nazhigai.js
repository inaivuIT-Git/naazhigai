// Pure time maths for the நாழிகை clock. No DOM in here.
// 1 day = 60 நாழிகை, 1 நாழிகை = 24 நிமிடம், 1 நிமிடம் = 60 நொடி (ordinary minutes and seconds).
// Traditional subdivision: 1 நாழிகை = 60 விநாடி, so 1 விநாடி = 24 நொடி.
export const NAZHIGAI_MS = 24 * 60 * 1000;
const DAY_MS = 60 * NAZHIGAI_MS;

// The six சிறுபொழுது, 10 நாழிகை each, counted from sunrise.
export const POZHUTHU = ['காலை', 'நண்பகல்', 'எற்பாடு', 'மாலை', 'யாமம்', 'வைகறை'];

// Eight ஜாமம் of 7.5 நாழிகை (3 hours): four by day, then four by night.
export const JAAMAM_NAZHIGAI = 7.5;
export const JAAMAM = ['பகல்', 'இரவு'].flatMap((half) =>
  ['முதல்', 'இரண்டாம்', 'மூன்றாம்', 'நான்காம்'].map((nth) => `${half} ${nth} ஜாமம்`));

/** Most recent 6:00 AM local time at or before `now`. */
export function fixedStart(now) {
  const s = new Date(now);
  s.setHours(6, 0, 0, 0);
  if (s > now) s.setDate(s.getDate() - 1);
  return s;
}

/** Sunrise for solar day `n` (days since J2000), or null when the sun doesn't rise. */
function sunriseForDay(n, lat, lng) {
  const rad = Math.PI / 180;
  const noon = n + 0.0009 - lng / 360;
  const M = (357.5291 + 0.98560028 * noon) * rad;
  const C = 1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M);
  const L = M + (C + 180 + 102.9372) * rad;
  const transit = noon + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const dec = Math.asin(Math.sin(L) * Math.sin(23.44 * rad));
  const cosH = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) /
    (Math.cos(lat * rad) * Math.cos(dec));
  if (Math.abs(cosH) > 1) return null;
  const jd = 2451545 + transit - Math.acos(cosH) / (2 * Math.PI);
  // Whole minute, so நொடி on the dial stays in step with an ordinary clock.
  return new Date(Math.floor((jd - 2440587.5) * 1440) * 60000);
}

/** Most recent sunrise at or before `now`, or null in polar day/night. */
export function sunriseStart(now, lat, lng) {
  const n = Math.round(now.getTime() / 86400000 + 2440587.5 - 2451545);
  for (let d = n + 1; d >= n - 2; d--) {
    const s = sunriseForDay(d, lat, lng);
    if (s && s <= now) return now - s < DAY_MS + 3600000 ? s : null;
  }
  return null;
}

/** Position within the day that began at `start`. */
export function nazhigaiAt(now, start) {
  // Sunrise to sunrise can run a minute or two over 24 h; hold the last நாழிகை and நிமிடம்.
  const ms = Math.min(Math.max(now - start, 0), DAY_MS - 1);
  const total = ms / NAZHIGAI_MS;
  const nazhigai = Math.floor(total);
  const minuteTotal = (total - nazhigai) * 24;
  return {
    total, nazhigai, minuteTotal,
    minute: Math.floor(ms / 60000) % 24,
    vinadi: Math.floor(ms / 24000) % 60,
    second: Math.floor(Math.max(now - start, 0) / 1000) % 60,
    pozhuthu: POZHUTHU[Math.floor(nazhigai / 10)],
    jaamam: Math.floor(total / JAAMAM_NAZHIGAI),
    isNight: nazhigai >= 30,
  };
}

export const tamilDigits = (n) =>
  String(n).replace(/\d/g, (d) => String.fromCharCode(0x0be6 + Number(d)));
