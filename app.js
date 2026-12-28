import { NAZHIGAI_MS, JAAMAM, JAAMAM_NAZHIGAI, fixedStart, sunriseStart, nazhigaiAt, tamilDigits } from './nazhigai.js';

const $ = (id) => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';
const PIE_R = 150;

// ---------- settings ----------
const KEY = 'nazhigai-settings';
const settings = { start: 'fixed', digits: 'tamil', place: null };
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY))); } catch { /* use defaults */ }
if (!settings.place) settings.start = 'fixed';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ } };

const num = (n) => (settings.digits === 'tamil' ? tamilDigits(n) : String(n));
const clock = (d, seconds) => d.toLocaleTimeString('en-IN', {
  hour: 'numeric', minute: '2-digit', second: seconds ? '2-digit' : undefined, hour12: true,
}).toUpperCase();

function dayStart(now) {
  const { start, place } = settings;
  return (start === 'sunrise' && sunriseStart(now, place.lat, place.lng)) || fixedStart(now);
}

// ---------- dial ----------
// Sky colour through the day, keyed by நாழிகை since sunrise.
const SKY = [
  [0, 0xf08a4b], [5, 0xf7c65b], [15, 0xfbe9a6], [25, 0xf5b955], [30, 0xdb5a3c],
  [35, 0x7a3b6b], [45, 0x28306a], [55, 0x4a5a9c], [60, 0xf08a4b],
];
function skyAt(n) {
  const i = SKY.findIndex(([k]) => k > n);
  const [k0, a] = SKY[i - 1], [k1, b] = SKY[i];
  const t = (n - k0) / (k1 - k0);
  const mix = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return `rgb(${mix(16)} ${mix(8)} ${mix(0)})`;
}
function point(n, r) {
  const a = (n / 60) * 2 * Math.PI;
  return [+(r * Math.sin(a)).toFixed(3), +(-r * Math.cos(a)).toFixed(3)];
}
function add(parent, tag, attrs, text) {
  const el = document.createElementNS(SVG, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (text != null) el.textContent = text;
  parent.append(el);
  return el;
}

const wedges = Array.from({ length: 60 }, (_, i) => {
  const el = add($('wedges'), 'path', {
    d: `M0 0 L${point(i, PIE_R)} A${PIE_R} ${PIE_R} 0 0 1 ${point(i + 1, PIE_R)} Z`,
    fill: skyAt(i + 0.5),
  });
  el.addEventListener('click', () => { picked = picked === i ? null : i; paintSlow(); });
  const [x1, y1] = point(i, PIE_R), [x2, y2] = point(i, i % 5 ? PIE_R + 4 : PIE_R + 7);
  add($('ticks'), 'line', { x1, y1, x2, y2, class: i % 5 ? '' : 'major' });
  return el;
});

// ஜாமம் borders and short names (பகல் ௧ … இரவு ௪) across the pie.
const jaamams = JAAMAM.map((_, i) => {
  const at = i * JAAMAM_NAZHIGAI, [x1, y1] = point(at, 84), [x2, y2] = point(at, PIE_R);
  add($('jaamam'), 'line', { x1, y1, x2, y2 });
  const [x, y] = point(at + JAAMAM_NAZHIGAI / 2, 118);
  return add($('jaamam'), 'text', { x, y });
});

const numbers = Array.from({ length: 12 }, (_, i) => {
  const n = (i + 1) * 5, [x, y] = point(n, 172);
  return { n, el: add($('numbers'), 'text', { x, y }) };
});

// Inner dial: 24 நிமிடம் marks, inside a ring of 60 நொடி dots.
const minuteNumbers = Array.from({ length: 24 }, (_, i) => {
  const n = i + 1, at = n * 2.5, [x1, y1] = point(at, 68), [x2, y2] = point(at, n % 6 ? 65 : 63);
  add($('minutes'), 'line', { x1, y1, x2, y2 });
  if (n % 6) return null;
  const [x, y] = point(at, 50);
  return { n, el: add($('minutes'), 'text', { x, y }) };
}).filter(Boolean);
const seconds = Array.from({ length: 60 }, (_, i) => {
  const [cx, cy] = point(i, 76);
  return add($('seconds'), 'circle', { cx, cy, r: 2 });
});

/** Outer ring: ordinary hours, placed 2.5 நாழிகை apart from wherever the day begins. */
let hoursFor = 0;
function drawHours(start) {
  if (hoursFor === start.getTime()) return;
  hoursFor = start.getTime();
  $('hours').replaceChildren();
  const h = new Date(start);
  h.setMinutes(0, 0, 0);
  if (h < start) h.setTime(h.getTime() + 3600000);
  for (let i = 0; i < 24; i++, h.setTime(h.getTime() + 3600000)) {
    const [x, y] = point((h - start) / NAZHIGAI_MS, 197);
    add($('hours'), 'text', { x, y }, h.getHours() % 12 || 12);
  }
}

// ---------- painting ----------
let picked = null;
let slowKey = '';

/** Everything that changes at most once per நொடி or on a user action. */
function paintSlow(now = new Date(), start = dayStart(now), t = nazhigaiAt(now, start)) {
  document.documentElement.toggleAttribute('data-night', t.isNight);
  document.querySelector('meta[name=theme-color]').content = t.isNight ? '#10162e' : '#f3f6f4';
  wedges.forEach((el, i) => {
    el.classList.toggle('ahead', i > t.nazhigai);
    el.classList.toggle('picked', i === picked);
  });
  if (picked !== null) $('wedges').append(wedges[picked]); // keep its outline above its neighbours
  seconds.forEach((el, i) => {
    el.setAttribute('class', i === t.second ? 'now' : i < t.second ? 'past' : '');
    el.setAttribute('r', i === t.second ? 4.5 : 2);
    el.removeAttribute('opacity');
  });
  [...numbers, ...minuteNumbers].forEach(({ n, el }) => { el.textContent = num(n); });
  jaamams.forEach((el, i) => {
    el.textContent = `${i < 4 ? 'பகல்' : 'இரவு'} ${num(i % 4 + 1)}`;
    el.classList.toggle('now', i === t.jaamam);
  });
  $('jaamam-name').textContent = JAAMAM[t.jaamam];
  drawHours(start);
  $('time').textContent = `${num(t.nazhigai)} நாழிகை ${num(t.minute)} நிமிடம் ${num(t.second)} நொடி`;
  $('vinadi').textContent = `${num(t.nazhigai)} நாழிகை ${num(t.vinadi)} விநாடி`;
  const from = (n) => clock(new Date(start.getTime() + n * NAZHIGAI_MS));
  $('slice').textContent = picked === null ? ''
    : `${num(picked)} – ${num(picked + 1)} நாழிகை: ${from(picked)} – ${from(picked + 1)}`;
  if (settings.start === 'sunrise') $('note').textContent = `Counting from sunrise at ${clock(start)}`;
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function tick() {
  const now = new Date(), start = dayStart(now), t = nazhigaiAt(now, start);
  const key = `${start.getTime()}|${t.nazhigai}|${t.minute}|${t.second}`;
  if (key !== slowKey) { slowKey = key; paintSlow(now, start, t); }
  $('sub').textContent = `${t.pozhuthu} · ${clock(now, true)}`;
  const turn = (id, sixtieths) => $(id).setAttribute('transform', `rotate(${sixtieths * 6})`);
  turn('hand-nazhigai', t.total);
  // நிமிடம் and விநாடி both take one turn per நாழிகை, so they share one direction:
  // the inner hand reads 24 நிமிடம், the outer tip reads 60 விநாடி.
  turn('hand-minute', t.minuteTotal * 2.5);
  turn('hand-vinadi', t.minuteTotal * 2.5);
  // The current நொடி blinks: lit for the first half of each second.
  seconds[t.second].setAttribute('opacity', reduced.matches || now.getMilliseconds() < 500 ? 1 : 0.1);
  if (reduced.matches) setTimeout(tick, 1000); else requestAnimationFrame(tick);
}

// ---------- controls ----------
const CITIES = {
  'சென்னை (Chennai)': [13.08, 80.27], 'கோயம்புத்தூர் (Coimbatore)': [11.02, 76.96],
  'மதுரை (Madurai)': [9.93, 78.12], 'திருச்சி (Tiruchirappalli)': [10.79, 78.70],
  'சேலம் (Salem)': [11.66, 78.15], 'திருநெல்வேலி (Tirunelveli)': [8.71, 77.76],
  'தஞ்சாவூர் (Thanjavur)': [10.79, 79.14], 'புதுச்சேரி (Puducherry)': [11.94, 79.81],
  'பெங்களூரு (Bengaluru)': [12.97, 77.59], 'யாழ்ப்பாணம் (Jaffna)': [9.66, 80.02],
  'கொழும்பு (Colombo)': [6.93, 79.86], 'சிங்கப்பூர் (Singapore)': [1.35, 103.82],
  'கோலாலம்பூர் (Kuala Lumpur)': [3.14, 101.69],
};
const form = document.querySelector('.settings');
const city = $('city');
for (const name of Object.keys(CITIES)) city.add(new Option(name, name));

function syncForm() {
  form.start.value = settings.start;
  form.digits.value = settings.digits;
  city.value = settings.city in CITIES ? settings.city : '';
  $('city-row').hidden = settings.start !== 'sunrise';
}

function startAtSunrise(place, name) {
  if (!sunriseStart(new Date(), place.lat, place.lng)) {
    return noSunrise('The sun does not rise there today. Counting from 6:00 AM.');
  }
  Object.assign(settings, { place, city: name, start: 'sunrise' });
  save();
  paintSlow();
}
/** Count from 6:00 AM for now, but leave the city list open so one can be chosen. */
function noSunrise(message) {
  settings.start = 'fixed';
  save();
  paintSlow();
  $('note').textContent = message;
}

function useSunrise() {
  $('city-row').hidden = false;
  if (city.value) {
    const [lat, lng] = CITIES[city.value];
    return startAtSunrise({ lat, lng }, city.value);
  }
  const failed = () => noSunrise('Your location is not available. Choose a city above; until then, counting from 6:00 AM.');
  if (!navigator.geolocation) return failed();
  $('note').textContent = 'Finding your location…';
  // Ignore the answer if the user has switched back or picked a city while waiting.
  const waiting = () => form.start.value === 'sunrise' && !city.value;
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => { if (waiting()) startAtSunrise({ lat: coords.latitude, lng: coords.longitude }, ''); },
    () => { if (waiting()) failed(); },
    { timeout: 15000, maximumAge: 3600000 },
  );
}

form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('change', (e) => {
  if (e.target.name === 'digits') settings.digits = e.target.value;
  else if (form.start.value === 'sunrise') return useSunrise();
  else { settings.start = 'fixed'; $('note').textContent = ''; $('city-row').hidden = true; }
  save();
  paintSlow();
});

syncForm();
tick();

// Offline support. Some embedded pages forbid service workers, and even reading the property can throw.
try { navigator.serviceWorker?.register('sw.js').catch(() => {}); } catch { /* online only */ }
