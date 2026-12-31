import test from 'node:test';
import assert from 'node:assert/strict';
import { birthDetails, momentIn } from './birth.js';
import { JAAMAM, NAZHIGAI_MS, POZHUTHU, solarDay } from './nazhigai.js';
import { MONTHS } from './panchang.js';
import { PLACES, zoneOf } from './places.js';
import { SKIES } from './settings.js';

const CHENNAI = 'சென்னை (Chennai)';
const iso = (date, time, zone) => momentIn(date, time, zone).toISOString().slice(0, 16);

test('birth times are read in the birthplace, with the clock changes of that year', () => {
  assert.equal(iso('1990-05-10', '14:30', 'Asia/Kolkata'), '1990-05-10T09:00');
  assert.equal(iso('1943-06-01', '12:00', 'Asia/Kolkata'), '1943-06-01T05:30'); // wartime, +6:30
  assert.equal(iso('1998-01-10', '12:00', 'Asia/Colombo'), '1998-01-10T06:00'); // +6 from late 1996 to 2006
  assert.equal(iso('1990-01-10', '12:00', 'Asia/Colombo'), '1990-01-10T06:30');
  assert.equal(iso('1975-01-10', '12:00', 'Asia/Singapore'), '1975-01-10T04:30'); // +7:30 until 1982
  assert.equal(iso('2000-07-01', '12:00', 'Europe/London'), '2000-07-01T11:00');
  assert.equal(iso('2000-07-01', '00:15', 'America/New_York'), '2000-07-01T04:15');
});

test('நாழிகை counts from that day\'s sunrise', () => {
  const b = birthDetails({ date: '2026-12-28', time: '16:30', city: CHENNAI });
  assert.equal(+b.day.start, +b.day.solar.sunrise);
  assert.ok(Math.abs(b.t.total - (b.at - b.day.solar.sunrise) / NAZHIGAI_MS) < 1e-9);
  assert.equal(b.t.nazhigai, 25); // sunrise about 6:28
  assert.equal(JAAMAM[b.t.jaamam], 'பகல் நான்காம் ஜாமம்');
  assert.deepEqual([MONTHS[b.tamil.month], b.tamil.day, b.weekday, b.earlier], ['மார்கழி', 13, 1, false]);
});

test('before sunrise it is still the previous day', () => {
  const b = birthDetails({ date: '2026-12-28', time: '05:00', city: CHENNAI });
  assert.deepEqual([b.tamil.day, b.weekday, b.earlier, b.t.nazhigai > 54], [12, 0, true, true]);
  assert.equal(birthDetails({ date: '2026-12-28', time: '00:00', city: CHENNAI }).weekday, 0);
});

test('every city works for old and new births, at every part of the day', () => {
  for (const city in PLACES) {
    assert.doesNotThrow(() => new Intl.DateTimeFormat('en', { timeZone: zoneOf(city) }));
    for (const date of ['1935-06-21', '1968-12-21', '1999-03-03', '2024-02-29']) {
      const seen = new Set();
      for (const time of ['00:00', '04:00', '07:30', '11:00', '15:00', '20:00', '23:59']) {
        const b = birthDetails({ date, time, city });
        assert.ok(b.t.total >= 0 && b.t.total < 60 && b.star && b.thithi && b.tamil.day >= 1 && b.tamil.day <= 32, `${city} ${date} ${time}`);
        assert.ok(Math.abs(b.at - Date.parse(`${date}T${time}:00Z`)) <= 14 * 3600000);
        seen.add(b.t.pozhuthu);
      }
      assert.ok(seen.size >= 4, city);
    }
  }
});

test('sunrise agrees with the astronomy library back to 1930', async () => {
  const A = globalThis.Astronomy ?? (await import('./vendor/astronomy.min.js')).default;
  for (const city of [CHENNAI, 'யாழ்ப்பாணம் (Jaffna)', 'இலண்டன் (London)', 'சிட்னி (Sydney)']) {
    const [lat, lng] = PLACES[city];
    for (let y = 1930; y <= 2026; y += 6) for (const m of [0, 3, 6, 9]) {
      const { sunrise } = solarDay(new Date(Date.UTC(y, m, 15, 12) - (lng / 15) * 3600000), lat, lng);
      const real = A.SearchRiseSet('Sun', new A.Observer(lat, lng, 0), 1, new Date(sunrise - 3 * 3600000), 1).date;
      assert.ok(Math.abs(sunrise - real) < 3 * 60000, `${city} ${y}-${m + 1}: ${(sunrise - real) / 60000} min`);
    }
  }
});

test('every சிறுபொழுது has a sky, with readable words', () => {
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  for (const p of POZHUTHU) for (const k of ['ink', 'accent']) {
    const [a, b] = [lum(SKIES[p].paper), lum(SKIES[p][k])].sort((x, y) => y - x);
    assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${p} ${k}`);
  }
});
