// Pure time maths for the நாழிகை clock. No DOM in here.
// 1 day = 60 நாழிகை, 1 நாழிகை = 24 நிமிடம், 1 நிமிடம் = 60 நொடி (ordinary minutes and seconds).
// Traditional subdivision: 1 நாழிகை = 60 விநாடி, so 1 விநாடி = 24 நொடி.
export const NAZHIGAI_MS = 24 * 60 * 1000;
const HOUR = 3600000;
const DAY_MS = 24 * HOUR;

// The six சிறுபொழுது: three by day, three by night.
export const POZHUTHU = ['காலை', 'நண்பகல்', 'எற்பாடு', 'மாலை', 'யாமம்', 'வைகறை'];

// Eight ஜாமம்: four by day, then four by night.
export const JAAMAM = ['பகல்', 'இரவு'].flatMap((half) =>
  ['முதல்', 'இரண்டாம்', 'மூன்றாம்', 'நான்காம்'].map((nth) => `${half} ${nth} ஜாமம்`));

export const WEEKDAYS = ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'];

/** Most recent 6:00 AM local time at or before `now`. */
export function fixedStart(now) {
  const s = new Date(now);
  s.setHours(6, 0, 0, 0);
  if (s > now) s.setDate(s.getDate() - 1);
  return s;
}

/** Sunrise and sunset for solar day `n` (days since J2000), or null when the sun doesn't rise or set. */
function sunForDay(n, lat, lng) {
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
  const half = Math.acos(cosH) / (2 * Math.PI);
  // Whole minutes, so நொடி on the dial stays in step with an ordinary clock.
  const at = (j) => new Date(Math.floor((2451545 + transit + j - 2440587.5) * 1440) * 60000);
  return { sunrise: at(-half), sunset: at(half) };
}

/** The sunrise-to-sunrise day that contains `now`, or null in polar day or night. */
export function solarDay(now, lat, lng) {
  const n = Math.round(now.getTime() / DAY_MS + 2440587.5 - 2451545);
  for (let d = n + 1; d >= n - 2; d--) {
    const sun = sunForDay(d, lat, lng);
    if (!sun || sun.sunrise > now) continue;
    const next = sunForDay(d + 1, lat, lng);
    return next && next.sunrise > now ? { ...sun, next: next.sunrise } : null;
  }
  return null;
}

export const EVEN_BOUNDS = [0, 7.5, 15, 22.5, 30, 37.5, 45, 52.5, 60];

/** After sunset and before the next sunrise at `place`. Where the sun does not set or rise, 6 PM to 6 AM. */
export function isNight(now, place) {
  const solar = solarDay(now, place.lat, place.lng);
  return solar ? now >= solar.sunset : now.getHours() < 6 || now.getHours() >= 18;
}

/**
 * The நாழிகை day around `now`.
 *   bounds  where each ஜாமம் begins, in நாழிகை, plus the end of the day
 *   solar   that day's real sunrise and sunset at `place`, or null
 *   until   when to work the day out again
 * Counting from sunrise, day and night ஜாமம் are quarters of the real day and the real night.
 */
export function dayAround(now, mode, place) {
  if (mode === 'sunrise') {
    const solar = solarDay(now, place.lat, place.lng);
    if (solar) {
      const start = solar.sunrise;
      const set = (solar.sunset - start) / NAZHIGAI_MS;
      const bounds = EVEN_BOUNDS.map((_, i) => (i <= 4 ? (set * i) / 4 : set + ((60 - set) * (i - 4)) / 4));
      return { start, solar, bounds, until: solar.next };
    }
  }
  const start = fixedStart(now);
  const until = new Date(start);
  until.setDate(until.getDate() + 1);
  const solar = solarDay(new Date(start.getTime() + 6 * HOUR), place.lat, place.lng);
  return { start, solar, bounds: EVEN_BOUNDS, until };
}

/** Position within the day that began at `start`. */
export function nazhigaiAt(now, start, bounds = EVEN_BOUNDS) {
  // Sunrise to sunrise can run a minute or two over 24 h; hold the last நாழிகை and நிமிடம்.
  const ms = Math.min(Math.max(now - start, 0), DAY_MS - 1);
  const total = ms / NAZHIGAI_MS;
  const nazhigai = Math.floor(total);
  const minuteTotal = (total - nazhigai) * 24;
  const sunset = bounds[4];
  const third = total < sunset
    ? Math.floor((total / sunset) * 3)
    : 3 + Math.floor(((total - sunset) / (60 - sunset)) * 3);
  return {
    total, nazhigai, minuteTotal,
    minute: Math.floor(ms / 60000) % 24,
    vinadi: Math.floor(ms / 24000) % 60,
    second: Math.floor(Math.max(now - start, 0) / 1000) % 60,
    pozhuthu: POZHUTHU[third],
    jaamam: bounds.findLastIndex((b) => b <= total),
    isNight: total >= sunset,
  };
}

/** Weekday of the day that began at this sunrise, by the sun at that longitude. 0 = Sunday. */
export const weekdayAt = (sunrise, lng) => new Date(sunrise.getTime() + (lng / 15) * HOUR).getUTCDay();

// Daytime split into 8 equal parts from sunrise; which part (1–8) by weekday, Sunday first.
const KAALAM = [
  ['rahu', 'ராகு காலம்', [8, 2, 7, 5, 6, 4, 3]],
  ['yama', 'எமகண்டம்', [5, 4, 3, 2, 1, 7, 6]],
  ['kuligai', 'குளிகை', [7, 6, 5, 4, 3, 2, 1]],
];
export function kaalams({ sunrise, sunset }, lng) {
  const wd = weekdayAt(sunrise, lng), part = (sunset - sunrise) / 8;
  return KAALAM.map(([key, name, parts]) => ({
    key, name,
    start: new Date(sunrise.getTime() + (parts[wd] - 1) * part),
    end: new Date(sunrise.getTime() + parts[wd] * part),
  }));
}

export const tamilDigits = (n) =>
  String(n).replace(/\d/g, (d) => String.fromCharCode(0x0be6 + Number(d)));
