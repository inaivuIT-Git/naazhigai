// பிறந்த நாழிகை: where a birth falls in the traditional day, counted from that day's sunrise. No DOM in here.
import { dayAround, nazhigaiAt, weekdayAt } from './nazhigai.js';
import { PLACES, zoneOf } from './places.js';
import { starAt, thithiAt, tamilDate } from './panchang.js';

/** How far `zone` was ahead of UTC at `at`, in ms, with the clock changes in force back then. */
function offset(at, zone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(at).map(({ type, value }) => [type, Number(value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
}
/** The moment a clock in `zone` showed `date` (YYYY-MM-DD) and `time` (HH:MM). */
export function momentIn(date, time, zone) {
  const wall = Date.parse(`${date}T${time}:00Z`);
  return new Date(wall - offset(new Date(wall - offset(new Date(wall), zone)), zone));
}

/**
 * Everything the card shows, or null where the sun did not rise that day.
 * A birth before sunrise belongs to the previous day, so its weekday can differ from the calendar's (`earlier`).
 */
export function birthDetails({ date, time, city }) {
  const [lat, lng] = PLACES[city];
  const at = momentIn(date, time, zoneOf(city));
  const day = dayAround(at, 'sunrise', { lat, lng });
  if (!day.solar) return null;
  const weekday = weekdayAt(day.solar.sunrise, lng);
  return {
    at, day, weekday,
    t: nazhigaiAt(at, day.start, day.bounds),
    tamil: tamilDate(day.solar, { lat, lng }),
    thithi: thithiAt(at).name,
    star: starAt(at).name,
    earlier: weekday !== new Date(`${date}T00:00:00Z`).getUTCDay(),
  };
}
