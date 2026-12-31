// Run after changing the maths: node android/make-fixture.mjs
// Writes months.txt, the moments the Sun enters each Tamil month, which the app reads instead of carrying the
// astronomy library, and days.csv, the web clock's answers for many places and times, which the Android tests compare.
import { writeFileSync } from 'node:fs';
import { POZHUTHU, dayAround, kaalams, nazhigaiAt, solarDay, weekdayAt } from '../nazhigai.js';
import { monthEntered, tamilDate } from '../panchang.js';

const months = [];
for (let i = 0; i < 81 * 12; i++) { // சித்திரை 2020 to பங்குனி 2101
  const guess = Date.UTC(2020, 3, 13, 15) + i * 30.43693 * 86400000;
  months.push(Math.round(monthEntered(i % 12, new Date(guess + 6 * 86400000)) / 1000));
}
writeFileSync(new URL('./app/src/main/res/raw/months.txt', import.meta.url), months.join('\n') + '\n');

const rows = [];
for (const [lat, lng] of [[13.08, 80.27], [1.35, 103.82], [51.51, -0.13], [-33.87, 151.21], [37.34, -121.89], [69.65, 18.96]]) {
  for (let i = 0; i < 400; i++) {
    const now = new Date(Date.UTC(2026, 0, 1) + i * 79261000 * 21), place = { lat, lng }; // 21 years
    const day = dayAround(now, 'sunrise', place);
    if (!solarDay(now, lat, lng)) { rows.push([+now, lat, lng, 'none'].join()); continue; }
    const t = nazhigaiAt(now, day.start, day.bounds), [rahu] = kaalams(day.solar, lng), date = tamilDate(day.solar, place);
    rows.push([+now, lat, lng, +day.start, t.nazhigai, t.jaamam, POZHUTHU.indexOf(t.pozhuthu), weekdayAt(day.solar.sunrise, lng),
      Math.round(+rahu.start / 1000), Math.round(+rahu.end / 1000), date.month, date.day, +day.until].join());
  }
}
writeFileSync(new URL('./app/src/test/resources/days.csv', import.meta.url), rows.join('\n') + '\n');
