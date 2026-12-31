import {
  NAZHIGAI_MS, JAAMAM, WEEKDAYS, dayAround, isNight, kaalams, nazhigaiAt, solarDay, tamilDigits, weekdayAt,
} from './nazhigai.js';
import { PALETTES, TOGGLES, cleanSettings, colourAt, defaults } from './settings.js';
import { PLACES, findCity } from './places.js';
import { FACES } from './faces.js';
import { makePicture, ring, wakeAudio } from './extras.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const form = document.querySelector('.settings');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const android = globalThis.NaazhigaiAndroid; // set by the Android app (android/)

// ---------- settings ----------
const KEY = 'nazhigai-settings';
let settings = defaults();
try { settings = cleanSettings(JSON.parse(localStorage.getItem(KEY))); } catch { /* use defaults */ }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
  // The app's widgets, reminders and wallpaper follow the same choices.
  const { start, digits, bell, sound, alert, nightmute, wallwords, place } = settings;
  android?.saveSettings(JSON.stringify({ start, digits, bell, sound, alert, nightmute, wallwords, ...place }));
}

const num = (n) => (settings.digits === 'tamil' ? tamilDigits(n) : String(n));
const clock = (d, seconds) => d.toLocaleTimeString('en-IN', {
  hour: 'numeric', minute: '2-digit', second: seconds ? '2-digit' : undefined, hour12: true,
}).toUpperCase();
/** "3:42 PM", with the weekday added when it is not on the same date as `now`. */
const clockOn = (d, now) => clock(d) + (d.toDateString() === now.toDateString() ? ''
  : ` (${WEEKDAYS[d.getDay()]})`);

// ---------- the day, and drawing ----------
let day = null;      // from dayAround(), plus kaalam
let calendar = null; // panchang.js, once loaded
let sky = null;      // Tamil date, திதி and நட்சத்திரம் for now
let face = null;
let picked = null;
let lastKey = '';

/** Works the day out and rebuilds the face. Called at start, on any setting change and at each new day. */
function draw(now = new Date()) {
  day = dayAround(now, settings.start, settings.place);
  day.kaalam = !day.solar ? [] : kaalams(day.solar, settings.place.lng).map((k) => ({
    ...k, a: (k.start - day.start) / NAZHIGAI_MS, b: (k.end - day.start) / NAZHIGAI_MS,
  }));
  sky = null;
  $('dial').replaceChildren();
  if (settings.face !== 'wheel') picked = null;
  face = FACES[settings.face]($('dial'), {
    s: settings, num, day,
    kaalam: settings.kaalam ? day.kaalam : [],
    colour: (n) => colourAt(settings.palette, n),
    pick: (i) => { picked = picked === i ? null : i; lastKey = ''; },
  });
  $('title').textContent = settings.title;
  $('title').hidden = !settings.title.trim();
  $('today').hidden = !settings.today;
  convert();
  lastKey = ''; // repaint on the next frame
}

const line = (id, on, text) => { $(id).hidden = !on; $(id).textContent = on ? text : ''; };
const words = (t) => `${num(t.nazhigai)} நாழிகை ${num(t.minute)} நிமிடம்` + (settings.seconds ? ` ${num(t.second)} நொடி` : '');

/** Everything that changes at most once per நொடி. */
function paint(now, t) {
  const dark = settings.look === 'auto' ? t.isNight : settings.look === 'dark';
  const { paper, accent } = PALETTES[settings.palette];
  root.toggleAttribute('data-night', dark);
  root.style.setProperty('--paper', paper[+dark]);
  root.style.setProperty('--accent', accent[+dark]);
  document.querySelector('meta[name=theme-color]').content = paper[+dark];
  android?.setPaper(paper[+dark], dark); // colours the phone's status bar

  face.paint(t, picked);

  $('time').textContent = words(t);
  line('vinadi', settings.vinadi, `${num(t.nazhigai)} நாழிகை ${num(t.vinadi)} விநாடி`);
  line('jaamam', settings.jaamam, JAAMAM[t.jaamam]);
  $('sub').textContent = t.pozhuthu + (settings.regular ? ` · ${clock(now, settings.seconds)}` : '');
  const from = (n) => clock(new Date(day.start.getTime() + n * NAZHIGAI_MS));
  line('slice', picked !== null,
    picked !== null && `${num(picked)} – ${num(picked + 1)} நாழிகை: ${from(picked)} – ${from(picked + 1)}`);
  if (settings.today) paintToday(now);
  line('date', settings.today && dateText(), dateText());
}

// ---------- today ----------
const dateText = () => (sky?.date
  ? `${calendar.MONTHS[sky.date.month]} ${num(sky.date.day)}, ${WEEKDAYS[weekdayAt(day.solar.sunrise, settings.place.lng)]}` : '');

let todayKey = '';
function paintToday(now) {
  if (calendar && (!sky || now >= sky.thithi.until || now >= sky.star.until)) {
    sky = {
      date: day.solar && calendar.tamilDate(day.solar, settings.place),
      thithi: calendar.thithiAt(now),
      star: calendar.starAt(now),
    };
  }
  const rows = [];
  if (sky) {
    rows.push(['திதி', sky.thithi.name, `${clockOn(sky.thithi.until, now)} வரை`]);
    rows.push(['நட்சத்திரம்', sky.star.name, `${clockOn(sky.star.until, now)} வரை`]);
  }
  for (const k of day.kaalam) {
    const on = now >= k.start && now < k.end, left = Math.ceil(((on ? k.end : k.start) - now) / 60000);
    rows.push([k.name, `${clock(k.start)} – ${clock(k.end)}`,
      on ? `இன்னும் ${num(left)} நிமிடம்` : left > 0 && left <= 60 ? `இன்னும் ${num(left)} நிமிடத்தில்` : '', k.key, on]);
  }
  if (day.solar) {
    rows.push(['சூரிய உதயம்', clock(day.solar.sunrise)], ['சூரிய அஸ்தமனம்', clock(day.solar.sunset)]);
  }
  const key = JSON.stringify(rows) + settings.city;
  if (key === todayKey) return;
  todayKey = key;
  $('today-place').textContent = settings.city || 'எனது இடம்';
  $('today-list').replaceChildren(...rows.map(([term, main, extra, band, active]) => {
    const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    if (band) dt.append(Object.assign(document.createElement('i'), { className: band }));
    dt.append(term);
    dd.append(main);
    if (extra) dd.append(Object.assign(document.createElement('small'), { textContent: extra }));
    row.append(dt, dd);
    if (active) row.className = 'now';
    return row;
  }));
}

function tick() {
  const now = new Date();
  if (now >= day.until || now < day.start) draw(now);
  const t = nazhigaiAt(now, day.start, day.bounds);
  const key = `${t.nazhigai}|${t.minute}|${t.second}`;
  if (key !== lastKey) { lastKey = key; paint(now, t); }
  // With reduced motion nothing blinks or falls: always the lit half of the second.
  face.frame(t, reduced.matches ? 0 : now.getMilliseconds(), reduced.matches);
  if (reduced.matches) setTimeout(tick, 250); else requestAnimationFrame(tick);
}

// ---------- bell ----------
// On its own timer, because browsers pause animation frames while the page is in the background.
// The Android app rings by itself, also while closed (Reminders.java).
let bellAt = null;
if (!android) setInterval(() => {
  const now = new Date();
  if (settings.bell === 'off' || !day || now >= day.until) return;
  const at = `${settings.bell}|${day.start.getTime()}|${nazhigaiAt(now, day.start, day.bounds)[settings.bell]}`;
  if (bellAt !== null && bellAt !== at && bellAt.startsWith(settings.bell)
    && !(settings.nightmute && isNight(now, settings.place))) ring(settings.sound);
  bellAt = at;
}, 1000);
addEventListener('pointerdown', () => { if (settings.bell !== 'off') wakeAudio(); });

// ---------- converter ----------
function convert() {
  const [h, m] = $('from-time').value.split(':').map(Number);
  let out = '';
  if ($('from-time').value) {
    const at = new Date(day.start);
    at.setHours(h, m, 0, 0);
    if (at < day.start) at.setDate(at.getDate() + 1);
    const t = nazhigaiAt(at, day.start, day.bounds);
    out = `${num(t.nazhigai)} நாழிகை ${num(t.vinadi)} விநாடி · ${JAAMAM[t.jaamam]}`;
  }
  $('to-nazhigai').textContent = out;
  const part = (id) => ($(id).value !== '' && $(id).checkValidity() ? Number($(id).value) : NaN);
  const n = part('from-nazhigai') + part('from-vinadi') / 60;
  $('to-time').textContent = Number.isNaN(n) ? '0 முதல் 59 வரை' : clock(new Date(day.start.getTime() + n * NAZHIGAI_MS), true);
}
$('convert').addEventListener('input', convert);

// ---------- controls ----------
$('cities').append(...Object.keys(PLACES).map((n) => new Option(n, n)));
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
  for (const k of ['face', 'palette', 'look', 'start', 'digits', 'bell', 'sound', 'alert', 'title']) form.elements[k].value = settings[k];
  for (const k of TOGGLES) form.elements[k].checked = settings[k];
  $('city').value = settings.city || 'எனது இடம்';
}
function update(changes) {
  Object.assign(settings, changes);
  save();
  draw();
}
const say = (text) => { $('note').textContent = text; };

function setPlace(place, name) {
  update({ place, city: name });
  $('city').value = name || 'எனது இடம்';
  const solar = solarDay(new Date(), place.lat, place.lng);
  say(solar ? `Sunrise ${clock(solar.sunrise)}, sunset ${clock(solar.sunset)}, in this device's time`
    : 'The sun does not rise or set there today, so the day is counted from 6:00 AM.');
}
$('city').addEventListener('focus', () => $('city').select());
$('city').addEventListener('change', () => {
  const name = findCity($('city').value);
  if (name) return setPlace({ lat: PLACES[name][0], lng: PLACES[name][1] }, name);
  say(`“${$('city').value}” is not in the list. Pick the nearest city, or use your location.`);
  $('city').value = settings.city || 'எனது இடம்';
});
$('locate').addEventListener('click', () => {
  const failed = () => say('Your location is not available here. Please choose the nearest city instead.');
  if (!navigator.geolocation) return failed();
  say('Finding your location…');
  // Two decimals is about a kilometre: plenty for sunrise.
  const round = (x) => Math.round(x * 100) / 100;
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => setPlace({ lat: round(coords.latitude), lng: round(coords.longitude) }, ''),
    failed, { timeout: 15000, maximumAge: 3600000 },
  );
});

form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', (e) => { if (e.target.name === 'title') update({ title: e.target.value }); });
form.addEventListener('change', ({ target }) => {
  const { name, value, checked } = target, fieldset = target.closest('fieldset');
  if (!name || name === 'title' || name === 'city') return;
  update({ [name]: TOGGLES.includes(name) ? checked : value });
  if (name === 'sound' || (name === 'bell' && value !== 'off')) { wakeAudio(); setTimeout(ring, 150, settings.sound); } // let them hear it
  if ((name === 'bell' || name === 'alert') && value !== 'off') android?.askNotifications();
  if (name === 'bell' || name === 'alert') { fieldset.append($('need')); showNeed(); } // right where they are looking
});
$('reset').addEventListener('click', () => { update(defaults()); syncForm(); say(''); });

// ---------- only in the Android app ----------
const NEEDS = {
  notify: ['அறிவிப்புகளை அனுமதி', 'Allow notifications, or the bell and warnings cannot sound'],
  exact: ['சரியான நேரத்தில் ஒலிக்க அனுமதி', 'Allow alarms, or they can be some minutes late'],
};
function showNeed() {
  const need = android && (settings.bell !== 'off' || settings.alert !== 'off') ? android.remindersNeed() : '';
  $('need').hidden = !need;
  if (need) {
    $('need').value = need;
    $('need').replaceChildren(NEEDS[need][0], ' ', Object.assign(document.createElement('span'), { lang: 'en', textContent: NEEDS[need][1] }));
  }
}
if (android) {
  $('phone').hidden = false;
  $('bell-about').textContent = 'Bell, also when the app is closed';
  $('need').addEventListener('click', () => android.openPermission($('need').value));
  $('wallpaper').addEventListener('click', () => android.openWallpaper());
  $('widgets').addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (button && !android.addWidget(Number(button.value))) $('widgets-note').hidden = false;
  });
  addEventListener('focus', showNeed); // back from Android's own settings or question
  showNeed();
}

// ---------- share as picture ----------
let picture = null;
$('share').addEventListener('click', async () => {
  const now = new Date(), t = nazhigaiAt(now, day.start, day.bounds);
  const css = getComputedStyle(root), ink = css.getPropertyValue('--ink').trim(), accent = css.getPropertyValue('--accent').trim();
  const lines = [];
  if (dateText()) lines.push({ text: dateText(), size: 50, weight: 700, colour: accent });
  lines.push({ text: `${num(t.nazhigai)} நாழிகை ${num(t.vinadi)} விநாடி`, size: 60, weight: 700, colour: ink });
  lines.push({ text: `${JAAMAM[t.jaamam]} · ${clock(now)}`, size: 38, weight: 500, colour: ink });
  if (settings.today && sky) lines.push({ text: `${sky.thithi.name} · ${sky.star.name}`, size: 38, weight: 500, colour: ink });
  try {
    const blob = await makePicture($('dial'), {
      title: settings.title.trim(), lines, ink, paper: css.getPropertyValue('--paper').trim(), footer: 'naazhigai.inaivuit.com',
    });
    picture = new File([blob], 'naazhigai.png', { type: 'image/png' });
  } catch { return; }
  URL.revokeObjectURL($('picture-img').src);
  $('picture-img').src = $('picture-save').href = URL.createObjectURL(picture);
  $('picture-img').alt = `${lines.map((l) => l.text).join(', ')}`;
  $('picture-share').hidden = !android && !navigator.canShare?.({ files: [picture] });
  $('picture-save').hidden = Boolean(android || globalThis.claude); // Claude pages block downloads
  $('picture').showModal();
});
$('picture-share').addEventListener('click', () => {
  if (!android) return navigator.share({ files: [picture] }).catch(() => {});
  const reader = new FileReader();
  reader.onload = () => android.sharePicture(reader.result.split(',')[1]);
  reader.readAsDataURL(picture);
});
$('picture-close').addEventListener('click', () => $('picture').close());

// ---------- start ----------
syncForm();
draw();
tick();
save();
import('./panchang.js').then((m) => { calendar = m; lastKey = ''; }).catch(() => { /* the clock works without it */ });

// Offline support. Some embedded pages forbid service workers, and even reading the property can throw.
if (!android) try { navigator.serviceWorker?.register('sw.js').catch(() => {}); } catch { /* online only */ }
