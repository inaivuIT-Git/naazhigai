import { birthDetails } from './birth.js';
import { PLANETS, SIGNS, YOGAS, chartAt, dasaFrom } from './chart.js';
import { JAAMAM, WEEKDAYS, tamilDigits } from './nazhigai.js';
import { adaippuNote, birthPalan, passingPalan, remembrance } from './palan.js';
import { MONTHS, STARS, thithiNo } from './panchang.js';
import { PLACES, findCity, zoneOf } from './places.js';
import { cleanSettings } from './settings.js';
import { makeSheet } from './sheet.js';

const $ = (id) => document.getElementById(id);
const kind = $('ask').elements.kind;
let digits = 'tamil';
try { digits = cleanSettings(JSON.parse(localStorage.getItem('nazhigai-settings'))).digits; } catch { /* keep Tamil */ }
const num = (n) => (digits === 'tamil' ? tamilDigits(n) : String(n));
$('cities').append(...Object.keys(PLACES).map((n) => new Option(n, n)));
const today = new Date();
$('date').max = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text ?? '', ...props });
const english = (text) => el('span', text, { lang: 'en' });

// The South Indian chart: the signs keep their places, clockwise from மீனம் at the top left.
const SPOT = [[1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [3, 1], [2, 1], [1, 1]];
const charts = {}; // what each chart holds, for the PDF
function grid(box, title, lagna, signOf) {
  const inside = SIGNS.map((_, sign) => Object.keys(PLANETS).filter((k) => signOf(k) === sign));
  const cells = SPOT.map(([row, col], sign) => {
    const cell = el('div', '', { className: `${sign === lagna ? 'lagna' : ''} ${inside[sign].length > 5 ? 'full' : ''}` });
    cell.style.gridArea = `${row} / ${col}`;
    if (sign === lagna) cell.append(el('i', 'ல'));
    cell.append(...inside[sign].map((k) => el('span', PLANETS[k].short)));
    return cell;
  });
  const mid = el('div', title, { className: 'mid' });
  mid.append(el('small', 'ல = லக்னம்'));
  box.replaceChildren(...cells, mid);
  charts[box.id] = { title, cells: inside.map((list, sign) => ({ lagna: sign === lagna, names: list.map((k) => PLANETS[k].short) })) };
  box.ariaLabel = `${title}. லக்னம் ${SIGNS[lagna]}. ` + inside.map((list, s) => list.length && `${SIGNS[s]}: ${list.map((k) => PLANETS[k].name).join(', ')}`).filter(Boolean).join('. ');
}
const points = (list, items) => list.replaceChildren(...items.map(({ title, ta, en }) => {
  const li = el('li'); li.append(el('b', title), el('span', ta), english(en)); return li;
}));
const row = (cells, className = '') => { const tr = el('tr', '', { className }); tr.append(...cells.map((c) => el('td', c))); return tr; };

let details = ''; // the date, time and place, for the PDF
function show({ name, city, passing, date: typedDate }, b) {
  const [lat, lng] = PLACES[city], now = new Date(), c = chartAt(b.at, lat, lng), { planets: p, lagna } = c;
  const date = (d) => d.toLocaleDateString('en-IN', { timeZone: zoneOf(city), day: 'numeric', month: 'short', year: 'numeric' });
  $('who').textContent = `${name ? `${name} · ` : ''}${passing ? 'மறைந்த நாழிகை' : 'பிறந்த நாழிகை'}`;
  details = `${date(b.at)}, ${b.at.toLocaleTimeString('en-IN', { timeZone: zoneOf(city), hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()} · ${city}`;
  $('count').textContent = `${num(b.t.nazhigai)} நாழிகை ${num(b.t.vinadi)} விநாடி`;
  $('earlier').hidden = !b.earlier;
  grid($('rasi'), 'ராசி', lagna.sign, (k) => p[k].sign);
  grid($('navamsa'), 'நவாம்சம்', lagna.navamsa, (k) => p[k].navamsa);
  $('facts').replaceChildren(...[
    ['ஜாமம்', `${JAAMAM[b.t.jaamam]} · ${b.t.pozhuthu}`],
    ['தமிழ் தேதி', `${MONTHS[b.tamil.month]} ${num(b.tamil.day)}, ${WEEKDAYS[b.weekday]}`],
    ['லக்னம்', SIGNS[lagna.sign]], ['ராசி', SIGNS[p.moon.sign]],
    ['நட்சத்திரம்', `${c.star}, பாதம் ${num(p.moon.paadam)}`],
    ['திதி', b.thithi], ['யோகம்', YOGAS[c.yoga]],
  ].flatMap(([k, v]) => [el('dt', k), el('dd', v)]));

  const { good, careful } = passing ? passingPalan(c, thithiNo(b.at)) : birthPalan(c, now);
  if (passing) good.push({ title: 'எல்லா நாழிகையும் சமம்', ta: 'நேரத்தை விட, வாழ்ந்த வாழ்வும் நினைவுகளுமே பெரிது', en: 'The life that was lived, and its memory, matter more than the hour' });
  $('adaippu').hidden = !passing;
  if (passing) {
    const note = adaippuNote(p.moon);
    if (note.months) {
      const [y, m, d] = typedDate.split('-').map(Number), last = new Date(Date.UTC(y, m - 1 + note.months + 1, 0)).getUTCDate();
      const end = new Date(Date.UTC(y, m - 1 + note.months, Math.min(d, last))); // 31 August + 6 months is the end of February
      note.title += ` · ${end.toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })} வரை`;
    }
    points($('closed'), [note]);
  }
  points($('good'), good);
  points($('careful'), careful);
  $('care').hidden = !careful.length;
  $('belief').replaceChildren(passing
    ? 'இவை மரபு நம்பிக்கைகள். மறைந்தவரின் குணத்தையோ குடும்பத்தின் எதிர்காலத்தையோ இவை சொல்வதில்லை. ' : 'இவை மரபு நம்பிக்கைகள்; உறுதியான கணிப்புகள் அல்ல. முக்கிய முடிவுகளை இவற்றை மட்டும் வைத்து எடுக்காதீர்கள். ',
  english(passing ? 'These are traditional beliefs. They say nothing about the person or about the family’s future.' : 'These are traditional beliefs, not firm predictions. Please do not base important decisions on them alone.'));

  $('memory').hidden = !passing;
  if (passing) {
    const days = remembrance(b.at, { lat, lng }, now);
    points($('days'), days.map(({ date: d, tamil }) => ({
      title: `${date(d)}, ${WEEKDAYS[new Date(+d + (lng / 15) * 3600000).getUTCDay()]}`, ta: `${MONTHS[tamil.month]} ${num(tamil.day)} · ${b.thithi}`, en: '',
    })));
  }
  $('periods').hidden = passing;
  if (!passing) $('dasa').replaceChildren(...dasaFrom(+b.at, p.moon.lon).map((d) =>
    row([`${PLANETS[d.lord].name} தசை`, `${date(d.from)} – ${date(d.until)}`], d.from <= now && now < d.until ? 'now' : '')));
  const STATE = { high: 'உச்சம்', low: 'நீசம்', own: 'ஆட்சி' };
  const spot = (x) => `${SIGNS[x.sign]} ${Math.floor(x.degree)}°${String(Math.floor((x.degree % 1) * 60)).padStart(2, '0')}′`;
  $('planets').replaceChildren(row(['லக்னம்', spot(lagna), STARS[lagna.star]]), ...Object.keys(PLANETS).map((k) =>
    row([PLANETS[k].name, [spot(p[k]), STATE[p[k].state], p[k].retro && 'வக்கிரம்'].filter(Boolean).join(' · '), `${STARS[p[k].star]} ${num(p[k].paadam)}`])));
}

$('ask').addEventListener('submit', (e) => {
  e.preventDefault();
  const say = (text) => { $('problem').textContent = text; if (text) $('result').hidden = true; };
  say('');
  const city = findCity($('city').value);
  if (!city) { $('city').focus(); return say('இந்த ஊர் பட்டியலில் இல்லை. அருகிலுள்ள ஊரைத் தேர்ந்தெடுங்கள். (Please pick the nearest city in the list.)'); }
  $('city').value = city;
  const typed = { name: $('name').value.trim(), date: $('date').value, time: $('clock').value.slice(0, 5), city, passing: kind.value === 'passing' };
  const details = birthDetails(typed);
  if (!details) return say('அன்று அங்கே சூரியன் உதிக்கவில்லை. (The sun did not rise there that day.)');
  if (details.at > Date.now()) return say('இந்த நேரம் இன்னும் வரவில்லை. (That time is still to come.)');
  show(typed, details);
  $('result').hidden = false;
  $('who').focus({ preventScroll: true });
  $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});

// ---------- the same result as a PDF, read from the page so that the two always agree ----------
function sheet() {
  const shown = (id) => !$(id).hidden;
  const heading = (box) => {
    const h = box.querySelector('h2, summary'), en = h.querySelector('[lang=en]')?.textContent ?? '';
    return { heading: h.textContent.slice(0, h.textContent.length - en.length).trim(), en };
  };
  const items = (list) => [...$(list).children].map((li) => { const [title, ta, en] = [...li.children].map((x) => x.textContent); return { title, ta, en }; });
  const rows = (table) => ({
    rows: [...$(table).rows].map((r) => [...r.cells].map((c) => c.textContent)),
    now: [...$(table).rows].findIndex((r) => r.className === 'now'),
  });
  const fine = (box) => ({ fine: box.querySelector('.fine').textContent });
  const names = [...$('facts').querySelectorAll('dt')].map((x) => x.textContent), values = [...$('facts').querySelectorAll('dd')].map((x) => x.textContent);
  return {
    title: $('who').textContent, details, count: $('count').textContent, note: shown('earlier') ? $('earlier').textContent : '',
    footer: 'naazhigai.inaivuit.com/jathagam',
    sections: [
      ...(shown('adaippu') ? [{ ...heading($('adaippu')), items: items('closed') }] : []),
      ...(shown('memory') ? [{ ...heading($('memory')), items: items('days') }, fine($('memory'))] : []),
      { ...heading($('rasi').parentElement), charts: [charts.rasi, charts.navamsa] },
      { facts: names.map((n, i) => [n, values[i]]) },
      { ...heading($('good').parentElement), items: items('good') },
      ...(shown('care') ? [{ ...heading($('care')), items: items('careful') }] : []),
      { fine: $('belief').textContent },
      ...(shown('periods') ? [{ ...heading($('periods')), ...rows('dasa') }] : []),
      { ...heading($('planets').parentElement), ...rows('planets') },
      { fine: $('method').textContent },
    ],
  };
}
const android = globalThis.NaazhigaiAndroid; // set by the Android app (android/)
$('pdf').addEventListener('click', async () => {
  $('pdf').disabled = true;
  $('pdf-problem').textContent = '';
  try {
    const file = await makeSheet(sheet()), name = kind.value === 'passing' ? 'ninaivu-kattam.pdf' : 'jathagam.pdf';
    if (android) {
      const reader = new FileReader();
      await new Promise((ok, no) => { reader.onload = ok; reader.onerror = no; reader.readAsDataURL(file); });
      android.savePdf(reader.result.split(',')[1], name);
    } else {
      const url = URL.createObjectURL(file);
      const link = el('a', '', { href: url, download: name });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  } catch { $('pdf-problem').textContent = 'PDF உருவாக்க முடியவில்லை. மீண்டும் முயலுங்கள். (The PDF could not be made. Please try again.)'; }
  $('pdf').disabled = false;
});
// A chart for a birth must not stay on screen under "passing", or the other way round.
$('ask').addEventListener('change', (e) => { if (e.target.name === 'kind') $('result').hidden = true; });
const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
android?.setPaper(paper, matchMedia('(prefers-color-scheme: dark)').matches);
$('show').disabled = false; // until now a tap would have reloaded the page with the details in its address
