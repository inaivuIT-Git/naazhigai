// Writes the answers of nazhigai.js for many places and times, so the Android tests can compare. Run after changing the maths.
import { writeFileSync } from 'node:fs';
import { dayAround, nazhigaiAt } from '../nazhigai.js';
const rows = [];
for (const [lat, lng] of [[13.08, 80.27], [1.35, 103.82], [51.51, -0.13], [-33.87, 151.21], [37.34, -121.89], [69.65, 18.96]]) {
  for (let i = 0; i < 400; i++) {
    const now = new Date(Date.UTC(2026, 0, 1) + i * 79261000);
    const day = dayAround(now, 'sunrise', { lat, lng });
    if (!day.solar) { rows.push([+now, lat, lng, 'none'].join()); continue; }
    const t = nazhigaiAt(now, day.start, day.bounds);
    rows.push([+now, lat, lng, +day.start, t.nazhigai, t.jaamam].join());
  }
}
writeFileSync(new URL('./app/src/test/resources/days.csv', import.meta.url), rows.join('\n') + '\n');
