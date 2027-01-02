// Tamil month and day, திதி and நட்சத்திரம். Thirukanitha (computed) method with Lahiri ayanamsa,
// the same method as the Muttram app. Vakya calendars can differ by a day for some thithis and stars.
import { solarDay } from './nazhigai.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;
export const MONTHS = ['சித்திரை', 'வைகாசி', 'ஆனி', 'ஆடி', 'ஆவணி', 'புரட்டாசி', 'ஐப்பசி', 'கார்த்திகை', 'மார்கழி', 'தை', 'மாசி', 'பங்குனி'];
const THITHI = ['பிரதமை', 'துவிதியை', 'திருதியை', 'சதுர்த்தி', 'பஞ்சமி', 'சஷ்டி', 'சப்தமி', 'அஷ்டமி', 'நவமி', 'தசமி', 'ஏகாதசி', 'துவாதசி', 'திரயோதசி', 'சதுர்த்தசி'];
export const STARS = ['அசுவினி', 'பரணி', 'கார்த்திகை', 'ரோகிணி', 'மிருகசீரிடம்', 'திருவாதிரை', 'புனர்பூசம்', 'பூசம்', 'ஆயில்யம்', 'மகம்', 'பூரம்', 'உத்திரம்', 'அஸ்தம்', 'சித்திரை', 'சுவாதி', 'விசாகம்', 'அனுஷம்', 'கேட்டை', 'மூலம்', 'பூராடம்', 'உத்திராடம்', 'திருவோணம்', 'அவிட்டம்', 'சதயம்', 'பூரட்டாதி', 'உத்திரட்டாதி', 'ரேவதி'];

// The astronomy library is the largest file here, so it loads on its own, after the clock is up.
// Browsers get it as a global; Node (the tests) gets it as the module's default export.
const lib = await import('./vendor/astronomy.min.js');
export const A = globalThis.Astronomy ?? lib.default;

export const norm = (x) => ((x % 360) + 360) % 360;
const diff = (a, b) => norm(a - b + 180) - 180;
/** Lahiri ayanamsa; linear precession is accurate to arcseconds this century. */
export const ayanamsa = (d) => 23.85709 + ((d - Date.UTC(2000, 0, 1, 12)) / (365.25 * DAY)) * 0.0139697;
const sun = (d) => A.SunPosition(d).elon;
const moon = (d) => A.EclipticGeoMoon(d).lon;
const sunSidereal = (d) => norm(sun(d) - ayanamsa(d));
const moonSidereal = (d) => norm(moon(d) - ayanamsa(d));
const elongation = (d) => norm(moon(d) - sun(d));

/** Finds when f crosses zero (from negative to positive) between lo and hi. */
function bisect(f, lo, hi) {
  let a = lo.getTime(), b = hi.getTime();
  while (b - a > 1000) {
    const m = (a + b) / 2;
    if (f(new Date(m)) < 0) a = m; else b = m;
  }
  return new Date(b);
}

export const thithiNo = (d) => Math.floor(elongation(d) / 12) + 1;
/** 1–30: 15 = பௌர்ணமி, 30 = அமாவாசை. */
export function thithiAt(now) {
  const n = thithiNo(now);
  const until = bisect((d) => diff(elongation(d), (n * 12) % 360), now, new Date(now.getTime() + 30 * HOUR));
  const name = n === 15 ? 'பௌர்ணமி' : n === 30 ? 'அமாவாசை'
    : `${n > 15 ? 'தேய்பிறை' : 'வளர்பிறை'} ${THITHI[(n - 1) % 15]}`;
  return { n, name, until };
}

/** 0–26 from அசுவினி. */
export function starAt(now) {
  const n = Math.floor(moonSidereal(now) / (360 / 27));
  const until = bisect((d) => diff(moonSidereal(d), norm((n + 1) * (360 / 27))), now, new Date(now.getTime() + 30 * HOUR));
  return { n, name: STARS[n], until };
}

/** When the Sun last entered `month`'s sign, looking back from `by`. */
export const monthEntered = (month, by) =>
  bisect((d) => diff(sunSidereal(d), month * 30), new Date(by.getTime() - 33 * DAY), by);

/**
 * Tamil month (0–11) and day for the day of `solar`. A month starts on the day the Sun enters
 * the sign if that happens before sunset, otherwise the next day.
 */
export function tamilDate(solar, { lat, lng }) {
  const shift = (lng / 15) * HOUR; // days by the sun at this longitude
  const dayNo = (d) => Math.floor((d.getTime() + shift) / DAY);
  const { sunset } = solar;
  const month = Math.floor(sunSidereal(sunset) / 30);
  const entered = monthEntered(month, sunset);
  let first = dayNo(entered);
  const that = solarDay(new Date(first * DAY + 12 * HOUR - shift), lat, lng);
  if (that && entered > that.sunset) first++;
  return { month, day: dayNo(sunset) - first + 1 };
}
