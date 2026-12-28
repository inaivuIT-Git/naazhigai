import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedStart, sunriseStart, nazhigaiAt, tamilDigits, JAAMAM } from './nazhigai.js';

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
  const s = sunriseStart(new Date('2026-12-28T06:00:00Z'), 13.08, 80.27);
  assert.ok(Math.abs(s - new Date('2026-12-28T06:29:00+05:30')) < 4 * 60000, s.toISOString());
});

test('sunrise is always within the last day, at any hour and longitude', () => {
  for (const lng of [-170, -74, 0, 80, 175])
    for (let h = 0; h < 24 * 365; h += 7) {
      const now = new Date(Date.UTC(2026, 0, 1, h));
      const age = now - sunriseStart(now, 13, lng);
      assert.ok(age >= 0 && age < 86400000 + 120000);
    }
});

test('no sunrise in polar night', () => {
  assert.equal(sunriseStart(new Date('2026-12-28T12:00:00Z'), 80, 20), null);
});

test('Tamil digits', () => assert.equal(tamilDigits(60), '௬௦'));
