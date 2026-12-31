import { birthDetails } from './birth.js';
import { JAAMAM, WEEKDAYS, tamilDigits } from './nazhigai.js';
import { MONTHS } from './panchang.js';
import { PLACES, findCity, zoneOf } from './places.js';
import { SKIES, cleanSettings, colourAt } from './settings.js';
import { FACES } from './faces.js';
import { canSharePicture, makePicture, sharePicture } from './extras.js';

const $ = (id) => document.getElementById(id);
const look = $('look').elements;
const LINK = 'naazhigai.inaivuit.com/birth';

let digits = 'tamil'; // starts with the numerals chosen on the clock
try { digits = cleanSettings(JSON.parse(localStorage.getItem('nazhigai-settings'))).digits; } catch { /* keep Tamil */ }
look.digits.value = digits;
$('cities').append(...Object.keys(PLACES).map((n) => new Option(n, n)));
const today = new Date();
$('date').max = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

let born = null;    // what was typed, plus birthDetails()
let picture = null; // the finished card, as a file
let caption = '';
let turn = 0;       // only the latest drawing may land on the page

/** Draws the card. Returns false if a newer drawing took over. */
async function draw() {
  const mine = ++turn;
  const { t, day, tamil, weekday, thithi, star, name, date, time } = born;
  const num = (n) => (look.digits.value === 'tamil' ? tamilDigits(n) : String(n));
  const sky = SKIES[t.pozhuthu];
  for (const k in sky) $('stage').style.setProperty(`--${k}`, sky[k]);
  $('dial').replaceChildren();
  const face = FACES.wheel($('dial'), {
    s: { jaamam: false, vinadi: false, seconds: false, regular: false }, num, day, kaalam: [],
    colour: (n) => colourAt('vaanam', n), pick() {},
  });
  face.paint(t, t.nazhigai); // outlines the birth நாழிகை
  face.frame(t, 0);

  const title = name ? `${name} · பிறந்த நாழிகை` : 'என் பிறந்த நாழிகை';
  const naazhigai = `${num(t.nazhigai)} நாழிகை ${num(t.vinadi)} விநாடி`;
  const lines = [
    { text: naazhigai, size: 64, weight: 700, colour: sky.accent },
    { text: `${JAAMAM[t.jaamam]} · ${t.pozhuthu}`, size: 40, weight: 700, colour: sky.ink },
    { text: `${MONTHS[tamil.month]} ${num(tamil.day)}, ${WEEKDAYS[weekday]}`, size: 38, weight: 500, colour: sky.ink },
    { text: `${star} · ${thithi}`, size: 36, weight: 500, colour: sky.ink },
  ];
  if (look.dob.checked) {
    const [y, m, d] = date.split('-').map(Number), [h, min] = time.split(':');
    lines.push({ text: `${num(d)}-${num(m)}-${num(y)} · ${num(h % 12 || 12)}:${num(min)} ${h < 12 ? 'AM' : 'PM'}`, size: 32, weight: 500, colour: sky.ink });
  }
  const blob = await makePicture($('dial'), { title, lines, paper: sky.paper, ink: sky.ink, footer: `உங்களுடையது? ${LINK}` });
  if (mine !== turn) return false;
  picture = new File([blob], 'pirandha-naazhigai.png', { type: 'image/png' });
  caption = `${title}: ${naazhigai}, ${JAAMAM[t.jaamam]}.\nஉங்களுடையது என்ன? https://${LINK}`;
  URL.revokeObjectURL($('card').src);
  $('card').src = $('save').href = URL.createObjectURL(picture);
  $('card').alt = [title, ...lines.map((l) => l.text)].join(', ');
  $('share').hidden = !canSharePicture(picture);
  $('save').hidden = Boolean(globalThis.NaazhigaiAndroid || globalThis.claude);
  return true;
}
const failed = () => { $('problem').textContent = 'அட்டையை வரைய முடியவில்லை. மீண்டும் முயலுங்கள். (The card could not be drawn. Please try again.)'; };

$('birth').addEventListener('submit', async (e) => {
  e.preventDefault();
  const say = (text) => { $('problem').textContent = text; $('result').hidden = Boolean(text) || $('result').hidden; };
  say('');
  const city = findCity($('city').value);
  if (!city) { $('city').focus(); return say('இந்த ஊர் பட்டியலில் இல்லை. அருகிலுள்ள ஊரைத் தேர்ந்தெடுங்கள். (Please pick the nearest city in the list.)'); }
  $('city').value = city;
  const typed = { name: $('name').value.trim(), date: $('date').value, time: $('clock').value.slice(0, 5), city };
  const details = birthDetails(typed);
  if (!details) return say('அன்று அங்கே சூரியன் உதிக்கவில்லை. (The sun did not rise there that day.)');
  if (details.at > Date.now()) return say('இந்த நேரம் இன்னும் வரவில்லை. (That time is still to come.)');
  born = { ...typed, ...details };
  const at = (d) => d.toLocaleTimeString('en-IN', { timeZone: zoneOf(city), hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  $('sun').textContent = `அன்று ${city.split(' (')[0]}: சூரிய உதயம் ${at(details.day.solar.sunrise)}, அஸ்தமனம் ${at(details.day.solar.sunset)}`;
  $('earlier').hidden = !details.earlier;
  try {
    if (!await draw()) return;
    $('result').hidden = false;
    $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  } catch { failed(); }
});
$('look').addEventListener('change', () => draw().catch(failed));
// In the Android app, the phone's own bars take this page's colour.
const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
globalThis.NaazhigaiAndroid?.setPaper(paper, matchMedia('(prefers-color-scheme: dark)').matches);
$('look').addEventListener('submit', (e) => e.preventDefault());
$('share').addEventListener('click', () => sharePicture(picture, caption));
$('show').disabled = false; // until now a tap would have reloaded the page with the details in its address
