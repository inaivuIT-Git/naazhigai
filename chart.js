// ஜாதகக் கட்டம்: where the sun, moon and planets stood at a moment, by the same திருக்கணித method as panchang.js.
// Facts only; what tradition says about them is in palan.js. No DOM in here.
import { A, STARS, ayanamsa, norm } from './panchang.js';

const DAY = 86400000;
export const SIGNS = ['மேஷம்', 'ரிஷபம்', 'மிதுனம்', 'கடகம்', 'சிம்மம்', 'கன்னி', 'துலாம்', 'விருச்சிகம்', 'தனுசு', 'மகரம்', 'கும்பம்', 'மீனம்'];
export const YOGAS = ['விஷ்கம்பம்', 'ப்ரீதி', 'ஆயுஷ்மான்', 'சௌபாக்கியம்', 'சோபனம்', 'அதிகண்டம்', 'சுகர்மம்', 'திருதி', 'சூலம்', 'கண்டம்', 'விருத்தி', 'துருவம்', 'வியாகாதம்', 'ஹர்ஷணம்', 'வஜ்ரம்', 'சித்தி', 'வியதீபாதம்', 'வரியான்', 'பரிகம்', 'சிவம்', 'சித்தம்', 'சாத்தியம்', 'சுபம்', 'சுப்பிரம்', 'பிராம்மம்', 'ஐந்திரம்', 'வைதிருதி'];

// high and low: the signs of உச்சம் and நீசம். own: ஆட்சி.
export const PLANETS = {
  sun: { name: 'சூரியன்', short: 'சூ', own: [4], high: 0, low: 6 },
  moon: { name: 'சந்திரன்', short: 'சந்', own: [3], high: 1, low: 7 },
  mars: { name: 'செவ்வாய்', short: 'செ', own: [0, 7], high: 9, low: 3, body: 'Mars' },
  mercury: { name: 'புதன்', short: 'பு', own: [2, 5], high: 5, low: 11, body: 'Mercury' },
  jupiter: { name: 'குரு', short: 'குரு', own: [8, 11], high: 3, low: 9, body: 'Jupiter' },
  venus: { name: 'சுக்கிரன்', short: 'சுக்', own: [1, 6], high: 11, low: 5, body: 'Venus' },
  saturn: { name: 'சனி', short: 'சனி', own: [9, 10], high: 6, low: 0, body: 'Saturn' },
  rahu: { name: 'ராகு', short: 'ரா', own: [] },
  ketu: { name: 'கேது', short: 'கே', own: [] },
};
// விம்சோத்தரி தசை: whose period, and how many years. The birth star decides where the round begins.
const DASA = [['ketu', 7], ['venus', 20], ['sun', 6], ['moon', 10], ['mars', 7], ['rahu', 18], ['jupiter', 16], ['saturn', 19], ['mercury', 17]];

/** Longitude along the ecliptic of that date, before the ayanamsa is taken off. */
function tropical(key, at) {
  if (key === 'sun') return A.SunPosition(at).elon;
  if (key === 'moon') return A.EclipticGeoMoon(at).lon;
  const node = 125.04452 - 0.0529537648 * ((at - Date.UTC(2000, 0, 1, 12)) / DAY); // mean node
  if (key === 'rahu') return norm(node);
  if (key === 'ketu') return norm(node + 180);
  return A.Ecliptic(A.GeoVector(PLANETS[key].body, at, true)).elon;
}
export const sidereal = (key, at) => norm(tropical(key, at) - ayanamsa(at));
const turn = (a, b) => norm(a - b + 180) - 180;

/** The point of the ecliptic rising in the east. */
export function lagnaAt(at, lat, lng) {
  const rad = Math.PI / 180, t = (at - Date.UTC(2000, 0, 1, 12)) / DAY / 36525;
  const tilt = (23.4392911 - 0.0130042 * t) * rad;
  const ramc = (A.SiderealTime(at) * 15 + lng) * rad;
  const rising = Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(tilt) + Math.tan(lat * rad) * Math.sin(tilt)));
  return norm(rising / rad - ayanamsa(at));
}

const STAR = 360 / 27;
const place = (lon) => ({
  lon, sign: Math.floor(lon / 30), degree: lon % 30, navamsa: Math.floor(lon / (30 / 9)) % 12,
  star: Math.floor(lon / STAR), paadam: Math.floor((lon % STAR) / (STAR / 4)) + 1,
});

/** lagna and planets, each with sign, degree, star, navamsa; planets also carry their house from the lagna (1–12). */
export function chartAt(at, lat, lng) {
  const lagna = place(lagnaAt(at, lat, lng)), planets = {};
  for (const key in PLANETS) {
    const p = place(sidereal(key, at)), { own, high, low } = PLANETS[key];
    p.house = ((p.sign - lagna.sign + 12) % 12) + 1;
    p.state = p.sign === high ? 'high' : p.sign === low ? 'low' : own.includes(p.sign) ? 'own' : '';
    p.retro = Boolean(PLANETS[key].body) && turn(sidereal(key, new Date(+at + DAY / 2)), sidereal(key, new Date(at - DAY / 2))) < 0;
    planets[key] = p;
  }
  return { lagna, planets, yoga: Math.floor(norm(planets.sun.lon + planets.moon.lon) / STAR), star: STARS[planets.moon.star] };
}

/** The nine periods from birth, in order: whose, from when, until when. The first is already part-used at birth. */
export function dasaFrom(at, moonLon) {
  const star = Math.floor(moonLon / STAR), used = (moonLon % STAR) / STAR;
  let from = at - used * DASA[star % 9][1] * 365.25 * DAY;
  return DASA.map((_, i) => {
    const [lord, years] = DASA[(star + i) % 9], start = from;
    from += years * 365.25 * DAY;
    return { lord, years, from: new Date(Math.max(start, at)), until: new Date(from) };
  });
}
