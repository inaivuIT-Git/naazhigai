import test from 'node:test';
import assert from 'node:assert/strict';
import { momentIn } from './birth.js';
import { PLANETS, SIGNS, chartAt, dasaFrom, lagnaAt, sidereal } from './chart.js';
import { adaippu, adaippuNote, birthPalan, passingPalan, remembrance } from './palan.js';
import { pdf } from './sheet.js';
import { A, STARS, ayanamsa, norm } from './panchang.js';

const CHENNAI = { lat: 13.08, lng: 80.27 };
// NASA JPL Horizons, apparent ecliptic longitude of date, 12:00 UT.
const JPL = {
  '1935-06-21': { sun: 89.179966, mercury: 89.5666112, venus: 134.323678, moon: 331.2421465, mars: 192.6143458, jupiter: 224.0316633, saturn: 340.2236213 },
  '1992-08-14': { sun: 141.9361048, mercury: 126.0800477, venus: 158.8944034, moon: 333.5365527, mars: 72.4291607, jupiter: 167.8259951, saturn: 314.6084446 },
  '2024-02-29': { sun: 340.3876192, mercury: 341.3801857, venus: 315.8741115, moon: 214.4321347, mars: 312.5299949, jupiter: 41.229101, saturn: 339.8520949 },
};
test('planets stand where NASA says', () => {
  for (const [day, want] of Object.entries(JPL)) for (const key in want) {
    const at = new Date(`${day}T12:00:00Z`);
    assert.ok(Math.abs(norm(sidereal(key, at) + ayanamsa(at) - want[key] + 180) - 180) < 0.005, `${day} ${key}`);
  }
});
test('the லக்னம் is the point on the eastern horizon', () => {
  for (const [lat, lng] of [[13.08, 80.27], [51.5, -0.13], [-33.87, 151.2], [60, 10.7]]) for (let h = 0; h < 24; h += 2) {
    const at = new Date(Date.UTC(2001, 2, 9, h)), lon = norm(lagnaAt(at, lat, lng) + ayanamsa(at)) * Math.PI / 180, tilt = 23.4391 * Math.PI / 180;
    const ra = Math.atan2(Math.sin(lon) * Math.cos(tilt), Math.cos(lon)) * 12 / Math.PI, dec = Math.asin(Math.sin(lon) * Math.sin(tilt)) * 180 / Math.PI;
    const seen = A.Horizon(at, new A.Observer(lat, lng, 0), (ra + 24) % 24, dec);
    assert.ok(Math.abs(seen.altitude) < 0.01 && seen.azimuth < 180, `${lat} ${h}`);
  }
});
test('ராகு and கேது face each other, and the periods follow on for 120 years', () => {
  const at = momentIn('1992-08-14', '19:45', 'Asia/Kolkata'), { planets: p } = chartAt(at, 9.93, 78.12), d = dasaFrom(+at, p.moon.lon);
  assert.equal((p.rahu.sign + 6) % 12, p.ketu.sign);
  assert.deepEqual([d[0].lord, +d[0].from, d.length], ['rahu', +at, 9]); // சதயம் is ruled by ராகு
  for (let i = 1; i < 9; i++) assert.equal(+d[i].from, +d[i - 1].until);
  assert.equal(new Set(d.map((x) => x.lord)).size, 9);
  assert.equal(SIGNS[p.saturn.sign], 'மகரம்');
  assert.ok(p.saturn.retro && p.saturn.state === 'own');
});
test('every birth gets good and careful points, in both languages', () => {
  for (let i = 0; i < 400; i++) {
    const at = new Date(Date.UTC(1940, 0, 1) + i * 79.37 * 86400000), c = chartAt(at, CHENNAI.lat, CHENNAI.lng), r = birthPalan(c, new Date('2027-01-02'));
    assert.ok(r.good.length && r.careful.length);
    for (const x of [...r.good, ...r.careful]) assert.ok(x.title && x.ta && x.en && !/undefined/.test(x.title + x.ta + x.en));
    for (const k in PLANETS) assert.ok(c.planets[k].house >= 1 && c.planets[k].house <= 12);
    for (const x of [adaippuNote(c.planets.moon), ...passingPalan(c, 11).good]) assert.ok(x.title && x.ta && x.en && !/undefined/.test(x.title + x.ta + x.en));
  }
});
test('remembrance: the same Tamil month and திதி, the later one if there are two', () => {
  const at = momentIn('2018-10-19', '10:00', 'Asia/Kolkata'); // ஐப்பசி வளர்பிறை தசமி
  const days = remembrance(at, CHENNAI, new Date('2019-01-01')).map((d) => d.date.toISOString().slice(0, 10));
  assert.equal(days.length, 3);
  assert.equal(days[0], '2019-11-06');
  // Never in the past, and the day itself still counts in the morning.
  assert.equal(remembrance(at, CHENNAI, new Date('2019-11-06T03:00:00Z'))[0].date.toISOString().slice(0, 10), '2019-11-06');
});
test('அடைப்பு: the 13 stars and months in Tamil almanacs', () => {
  const by = {};
  STARS.forEach((name, i) => { (by[adaippu(i)] ??= []).push(name); });
  assert.deepEqual(by[6], ['அவிட்டம்', 'சதயம்', 'பூரட்டாதி', 'உத்திரட்டாதி', 'ரேவதி']);
  assert.deepEqual(by[4], ['ரோகிணி']);
  assert.deepEqual(by[3], ['கார்த்திகை', 'உத்திரம்']);
  assert.deepEqual(by[2], ['மிருகசீரிடம்', 'புனர்பூசம்', 'சித்திரை', 'விசாகம்', 'உத்திராடம்']);
  assert.equal(by[0].length, 14);
  assert.match(adaippuNote({ star: 13, paadam: 4 }).title, /^2 மாதம்/);
  assert.match(adaippuNote({ star: 0, paadam: 1 }).title, /இல்லை/);
});
test('the PDF lists where each of its parts really begins', () => {
  const file = pdf([new Uint8Array([255, 216, 255, 217]), new Uint8Array(300).fill(10)], 'மீனா'), text = Buffer.from(file).toString('latin1');
  const table = Number(/startxref\n(\d+)/.exec(text)[1]);
  assert.equal(text.slice(table, table + 4), 'xref');
  const starts = [...text.slice(table).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  assert.equal(starts.length, 9); // three, and three for each page
  starts.forEach((from, i) => assert.ok(text.startsWith(`${i + 1} 0 obj`, from)));
  assert.ok(text.includes('/Count 2') && text.includes('<feff0bae0bc00ba90bbe>'));
});
