// The clock faces. Each one is `(svg, ctx) => ({ paint, frame })`:
//   paint(t, picked)         runs once a second
//   frame(t, ms)             runs every animation frame; ms is 0–999 within the second
// ctx: { s: settings, num, colour(n), pick(i), day, kaalam }
//   day comes from dayAround(); kaalam is [{ key, name, a, b }] with a and b in நாழிகை.
// A face is built again whenever a setting or the day changes.
import { NAZHIGAI_MS, JAAMAM } from './nazhigai.js';

const NS = 'http://www.w3.org/2000/svg';
function add(parent, tag, attrs = {}, text) {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (text != null) el.textContent = text;
  parent.append(el);
  return el;
}
/** Point on a circle, `n` sixtieths of a turn clockwise from the top. */
function point(n, r) {
  const a = (n / 60) * 2 * Math.PI;
  return [+(r * Math.sin(a)).toFixed(3), +(-r * Math.cos(a)).toFixed(3)];
}
/** Ring segment from `a` to `b` sixtieths, between radii r0 and r1. */
const segment = (a, b, r0, r1) =>
  `M${point(a, r0)} L${point(a, r1)} A${r1} ${r1} 0 0 1 ${point(b, r1)} L${point(b, r0)} A${r0} ${r0} 0 0 0 ${point(a, r0)} Z`;
const tick = (parent, n, r0, r1, cls) => {
  const [x1, y1] = point(n, r0), [x2, y2] = point(n, r1);
  return add(parent, 'line', { x1, y1, x2, y2, class: cls });
};
const label = (parent, n, r, text, cls) => {
  const [x, y] = point(n, r);
  return add(parent, 'text', { x, y, class: cls }, text);
};
const turn = (el, sixtieths) => el.setAttribute('transform', `rotate(${sixtieths * 6})`);
const lit = (ms) => (ms < 500 ? 1 : 0.1);
const range = (n) => Array.from({ length: n }, (_, i) => i);

/** ராகு காலம், எமகண்டம் and குளிகை as coloured bands. */
const bands = (svg, kaalam, r0, r1) => kaalam.forEach(({ key, a, b }) =>
  add(svg, 'path', { d: segment(a, b, r0, r1), class: `band ${key}` }));

/** Day pie: 60 slices, with a small நிமிடம் dial inside. */
function wheel(svg, { s, num, colour, pick, day, kaalam }) {
  const R = 150;
  const pie = add(svg, 'g', { class: 'wedges' });
  const wedges = range(60).map((i) => {
    const el = add(pie, 'path', { d: segment(i, i + 1, 80, R), fill: colour(i + 0.5) });
    el.addEventListener('click', () => pick(i));
    tick(svg, i, R, i % 5 ? R + 4 : R + 7, i % 5 ? 'tick' : 'tick major');
    return el;
  });
  const jaamams = !s.jaamam ? [] : JAAMAM.map((_, i) => {
    tick(svg, day.bounds[i], 84, R, 'jaamam-line');
    return label(svg, (day.bounds[i] + day.bounds[i + 1]) / 2, 116, `${i < 4 ? 'பகல்' : 'இரவு'} ${num(i % 4 + 1)}`, 'jaamam-text');
  });
  bands(svg, kaalam, 138, 149);
  for (let n = 5; n <= 60; n += 5) label(svg, n, 172, num(n), 'num');
  if (s.regular) {
    // Ordinary hours sit 2.5 நாழிகை apart from wherever the day begins.
    const h = new Date(day.start);
    h.setMinutes(0, 0, 0);
    if (h < day.start) h.setTime(h.getTime() + 3600000);
    for (let i = 0; i < 24; i++, h.setTime(h.getTime() + 3600000)) {
      label(svg, (h - day.start) / NAZHIGAI_MS, 197, h.getHours() % 12 || 12, 'hour');
    }
  }

  const hand = add(svg, 'path', { class: 'hand', d: 'M-6 -86 L0 -146 L6 -86 Z' });
  const vinadi = s.vinadi && add(svg, 'g');
  if (vinadi) {
    add(vinadi, 'path', { class: 'hand', d: 'M-1.5 -80 L-1.5 -132 L1.5 -132 L1.5 -80 Z' });
    add(vinadi, 'circle', { class: 'hand', cy: -136, r: 5 });
  }
  add(svg, 'circle', { r: 84, class: 'paper' });
  const seconds = !s.seconds ? [] : range(60).map((i) => {
    const [cx, cy] = point(i, 76);
    return add(svg, 'circle', { cx, cy, r: 2, class: 'dot' });
  });
  for (let n = 1; n <= 24; n++) {
    tick(svg, n * 2.5, 68, n % 6 ? 65 : 63, 'tick');
    if (n % 6 === 0) label(svg, n * 2.5, 50, num(n), 'num small');
  }
  const minute = add(svg, 'path', { class: 'hand', d: 'M-3 12 L-3 -30 L0 -39 L3 -30 L3 12 Z' });
  add(svg, 'circle', { class: 'hand', r: 6 });

  return {
    paint(t, picked) {
      wedges.forEach((el, i) => {
        el.classList.toggle('ahead', i > t.nazhigai);
        el.classList.toggle('picked', i === picked);
      });
      if (picked !== null) pie.append(wedges[picked]); // keep its outline above its neighbours
      jaamams.forEach((el, i) => el.classList.toggle('now', i === t.jaamam));
      seconds.forEach((el, i) => {
        el.setAttribute('class', `dot ${i === t.second ? 'now' : i < t.second ? 'past' : ''}`);
        el.setAttribute('r', i === t.second ? 4.5 : 2);
        el.removeAttribute('opacity');
      });
    },
    frame(t, ms) {
      turn(hand, t.total);
      // நிமிடம் and விநாடி both take one turn per நாழிகை, so they share one direction.
      turn(minute, t.minuteTotal * 2.5);
      if (vinadi) turn(vinadi, t.minuteTotal * 2.5);
      if (s.seconds) seconds[t.second].setAttribute('opacity', lit(ms));
    },
  };
}

/** Familiar two-hand clock: short hand நாழிகை, long hand நிமிடம், thin hand நொடி. */
function classic(svg, { s, num, colour, kaalam }) {
  add(svg, 'circle', { r: 194, class: 'plate' });
  range(60).forEach((i) => add(svg, 'path', { d: segment(i, i + 1.04, 194, 203), fill: colour(i + 0.5) }));
  bands(svg, kaalam, 186, 193);
  // Outer track: 24 நிமிடம் for the long hand.
  for (let n = 1; n <= 24; n++) {
    if (n % 4) tick(svg, n * 2.5, 174, 182, 'tick');
    else label(svg, n * 2.5, 178, num(n), 'num small soft');
  }
  // Inner track: 60 marks for the நாழிகை and நொடி hands.
  range(60).forEach((i) => tick(svg, i, i % 5 ? 152 : 146, 157, i % 5 ? 'tick' : 'tick major'));
  for (let n = 5; n <= 60; n += 5) label(svg, n, 126, num(n), 'num big');
  const jaamam = s.jaamam && add(svg, 'text', { y: 62, class: 'num small soft jaamam-name' });

  const naz = add(svg, 'path', { class: 'hand', d: 'M-5 18 L-6.5 -62 L0 -104 L6.5 -62 L5 18 Z' });
  const minute = add(svg, 'g');
  add(minute, 'path', { class: 'hand', d: 'M-3 24 L-3.5 -150 L0 -167 L3.5 -150 L3 24 Z' });
  if (s.vinadi) add(minute, 'circle', { class: 'hand', cy: -154, r: 5 }); // crosses the 60 marks: விநாடி
  const second = s.seconds && add(svg, 'g');
  let tip;
  if (second) {
    add(second, 'path', { class: 'second-hand', d: 'M0 30 L0 -138' });
    tip = add(second, 'circle', { class: 'accent', cy: -143, r: 5.5 });
  }
  add(svg, 'circle', { class: 'hand', r: 8 });
  if (second) add(svg, 'circle', { class: 'accent', r: 4 });
  return {
    paint(t) { if (jaamam) jaamam.textContent = JAAMAM[t.jaamam]; },
    frame(t, ms) {
      turn(naz, t.total);
      turn(minute, t.minuteTotal * 2.5);
      if (second) { turn(second, t.second); tip.setAttribute('opacity', lit(ms)); }
    },
  };
}

/** Three rings that fill up: நாழிகை outside, நிமிடம், then நொடி. */
function rings(svg, { s, num, colour, kaalam }) {
  const ring = (count, r0, r1, fill) => range(count).map((i) => {
    const w = 60 / count, gap = 0.12;
    return add(svg, 'path', { d: segment(i * w + gap, (i + 1) * w - gap, r0, r1), ...fill(i) });
  });
  const naz = ring(60, 154, 182, (i) => ({ fill: colour(i + 0.5) }));
  const min = ring(24, 124, 146, () => ({ class: 'accent' }));
  const sec = s.seconds ? ring(60, 106, 116, () => ({ class: 'inkfill' })) : [];
  for (let n = 5; n <= 60; n += 5) label(svg, n, 195, num(n), 'num small');
  bands(svg, kaalam, 147, 152.5);
  const big = add(svg, 'text', { y: -28, class: 'huge' });
  add(svg, 'text', { y: 18, class: 'num' }, 'நாழிகை');
  const small = add(svg, 'text', { y: 50, class: 'num mid' });
  const fill = (els, now) => els.forEach((el, i) => el.setAttribute('opacity', i <= now ? 1 : 0.18));
  return {
    paint(t) {
      fill(naz, t.nazhigai);
      naz.forEach((el, i) => el.classList.toggle('current', i === t.nazhigai));
      fill(min, t.minute);
      fill(sec, t.second);
      big.textContent = num(t.nazhigai);
      small.textContent = s.seconds ? `${num(t.minute)} : ${num(t.second)}` : `${num(t.minute)} நிமிடம்`;
    },
    frame(t, ms) { if (s.seconds) sec[t.second].setAttribute('opacity', lit(ms)); },
  };
}

/** நாழிகை வட்டில்: water drips once a second and fills the vessel in one நாழிகை. */
function vattil(svg, { s, num, colour, kaalam }) {
  const dots = range(60).map((i) => {
    const [cx, cy] = point(i + 0.5, 180);
    return add(svg, 'circle', { cx, cy, r: 5, fill: colour(i + 0.5) });
  });
  for (let n = 5; n <= 60; n += 5) label(svg, n, 197, num(n), 'num small');

  bands(svg, kaalam, 163, 169);

  const TOP = -42, BOTTOM = 102; // water level at 24 and at 0 நிமிடம்
  const vessel = 'M-88 -56 C-84 10 -78 70 -58 102 L58 102 C78 70 84 10 88 -56 Z';
  const defs = add(svg, 'defs');
  add(add(defs, 'clipPath', { id: 'vessel' }), 'path', { d: vessel });
  add(svg, 'path', { d: vessel, class: 'glass' });
  const inside = add(svg, 'g', { 'clip-path': 'url(#vessel)' });
  const water = add(inside, 'rect', { x: -100, width: 200, height: 200, class: 'water' });
  const surface = add(inside, 'rect', { x: -100, width: 200, height: 3, class: 'surface' });
  for (let n = 1; n <= 24; n++) {
    const y = BOTTOM - (n / 24) * (BOTTOM - TOP), long = n % 6 === 0;
    add(inside, 'line', { x1: long ? -20 : -10, x2: long ? 20 : 10, y1: y, y2: y, class: 'level' });
    if (long) add(svg, 'text', { x: 36, y, class: 'num small halo' }, num(n));
  }
  add(svg, 'path', { d: 'M-94 -56 C-88 12 -82 72 -61 106 L61 106 C82 72 88 12 94 -56', class: 'copper-line' });
  add(svg, 'path', { d: 'M-46 106 L46 106 L54 118 L-54 118 Z', class: 'copper' });
  // Small pot above, with its spout.
  add(svg, 'path', { d: 'M-30 -150 L30 -150 L26 -141 C54 -130 46 -98 12 -92 L4 -84 L-4 -84 L-12 -92 C-46 -98 -54 -130 -26 -141 Z', class: 'copper' });
  const drop = s.seconds && add(svg, 'path', { d: 'M0 -7 C4 0 5 2 5 4.5 A5 5 0 0 1 -5 4.5 C-5 2 -4 0 0 -7 Z', class: 'drop' });
  const big = add(svg, 'text', { y: 142, class: 'num big' });
  return {
    paint(t) {
      dots.forEach((el, i) => {
        el.setAttribute('opacity', i <= t.nazhigai ? 1 : 0.25);
        el.setAttribute('r', i === t.nazhigai ? 8 : 5);
        el.classList.toggle('current', i === t.nazhigai);
      });
      big.textContent = `${num(t.nazhigai)} நாழிகை`;
    },
    frame(t, ms, still) {
      const y = BOTTOM - (t.minuteTotal / 24) * (BOTTOM - TOP);
      water.setAttribute('y', y);
      surface.setAttribute('y', y - 1.5);
      if (!drop) return;
      const fall = still ? 0.1 : Math.min(1, ms / 700) ** 2;
      drop.setAttribute('transform', `translate(0 ${-76 + fall * (y + 76)})`);
      drop.setAttribute('opacity', !still && ms > 700 ? 0 : 1);
    },
  };
}

export const FACES = { wheel, classic, rings, vattil };
