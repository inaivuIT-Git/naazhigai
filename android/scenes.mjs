// Draws the live wallpaper's ஐந்திணை landscapes and writes them as shapes to res/raw/scenes.json, which
// Wallpaper.java paints. Run after a change: node android/scenes.mjs   To look at them: open android/scenes.html
// through a local web server.
//
// A scene is 1080 x 2400, painted in order:
//   sky     [[height, colour], ...]
//   layers  { c: [top colour, bottom colour], y: [top, bottom], p: [[x,y,...], ...] }  filled shapes
//           { c, w: width, l: [[x,y,...], ...] }                                       lines
//   sea     where the sun and moon go under, so they are painted before the layers
//   fx      { kind, c, pts: [[x, y, size, phase 0-1], ...] }  kind: glow, fly, drift, birds, shimmer
import { writeFileSync } from 'node:fs';
const W = 1080, H = 2400, { sin, cos, PI, round } = Math;

function random(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
const range = (n) => Array.from({ length: n }, (_, i) => i);
const oval = (x, y, rx, ry, turn = 0, n = 18) => range(n).flatMap((i) => {
  const a = (i / n) * 2 * PI, u = rx * cos(a), v = ry * sin(a);
  return [x + u * cos(turn) - v * sin(turn), y + u * sin(turn) + v * cos(turn)];
});
/** Land from edge to edge, down to the bottom. `at(x)` is its height. Edges meet, so it can repeat sideways mirrored. */
const land = (at, step = 12) => [...range(W / step + 1).flatMap((i) => [i * step, at(i * step)]), W, H, 0, H];
const wavy = (y, tall, seed, rough = 4) => {
  const r = random(seed), parts = range(rough).map((k) => [(k + 1) * (1 + r()), r() * 6.28, tall / (k + 1.2)]);
  return (x) => y + parts.reduce((s, [f, p, a]) => s + a * sin((x / W) * PI * f + p), 0);
};
const peaks = (y, tall, seed, count) => {
  const r = random(seed), pts = range(count + 1).map((i) => [(i / count) * W, y - (i % 2 ? tall * (.6 + .4 * r()) : tall * .18 * r())]);
  const jag = wavy(0, tall * .035, seed + 9, 14);
  return (x) => { const i = Math.min(count - 1, Math.floor((x / W) * count)), [x0, y0] = pts[i], [x1, y1] = pts[i + 1], f = (x - x0) / (x1 - x0); return y0 + (y1 - y0) * f + jag(x) * sin(PI * f); };
};
const fill = (c, ...p) => {
  let a = H, b = 0;
  for (const s of p) for (let i = 1; i < s.length; i += 2) { a = Math.min(a, s[i]); b = Math.max(b, s[i]); }
  return { c: Array.isArray(c) ? c : [c, c], y: [round(a), round(Math.min(b, H))], p: p.map((s) => s.map(round)) };
};
const lines = (c, w, ...l) => ({ c: [c, c], w, l: l.map((s) => s.map(round)) });

/** Coconut palm: a leaning trunk and drooping fronds. */
function palm(x, y, tall, lean, seed) {
  const r = random(seed), w = tall * .021, path = range(13).map((i) => { const f = i / 12; return [x + lean * f * f, y - tall * f, w * (1.5 - f * .7)]; });
  const trunk = [...path.flatMap(([a, b, t]) => [a - t, b]), ...path.toReversed().flatMap(([a, b, t]) => [a + t, b])];
  const [tx, ty] = [x + lean, y - tall], size = tall * .36;
  const fronds = range(11).map((i) => {
    const a = PI * (1.12 - i * .124) + (r() - .5) * .12, reach = size * (.85 + r() * .3), up = [], down = [];
    for (let k = 0; k <= 12; k++) {
      const f = k / 12, cx = tx + cos(a) * reach * f, cy = ty - sin(a) * reach * f * .75 + reach * .62 * f * f, t = size * .13 * sin(PI * Math.min(1, f * .94 + .06)) * (k % 2 ? 1 : .55);
      up.push(cx, cy - t * .35); down.unshift(cx, cy + t);
    }
    const flip = []; for (let k = 0; k < down.length; k += 2) flip.push(down[k], down[k + 1]);
    return [...up, ...flip];
  });
  const nuts = range(4).map((i) => oval(tx + (i - 1.5) * w * 1.7, ty + w * 1.6 + (i % 2) * w, w * 1.15, w * 1.3, 0, 10));
  return [trunk, ...fronds, ...nuts];
}
/** Broad shade tree. */
function tree(x, y, tall, seed) {
  const r = random(seed), w = tall * .045;
  const crown = range(15).map((i) => { const a = r() * 6.28, d = tall * .27 * r() ** .5; return oval(x + cos(a) * d * 1.45, y - tall * .72 + sin(a) * d * .75, tall * (.14 + r() * .09), tall * (.10 + r() * .05), 0, tall > 400 ? 32 : 12); });
  return [[x - w * 1.5, y, x - w * .6, y - tall * .6, x + w * .6, y - tall * .6, x + w * 1.6, y], ...crown];
}
/** Leafless tree, as lines by thickness. */
function bare(c, x, y, tall, seed) {
  const r = random(seed), by = new Map();
  (function grow(x0, y0, a, len, depth) {
    const x1 = x0 + cos(a) * len, y1 = y0 - sin(a) * len, w = round(tall * .035 * .62 ** (6 - depth)) + 1;
    by.set(w, [...(by.get(w) ?? []), [x0, y0, (x0 + x1) / 2 + (r() - .5) * len * .16, (y0 + y1) / 2, x1, y1]]);
    if (depth > 0) for (const turn of r() < .25 ? [-.5, .05, .55] : [-.42, .46]) grow(x1, y1, a + turn * (.7 + r() * .7), len * (.66 + r() * .16), depth - 1);
  })(x, y, PI / 2 + .08, tall * .27, 6);
  return [...by].map(([w, l]) => lines(c, w, ...l));
}
/** கள்ளி: a column cactus-like spurge. */
const kalli = (x, y, tall) => {
  const w = tall * .085, arm = (dx, from, up) => [[x, y - from - w, x + dx, y - from - w, x + dx, y - from + w * .8, x, y - from + w * .8], oval(x + dx, y - from, w * .95, w * .95), [x + dx - w * .9, y - from, x + dx - w * .9, y - from - up, x + dx + w * .9, y - from - up, x + dx + w * .9, y - from], oval(x + dx, y - from - up, w * .9, w * 1.2)];
  return [[x - w, y, x - w, y - tall, x + w, y - tall, x + w, y], oval(x, y - tall, w, w * 1.4), ...arm(-tall * .27, tall * .38, tall * .3), ...arm(tall * .25, tall * .5, tall * .26)];
};
const flower = (x, y, r, petals, turn = 0, fat = .42) => range(petals).map((i) => { const a = turn + (i / petals) * 2 * PI; return oval(x + cos(a) * r * .55, y + sin(a) * r * .55, r * .55, r * fat * .6, a, 10); });
const grass = (at, count, tall, seed) => { const r = random(seed); return range(count).map(() => { const x = r() * W, y = at(x) + 6, h = tall * (.5 + r() * .6), lean = (r() - .5) * h * .6, w = 3 + r() * 3; return [x - w, y, x + lean, y - h, x + w, y]; }); };
const stars = (seed, count, low) => { const r = random(seed); return { kind: 'glow', c: '#fff6dc', pts: range(count).map(() => [round(r() * W), round(r() ** 1.2 * low), +(1.5 + r() ** 3 * 4.5).toFixed(1), +r().toFixed(2)]) }; };
const scatter = (kind, c, seed, count, [x0, x1], [y0, y1], [s0, s1]) => { const r = random(seed); return { kind, c, pts: range(count).map(() => [round(x0 + r() * (x1 - x0)), round(y0 + r() * (y1 - y0)), +(s0 + r() * (s1 - s0)).toFixed(1), +r().toFixed(2)]) }; };

/** மருதம்: paddy fields, a pond with lotus, coconut palms. Dawn, and again in full morning light. */
function marudham(day) {
  const c = day ? { far: ['#8fb7a4', '#b6cfa8'], mid: ['#5f9a63', '#7fae5c'], bund: '#4a7a3a', rows: ['#7fbf4a', '#5da03c', '#8ccb54', '#4f9438'], water: ['#bfe3ea', '#79b9cf'], palm: '#2f5a34', near: ['#2f6b34', '#1c4a28'], leaf: '#2d7a48', petal: '#f07aa0', heart: '#ffd76a', hut: '#8a5a36', roof: '#c9a05c' }
    : { far: ['#4a4a78', '#6f6590'], mid: ['#33425f', '#3d5563'], bund: '#1f3340', rows: ['#36585a', '#2b4a50', '#3f6660', '#264348'], water: ['#e8a994', '#6d6b97'], palm: '#141f30', near: ['#16283a', '#0b1622'], leaf: '#1d4047', petal: '#d98aa6', heart: '#ffd9a0', hut: '#1c2433', roof: '#2c3040' };
  const top = 1500, field = [];
  for (let i = 0; i < 7; i++) { // strips that widen as they come closer
    const a = top + 520 * (i / 7) ** 1.7, b = top + 520 * ((i + 1) / 7) ** 1.7, tilt = 22 * (i / 7 + .4);
    field.push(fill(i === 2 || i === 4 ? c.water : [c.rows[i % 4], c.rows[(i + 1) % 4]], [0, a + tilt, W, a - tilt, W, b - tilt + 4, 0, b + tilt + 4]));
    field.push(lines(c.bund, 3 + i * 1.6, [0, a + tilt, W, a - tilt]));
    if (i !== 2 && i !== 4 && i > 0) {
      const r = random(i + 40), h = 9 + i * 7;
      field.push(fill(c.rows[(i + 2) % 4], ...range(80).map((k) => { const x = (k + r()) * W / 80, y = a + (b - a) * (.35 + .6 * r()); return [x - 2 - i, y, x + (r() - .5) * h * .7, y - h, x + 2 + i, y]; })));
    }
  }
  const r = random(5), pads = range(13).map(() => [80 + r() * 920, 2120 + r() * 210, 34 + r() * 34]), blooms = [[250, 2150, 50], [720, 2205, 62], [470, 2290, 54], [930, 2120, 40]];
  return {
    sky: day ? [[0, '#5fb0dc'], [.35, '#a9d8ea'], [.6, '#fdeec4'], [1, '#fbe2a8']] : [[0, '#1c2350'], [.28, '#4b4580'], [.48, '#b56c86'], [.62, '#f3b184'], [1, '#f6c79a']],
    sea: 1470,
    layers: [
      fill(c.far, land(wavy(1370, 60, 3))),
      fill(c.mid, land(wavy(1455, 26, 11, 6)), ...range(9).flatMap((i) => tree(60 + i * 121 + (i % 3) * 18, 1482, 80 + (i % 4) * 22, 60 + i))),
      ...field,
      fill(c.hut, [708, 1600, 708, 1540, 822, 1540, 822, 1600]), fill(c.roof, [688, 1546, 765, 1472, 842, 1546]),
      fill(c.palm, ...palm(150, 1660, 560, 70, 1), ...palm(250, 1700, 430, -50, 2), ...palm(935, 1720, 620, -80, 3)),
      fill(c.water, land((x) => 2050 + 10 * sin(x / 90))),
      fill(c.leaf, ...pads.map(([x, y, s]) => oval(x, y, s * 1.35, s * .5))),
      fill(c.petal, ...blooms.flatMap(([x, y, s]) => range(7).map((i) => { const a = PI * (.08 + i * .14); return oval(x + cos(a) * s * .5, y - 8 - sin(a) * s * .5, s * .6, s * .2, -a, 12); }))),
      fill(c.heart, ...blooms.map(([x, y, s]) => oval(x, y - 12, s * .2, s * .12))),
      fill(c.near, ...grass(() => 2400, 60, 190, 8)),
    ],
    fx: day ? [scatter('birds', '#46606a', 3, 7, [0, W], [700, 1000], [14, 24]), scatter('shimmer', '#ffffff', 4, 14, [60, 1020], [2090, 2360], [26, 70])]
      : [stars(2, 60, 800), scatter('shimmer', '#ffd9b8', 4, 14, [60, 1020], [2090, 2360], [26, 70]), scatter('birds', '#251f3d', 9, 5, [0, W], [980, 1180], [12, 18])],
  };
}

/** பாலை: dunes, a leafless tree and கள்ளி under a white noon. */
function paalai() {
  const near = wavy(2090, 60, 29), mid = wavy(1830, 70, 23);
  return {
    sky: [[0, '#e9a94e'], [.3, '#f6cf7c'], [.6, '#fdebb8'], [1, '#fff3cf']], sea: 1500,
    layers: [
      fill(['#e2b27a', '#e9bf88'], land(peaks(1520, 200, 4, 6))),
      fill(['#eebd76', '#e3a65c'], land(wavy(1560, 60, 17))),
      fill(['#e8ab5e', '#d48c43'], land(wavy(1690, 80, 19))),
      ...bare('#6b3d22', 800, 1840, 720, 13),
      fill(['#dc9548', '#c3752f'], land(mid)),
      fill('#7c8a45', ...kalli(215, 1880, 270), ...kalli(345, 1850, 150)),
      fill(['#cc7f37', '#a95a22'], land(near)),
      fill(['#b06a32', '#8d4a1d'], ...range(7).map((i) => oval(110 + i * 143, near(110 + i * 143) + 70 + (i % 3) * 66, 15 + (i % 3) * 7, 9 + (i % 3) * 4))),
      lines('#b8652a', 4, ...range(6).map((k) => range(19).flatMap((i) => [i * 60, 2190 + k * 38 + 12 * sin(i * .8 + k)]))),
      fill('#7a4a22', ...grass(near, 26, 90, 31)),
    ],
    fx: [scatter('birds', '#6b4326', 6, 3, [0, W], [760, 950], [26, 36]), scatter('drift', '#fff4d6', 7, 46, [0, W], [1500, 2380], [2, 5])],
  };
}

/** நெய்தல்: the sea and a boat as the sun goes down. */
function neydhal() {
  const shore = (x) => 2010 + 60 * sin(x / 260 + .6) + 14 * sin(x / 70);
  const wave = (y, tall, len, off) => land((x) => y + tall * sin(x / len + off));
  return {
    sky: [[0, '#3f7fb0'], [.25, '#86b4c4'], [.45, '#f6cf96'], [.62, '#f79a5b'], [1, '#e8743f']], sea: 1500,
    layers: [
      fill(['#f0935a', '#2f7f96'], [0, 1500, W, 1500, W, 2400, 0, 2400]),
      fill(['#c98a68', '#2c7a92'], wave(1590, 5, 60, 0)), fill(['#4c94a0', '#256d86'], wave(1690, 9, 85, 1)), fill(['#3a879b', '#1f6079'], wave(1810, 13, 110, 2)),
      fill('#4a2a22', [640, 1652, 900, 1652, 862, 1702, 690, 1702], [762, 1652, 762, 1440, 770, 1440, 770, 1652]),
      fill(['#fff0d2', '#f1c08c'], [774, 1450, 774, 1640, 888, 1640]), fill(['#e2574a', '#b83f3a'], [758, 1470, 758, 1640, 676, 1640]),
      fill(['#fdf6e6', '#e9f3ee'], land((x) => shore(x) - 18 - 8 * sin(x / 33))),
      fill(['#d9a869', '#b9814a'], land(shore)),
      fill('#c4925a', ...range(16).map((i) => oval(40 + i * 71, 2170 + ((i * 97) % 190), 40, 7))),
      fill('#f8ead2', ...range(7).map((i) => oval(120 + i * 141, 2150 + ((i * 131) % 200), 13, 9, i))),
      fill('#2c2a30', ...palm(90, 2230, 900, 170, 7), ...palm(10, 2260, 640, 90, 8)),
      fill(['#2f4a3a', '#1d3329'], ...range(26).map((i) => { const a = PI * (.1 + .8 * i / 25), s = 190 + (i % 3) * 36; return [960 - 9, 2410, 960 + cos(a) * s * .6 - 7, 2400 - sin(a) * s * .8, 960 + cos(a) * s, 2400 - sin(a) * s * .78, 960 + 9, 2410]; })),
    ],
    fx: [scatter('shimmer', '#ffe3b0', 12, 60, [120, 960], [1520, 1960], [22, 80]), scatter('birds', '#4d3a40', 14, 6, [0, W], [900, 1180], [15, 24])],
  };
}

/** முல்லை: forest and pasture at evening, with jasmine. */
function mullai() {
  const r = random(77), hill = wavy(1960, 34, 53), cow = (x, y, s) => [oval(x, y - 62 * s, 62 * s, 32 * s), oval(x + 74 * s, y - 84 * s, 24 * s, 16 * s, .5), ...[-44, -26, 28, 46].map((d) => [x + (d - 6) * s, y, x + (d - 7) * s, y - 60 * s, x + (d + 7) * s, y - 60 * s, x + (d + 5) * s, y]), [x + 66 * s, y - 96 * s, x + 62 * s, y - 122 * s, x + 74 * s, y - 100 * s], [x + 78 * s, y - 100 * s, x + 88 * s, y - 124 * s, x + 88 * s, y - 96 * s], [x - 58 * s, y - 78 * s, x - 76 * s, y - 30 * s, x - 70 * s, y - 30 * s, x - 52 * s, y - 66 * s]];
  const spots = range(34).map(() => [r() * W, 2080 + r() ** .7 * 300, 15 + r() * 15, r() * 6]);
  return {
    sky: [[0, '#1f1c4a'], [.25, '#4b2f6b'], [.45, '#a2486f'], [.6, '#ee8a62'], [1, '#f2a56b']], sea: 1520,
    layers: [
      fill(['#6a3a68', '#7d4870'], land(wavy(1440, 70, 41))),
      fill(['#3e2c56', '#4a3a5c'], land(wavy(1580, 24, 43)), ...range(12).flatMap((i) => tree(20 + i * 95, 1600 + (i % 2) * 14, 170 + ((i * 37) % 90), 80 + i))),
      fill(['#3a4a54', '#2d4a46'], land(wavy(1700, 30, 47))),
      fill('#1d1a30', ...cow(420, 1790, .95), ...cow(610, 1762, .72), ...cow(300, 1752, .6)),
      fill(['#2a4a42', '#1c3a34'], land(wavy(1800, 26, 49))),
      fill(['#151f2c', '#122a26'], ...tree(890, 2030, 900, 91), ...tree(70, 1990, 640, 95)),
      fill(['#1f4236', '#0f2822'], land(hill)),
      fill('#2f5d46', ...grass(hill, 90, 80, 57), ...spots.flatMap(([x, y, s, a]) => range(3).map((i) => oval(x + cos(a + i * 2.1) * s * 1.7, y + sin(a + i * 2.1) * s * 1.3, s * 1.1, s * .5, a + i * 2.1, 10)))),
      fill('#fdf8ee', ...spots.flatMap(([x, y, s, a]) => flower(x, y, s, 6, a, .5))),
      fill('#f5d77a', ...spots.map(([x, y, s]) => oval(x, y, s * .2, s * .2, 0, 8))),
    ],
    fx: [stars(21, 70, 900), scatter('fly', '#ffe98a', 23, 34, [40, 1040], [1650, 2300], [4, 8]), scatter('birds', '#2a1c40', 24, 5, [0, W], [1000, 1200], [13, 20])],
  };
}

/** குறிஞ்சி: mountains, a waterfall and குறிஞ்சி flowers at midnight. */
function kurinji() {
  const r = random(9), slope = wavy(2010, 60, 71), fall = [548, 1392, 590, 1392, 600, 1560, 630, 1700, 640, 1830, 520, 1830, 540, 1690, 552, 1560];
  const heads = range(30).map(() => [r() * W, 2070 + r() * 290, 22 + r() * 20]).sort((a, b) => a[1] - b[1]);
  return {
    sky: [[0, '#070b22'], [.3, '#121a44'], [.55, '#29386f'], [1, '#41548a']], sea: 1560,
    layers: [
      fill(['#33457c', '#4a5c90'], land(peaks(1480, 420, 61, 6))),
      fill(['#22315f', '#34487a'], land(peaks(1600, 440, 62, 4))),
      fill(['#141f45', '#22345f'], land(peaks(1800, 470, 69, 4))),
      fill(['#1d2a56', '#131f42'], [250, 1870, 330, 1700, 380, 1610, 430, 1470, 500, 1395, 560, 1378, 640, 1386, 700, 1450, 735, 1570, 800, 1660, 850, 1760, 930, 1870]),
      fill(['#2b3b70', '#1c2a57'], [430, 1470, 500, 1395, 548, 1390, 535, 1560, 500, 1690, 505, 1840, 400, 1840, 440, 1650], [592, 1390, 640, 1386, 660, 1470, 650, 1600, 690, 1720, 680, 1840, 640, 1840, 630, 1700, 602, 1560]),
      fill(['#dfeaff', '#8fb0e6'], fall),
      fill('#f4f8ff', [560, 1400, 568, 1400, 572, 1560, 580, 1820, 566, 1820, 562, 1560], [580, 1400, 584, 1400, 596, 1600, 612, 1820, 604, 1820, 588, 1600]),
      fill(['#6e8fce', '#2f4d86'], oval(580, 1838, 190, 30)),
      fill(['#0f1a38', '#122244'], land((x) => 1850 + 26 * sin(x / 130) + (Math.abs(x - 580) < 170 ? 24 : 0)), ...range(15).flatMap((i) => { const x = i * 77, y = 1880, s = 120 + ((i * 53) % 110); return x > 420 && x < 730 ? [] : range(3).map((k) => [x - s * (.26 - k * .06), y - s * k * .3, x, y - s * (.5 + k * .3), x + s * (.26 - k * .06), y - s * k * .3]); })),
      fill(['#0d1c33', '#081222'], land(slope)),
      fill('#1c3a48', ...grass(slope, 80, 90, 73), ...heads.map(([x, y, s]) => [x - 4, y, x - 3, y + s * 3, x + 3, y + s * 3, x + 4, y]), ...heads.flatMap(([x, y, s]) => [oval(x - s * .9, y + s * 1.3, s * .8, s * .26, .5), oval(x + s * .9, y + s * 1.5, s * .8, s * .26, -.5)])),
      fill(['#8d8cf0', '#6a62d6'], ...heads.flatMap(([x, y, s]) => [oval(x, y - s * .1, s * .4, s * .5), ...range(7).map((i) => oval(x + cos(i * .9) * s * .5, y - s * .1 + sin(i * .9) * s * .62, s * .36, s * .42, i, 10))])),
      fill('#c9c6ff', ...heads.flatMap(([x, y, s]) => range(4).map((i) => oval(x + cos(i * 1.6 + 1) * s * .4, y - s * .15 + sin(i * 1.6 + 1) * s * .5, s * .12, s * .15, 0, 8)))),
    ],
    fx: [stars(33, 150, 1250), scatter('glow', '#bfe0ff', 35, 14, [500, 660], [1780, 1850], [4, 9]), scatter('fly', '#d8ff9a', 36, 16, [40, 1040], [1850, 2250], [4, 7])],
  };
}

// In the order of POZHUTHU in nazhigai.js. தொல்காப்பியம் gives மருதம் the hours before and at daybreak; no திணை has
// காலை to itself, so மருதம் carries on into the morning.
const scenes = [
  { thinai: 'மருதம்', ...marudham(true) }, { thinai: 'பாலை', ...paalai() }, { thinai: 'நெய்தல்', ...neydhal() },
  { thinai: 'முல்லை', ...mullai() }, { thinai: 'குறிஞ்சி', ...kurinji() }, { thinai: 'மருதம்', ...marudham(false) },
];
writeFileSync(new URL('./app/src/main/res/raw/scenes.json', import.meta.url), JSON.stringify(scenes));
