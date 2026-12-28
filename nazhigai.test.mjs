import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedStart, solarDay, dayAround, kaalams, weekdayAt, nazhigaiAt, tamilDigits, JAAMAM } from './nazhigai.js';

const at = (h, m = 0, s = 0) => {
  const now = new Date(2026, 11, 28, h, m, s);
  return nazhigaiAt(now, fixedStart(now));
};

test('1 hour is 2.5 நாழிகை', () => {
  assert.equal(at(6).total, 0);
  assert.equal(at(7).total, 2.5);
  assert.equal(at(12).total, 15);
  assert.equal(at(18).total, 30);
  assert.equal(at(0).total, 45);
  assert.equal(at(5, 59, 59).nazhigai, 59);
});

test('நிமிடம், நொடி and pozhuthu', () => {
  assert.equal(at(7).minute, 12);
  assert.equal(at(7).vinadi, 30);
  assert.equal(at(6, 0, 23).vinadi, 0);
  assert.equal(at(6, 0, 24).vinadi, 1);
  assert.equal(at(6, 23, 59).minute, 23);
  assert.equal(at(6, 24).minute, 0);
  assert.equal(at(6, 0, 24).second, 24);
  assert.equal(at(10).pozhuthu, 'நண்பகல்');
  assert.equal(at(5).pozhuthu, 'வைகறை');
  assert.equal(at(17, 59).isNight, false);
  assert.equal(at(18).isNight, true);
});

test('eight ஜாமம் of three hours', () => {
  assert.equal(JAAMAM.length, 8);
  assert.equal(JAAMAM[at(6).jaamam], 'பகல் முதல் ஜாமம்');
  assert.equal(at(8, 59, 59).jaamam, 0);
  assert.equal(at(9).jaamam, 1);
  assert.equal(JAAMAM[at(17, 59).jaamam], 'பகல் நான்காம் ஜாமம்');
  assert.equal(JAAMAM[at(18).jaamam], 'இரவு முதல் ஜாமம்');
  assert.equal(at(5, 59, 59).jaamam, 7);
});

test('Chennai sunrise is about 6:29 IST in late December', () => {
  const s = solarDay(new Date('2026-12-28T06:00:00Z'), 13.08, 80.27).sunrise;
  assert.ok(Math.abs(s - new Date('2026-12-28T06:29:00+05:30')) < 4 * 60000, s.toISOString());
});

test('sunrise is always within the last day, at any hour and longitude', () => {
  for (const lng of [-170, -74, 0, 80, 175])
    for (let h = 0; h < 24 * 365; h += 7) {
      const now = new Date(Date.UTC(2026, 0, 1, h));
      const age = now - solarDay(now, 13, lng).sunrise;
      assert.ok(age >= 0 && age < 86400000 + 120000);
    }
});

test('no sunrise in polar night', () => {
  assert.equal(solarDay(new Date('2026-12-28T12:00:00Z'), 80, 20), null);
});

test('Tamil digits', () => assert.equal(tamilDigits(60), '௬௦'));

const SALEM = { lat: 11.6643, lng: 78.146 };
test('counting from sunrise, night begins at the real sunset', () => {
  const now = new Date('2026-12-28T12:00:00+05:30');
  const { start, solar, bounds } = dayAround(now, 'sunrise', SALEM);
  assert.equal(+start, +solar.sunrise);
  assert.ok(bounds[4] < 29 && bounds[4] > 28, `${bounds[4]}`); // a short December day
  assert.equal(nazhigaiAt(new Date(solar.sunset - 1000), start, bounds).isNight, false);
  assert.equal(nazhigaiAt(solar.sunset, start, bounds).isNight, true);
  assert.equal(nazhigaiAt(solar.sunset, start, bounds).jaamam, 4);
  assert.equal(nazhigaiAt(solar.sunset, start, bounds).pozhuthu, 'மாலை');
});

test('polar places fall back to 6 AM', () => {
  const day = dayAround(new Date('2026-12-28T12:00:00Z'), 'sunrise', { lat: 80, lng: 20 });
  assert.equal(day.solar, null);
  assert.equal(day.start.getHours(), 6);
});

test('Monday: ராகு காலம் is the second eighth of the day', () => {
  const solar = solarDay(new Date('2026-12-28T12:00:00+05:30'), SALEM.lat, SALEM.lng);
  assert.equal(weekdayAt(solar.sunrise, SALEM.lng), 1);
  const [rahu] = kaalams(solar, SALEM.lng), part = (solar.sunset - solar.sunrise) / 8;
  assert.equal(rahu.start - solar.sunrise, part);
  assert.equal(rahu.end - rahu.start, part);
});

test('Tamil dates, திதி and நட்சத்திரம்', async () => {
  const { MONTHS, tamilDate, thithiAt } = await import('./panchang.js');
  const on = (iso) => {
    const t = tamilDate(solarDay(new Date(`${iso}T12:00:00+05:30`), SALEM.lat, SALEM.lng), SALEM);
    return `${MONTHS[t.month]} ${t.day}`;
  };
  assert.equal(on('2026-04-14'), 'சித்திரை 1');
  assert.equal(on('2026-10-17'), 'புரட்டாசி 31');
  assert.equal(on('2026-12-28'), 'மார்கழி 13');
  assert.equal(on('2027-01-15'), 'தை 1');
  const amavasai = thithiAt(new Date('2026-11-09T07:00:00+05:30'));
  assert.equal(amavasai.name, 'அமாவாசை');
  assert.ok(Math.abs(amavasai.until - new Date('2026-11-09T12:32:00+05:30')) < 120000); // new moon
});

test('the bell is silent from sunset to sunrise', async () => {
  const { isNight, solarDay: sun } = await import('./nazhigai.js');
  const chennai = { lat: 13.08, lng: 80.27 };
  for (let d = 0; d < 365; d += 7) {
    const s = sun(new Date(Date.UTC(2026, 0, 1 + d, 7)), chennai.lat, chennai.lng);
    const at = (t, min) => isNight(new Date(+t + min * 60000), chennai);
    assert.deepEqual([at(s.sunrise, -1), at(s.sunrise, 1), at(s.sunset, -1), at(s.sunset, 1), at(s.next, -1), at(s.next, 1)],
      [true, false, false, true, true, false]);
  }
  const svalbard = { lat: 78.2, lng: 15.6 }; // no sunset in June: falls back to 6 to 6
  assert.equal(isNight(new Date(2026, 5, 21, 12), svalbard), false);
  assert.equal(isNight(new Date(2026, 5, 21, 23), svalbard), true);
});
