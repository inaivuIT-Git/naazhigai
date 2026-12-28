import { NAZHIGAI_MS, JAAMAM, fixedStart, sunriseStart, nazhigaiAt, tamilDigits } from './nazhigai.js';
import { PALETTES, TOGGLES, cleanSettings, colourAt, defaults } from './settings.js';
import { FACES } from './faces.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const form = document.querySelector('.settings');
const city = $('city');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const CITIES = {
  'சென்னை (Chennai)': [13.08, 80.27], 'கோயம்புத்தூர் (Coimbatore)': [11.02, 76.96],
  'மதுரை (Madurai)': [9.93, 78.12], 'திருச்சி (Tiruchirappalli)': [10.79, 78.70],
  'சேலம் (Salem)': [11.66, 78.15], 'திருநெல்வேலி (Tirunelveli)': [8.71, 77.76],
  'தஞ்சாவூர் (Thanjavur)': [10.79, 79.14], 'புதுச்சேரி (Puducherry)': [11.94, 79.81],
  'பெங்களூரு (Bengaluru)': [12.97, 77.59], 'யாழ்ப்பாணம் (Jaffna)': [9.66, 80.02],
  'கொழும்பு (Colombo)': [6.93, 79.86], 'சிங்கப்பூர் (Singapore)': [1.35, 103.82],
  'கோலாலம்பூர் (Kuala Lumpur)': [3.14, 101.69],
};

// ---------- settings ----------
const KEY = 'nazhigai-settings';
let settings = defaults();
try { settings = cleanSettings(JSON.parse(localStorage.getItem(KEY))); } catch { /* use defaults */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ } };

const num = (n) => (settings.digits === 'tamil' ? tamilDigits(n) : String(n));
const clock = (d, seconds) => d.toLocaleTimeString('en-IN', {
  hour: 'numeric', minute: '2-digit', second: seconds ? '2-digit' : undefined, hour12: true,
}).toUpperCase();

function dayStart(now) {
  const { start, place } = settings;
  return (start === 'sunrise' && sunriseStart(now, place.lat, place.lng)) || fixedStart(now);
}

// ---------- drawing ----------
let face = null;
let picked = null;
let lastKey = '';

/** Rebuild the chosen face. Called at start and whenever a setting changes. */
function draw() {
  $('dial').replaceChildren();
  $('dial').setAttribute('class', `face-${settings.face}`);
  if (settings.face !== 'wheel') picked = null;
  face = FACES[settings.face]($('dial'), {
    s: settings,
    num,
    colour: (n) => colourAt(settings.palette, n),
    pick: (i) => { picked = picked === i ? null : i; lastKey = ''; },
  });
  $('title').textContent = settings.title;
  $('title').hidden = !settings.title.trim();
  lastKey = ''; // repaint on the next frame
}

/** Everything that changes at most once per நொடி. */
function paint(now, start, t) {
  const dark = settings.look === 'auto' ? t.isNight : settings.look === 'dark';
  const { paper, accent } = PALETTES[settings.palette];
  root.toggleAttribute('data-night', dark);
  root.style.setProperty('--paper', paper[+dark]);
  root.style.setProperty('--accent', accent[+dark]);
  document.querySelector('meta[name=theme-color]').content = paper[+dark];

  face.paint(t, start, picked);

  const line = (id, on, text) => { $(id).hidden = !on; $(id).textContent = on ? text : ''; };
  $('time').textContent = `${num(t.nazhigai)} நாழிகை ${num(t.minute)} நிமிடம்`
    + (settings.seconds ? ` ${num(t.second)} நொடி` : '');
  line('vinadi', settings.vinadi, `${num(t.nazhigai)} நாழிகை ${num(t.vinadi)} விநாடி`);
  line('jaamam', settings.jaamam, JAAMAM[t.jaamam]);
  $('sub').textContent = t.pozhuthu + (settings.regular ? ` · ${clock(now, settings.seconds)}` : '');
  const from = (n) => clock(new Date(start.getTime() + n * NAZHIGAI_MS));
  line('slice', picked !== null,
    picked !== null && `${num(picked)} – ${num(picked + 1)} நாழிகை: ${from(picked)} – ${from(picked + 1)}`);
  if (settings.start === 'sunrise') $('note').textContent = `Counting from sunrise at ${clock(start)}`;
}

function tick() {
  const now = new Date(), start = dayStart(now), t = nazhigaiAt(now, start);
  const key = `${start.getTime()}|${t.nazhigai}|${t.minute}|${t.second}`;
  if (key !== lastKey) { lastKey = key; paint(now, start, t); }
  // With reduced motion nothing blinks or falls: always the lit half of the second.
  face.frame(t, reduced.matches ? 0 : now.getMilliseconds(), reduced.matches);
  if (reduced.matches) setTimeout(tick, 250); else requestAnimationFrame(tick);
}

// ---------- controls ----------
for (const name of Object.keys(CITIES)) city.add(new Option(name, name));
for (const [key, { name, en }] of Object.entries(PALETTES)) {
  const row = document.createElement('label');
  const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'palette', value: key });
  const text = document.createElement('span');
  const swatch = document.createElement('i');
  swatch.style.background = `conic-gradient(${[0, 15, 30, 45, 60].map((n) => colourAt(key, Math.min(n, 59.99))).join(',')})`;
  text.append(swatch, name, ' ', Object.assign(document.createElement('small'), { lang: 'en', textContent: en }));
  row.append(input, text);
  $('palettes').append(row);
}

function syncForm() {
  for (const k of ['face', 'palette', 'look', 'start', 'digits', 'title']) form.elements[k].value = settings[k];
  for (const k of TOGGLES) form.elements[k].checked = settings[k];
  city.value = settings.city in CITIES ? settings.city : '';
  $('city-row').hidden = settings.start !== 'sunrise';
}
function update(changes) {
  Object.assign(settings, changes);
  save();
  draw();
}

function startAtSunrise(place, name) {
  if (!sunriseStart(new Date(), place.lat, place.lng)) {
    return noSunrise('The sun does not rise there today. Counting from 6:00 AM.');
  }
  update({ place, city: name, start: 'sunrise' });
}
/** Count from 6:00 AM for now, but leave the city list open so one can be chosen. */
function noSunrise(message) {
  update({ start: 'fixed' });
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
  const waiting = () => form.elements.start.value === 'sunrise' && !city.value;
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => { if (waiting()) startAtSunrise({ lat: coords.latitude, lng: coords.longitude }, ''); },
    () => { if (waiting()) failed(); },
    { timeout: 15000, maximumAge: 3600000 },
  );
}

form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', (e) => { if (e.target.name === 'title') update({ title: e.target.value }); });
form.addEventListener('change', ({ target: { name, value, checked } }) => {
  if (name === 'title') return;
  if (name === 'start' || name === 'city') {
    if (form.elements.start.value === 'sunrise') return useSunrise();
    $('note').textContent = '';
    $('city-row').hidden = true;
    return update({ start: 'fixed' });
  }
  update({ [name]: TOGGLES.includes(name) ? checked : value });
});
$('reset').addEventListener('click', () => {
  $('note').textContent = '';
  update(defaults());
  syncForm();
});

syncForm();
draw();
tick();

// Offline support. Some embedded pages forbid service workers, and even reading the property can throw.
try { navigator.serviceWorker?.register('sw.js').catch(() => {}); } catch { /* online only */ }
