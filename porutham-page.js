import { momentIn } from './birth.js';
import { SIGNS, chartAt } from './chart.js';
import { tamilDigits } from './nazhigai.js';
import { STARS } from './panchang.js';
import { PLACES, findCity, zoneOf } from './places.js';
import { porutham } from './porutham.js';
import { cleanSettings } from './settings.js';
import { keepPdf, makeSheet } from './sheet.js';

const $ = (id) => document.getElementById(id);
let digits = 'tamil';
try { digits = cleanSettings(JSON.parse(localStorage.getItem('nazhigai-settings'))).digits; } catch { /* keep Tamil */ }
const num = (n) => (digits === 'tamil' ? tamilDigits(n) : String(n));
$('cities').append(...Object.keys(PLACES).map((n) => new Option(n, n)));
const today = new Date();
const PEOPLE = { girl: 'பெண்', boy: 'ஆண்' };
for (const who in PEOPLE) $(`${who}-date`).max = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text ?? '', ...props });
const english = (text) => el('span', text, { lang: 'en' });
const MARK = { 1: ['yes', 'பொருந்துகிறது'], 0.5: ['half', 'மத்திமம்'], 0: ['no', 'பொருந்தவில்லை'] };
const points = (n) => `${Math.floor(n) || (n ? '' : 0)}${n % 1 ? '½' : ''}`;

/** What was typed for one person, worked out, or a message about what is wrong with it. */
function read(who) {
  const city = findCity($(`${who}-city`).value);
  if (!city) { $(`${who}-city`).focus(); return `${PEOPLE[who]}: இந்த ஊர் பட்டியலில் இல்லை. அருகிலுள்ள ஊரைத் தேர்ந்தெடுங்கள். (Please pick the nearest city in the list.)`; }
  $(`${who}-city`).value = city;
  const at = momentIn($(`${who}-date`).value, $(`${who}-clock`).value.slice(0, 5), zoneOf(city));
  if (at > Date.now()) return `${PEOPLE[who]}: இந்த நேரம் இன்னும் வரவில்லை. (That time is still to come.)`;
  const [lat, lng] = PLACES[city], chart = chartAt(at, lat, lng), { moon } = chart.planets;
  // Birth times are often rounded: would 20 minutes either way give another star or sign?
  const near = [-20, 20].some((m) => { const o = chartAt(new Date(+at + m * 60000), lat, lng).planets.moon; return o.star !== moon.star || o.sign !== moon.sign; });
  const when = `${at.toLocaleDateString('en-IN', { timeZone: zoneOf(city), day: 'numeric', month: 'short', year: 'numeric' })}, ${at.toLocaleTimeString('en-IN', { timeZone: zoneOf(city), hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()}`;
  return { name: $(`${who}-name`).value.trim() || PEOPLE[who], city, when, moon, lagna: chart.lagna, near };
}

$('ask').addEventListener('submit', (e) => {
  e.preventDefault();
  $('problem').textContent = '';
  const people = {};
  for (const who in PEOPLE) {
    const p = read(who);
    if (typeof p === 'string') { $('problem').textContent = p; $('result').hidden = true; return; }
    people[who] = p;
  }
  show(people.girl, people.boy);
  $('result').hidden = false;
  $('who').focus({ preventScroll: true });
  $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});

function show(girl, boy) {
  const { list, total } = porutham(girl.moon, boy.moon);
  $('who').textContent = `${girl.name} · ${boy.name}`;
  $('count').textContent = `10-க்கு ${points(total)} பொருத்தம்`;
  const missing = list.filter((p) => p.main && !p.mark).map((p) => p.title);
  $('verdict').replaceChildren(...(missing.length
    ? [`${missing.join(', ')} பொருந்தவில்லை. மரபில் ரஜ்ஜுவும் வேதையும் முக்கியமாகப் பார்க்கப்படுவதால், குடும்ப ஜோதிடரிடம் கேளுங்கள். `, english(`${missing.join(' and ')} ${missing.length > 1 ? 'do' : 'does'} not match. Tradition gives ரஜ்ஜு and வேதை the most weight, so ask your family’s astrologer.`)]
    : ['மரபில் முக்கியமாகப் பார்க்கப்படும் ரஜ்ஜுவும் வேதையும் பொருந்துகின்றன. ', english('ரஜ்ஜு and வேதை, which tradition gives the most weight, both match.')]));
  const near = [girl, boy].filter((p) => p.near).map((p) => p.name);
  $('near').replaceChildren(...(near.length ? [`${near.join(', ')}: பிறந்த நேரம் 20 நிமிடம் மாறினாலே நட்சத்திரம் அல்லது ராசி மாறும்; நேரத்தை உறுதி செய்யுங்கள். `, english('A birth time 20 minutes off would change the star or sign here, so please check it.')] : []));
  $('ten').replaceChildren(...list.map((p, i) => {
    const [name, words] = MARK[p.mark], li = el('li', '', { className: name }), body = el('div'), head = el('span', '', { className: 'head' });
    head.append(el('b', `${i + 1}. ${p.title}`), el('em', words));
    body.append(head, el('span', p.about, { className: 'about' }), el('span', p.ta, { className: 'why' }), english(`${p.aboutEn}. ${p.en}`));
    li.append(el('i'), body);
    return li;
  }));
  const row = (name, of) => { const tr = el('tr'); tr.append(el('th', name, { scope: 'row' }), el('td', of(girl)), el('td', of(boy))); return tr; };
  $('facts').replaceChildren(row('', (p) => p.name), row('பிறப்பு', (p) => p.when), row('ஊர்', (p) => p.city),
    row('நட்சத்திரம்', (p) => `${STARS[p.moon.star]}, பாதம் ${num(p.moon.paadam)}`), row('ராசி', (p) => SIGNS[p.moon.sign]), row('லக்னம்', (p) => SIGNS[p.lagna.sign]));
}

// The same result as a PDF, read from the page so that the two always agree.
$('pdf').addEventListener('click', async () => {
  $('pdf').disabled = true;
  $('pdf-problem').textContent = '';
  try {
    const rows = [...$('facts').rows].map((r) => [...r.cells].map((c) => c.textContent));
    await keepPdf(await makeSheet({
      title: $('who').textContent, details: 'பத்துப் பொருத்தம் · Marriage matching', count: $('count').textContent,
      note: [$('verdict'), $('near')].map((p) => p.textContent.trim()).filter(Boolean).join(' '), footer: 'naazhigai.inaivuit.com/porutham',
      sections: [
        { heading: 'இருவரின் விவரம்', en: 'The two birth stars', rows },
        { heading: 'பத்துப் பொருத்தங்கள்', en: 'The ten matches', items: [...$('ten').children].map((li) => ({
          title: `${li.querySelector('b').textContent}: ${li.querySelector('em').textContent}`,
          ta: `${li.querySelector('.about').textContent}. ${li.querySelector('.why').textContent}`, en: li.querySelector('[lang=en]').textContent })) },
        { fine: $('belief').textContent }, { fine: $('method').textContent },
      ],
    }), 'porutham.pdf');
  } catch { $('pdf-problem').textContent = 'PDF உருவாக்க முடியவில்லை. மீண்டும் முயலுங்கள். (The PDF could not be made. Please try again.)'; }
  $('pdf').disabled = false;
});

const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
globalThis.NaazhigaiAndroid?.setPaper(paper, matchMedia('(prefers-color-scheme: dark)').matches);
$('show').disabled = false; // until now a tap would have reloaded the page with the details in its address
