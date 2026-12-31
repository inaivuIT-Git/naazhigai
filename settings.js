// What a user can personalise, and how saved choices are read back safely. No DOM in here.

import { DEFAULT_CITY, PLACES } from './places.js';

// stops: [நாழிகை since sunrise, colour]. paper and accent: [light, dark].
export const PALETTES = {
  vaanam: {
    name: 'வானம்', en: 'Sky', paper: ['#f3f6f4', '#10162e'], accent: ['#c8421c', '#ffb03a'],
    stops: [[0, 0xf08a4b], [5, 0xf7c65b], [15, 0xfbe9a6], [25, 0xf5b955], [30, 0xdb5a3c],
      [35, 0x7a3b6b], [45, 0x28306a], [55, 0x4a5a9c], [60, 0xf08a4b]],
  },
  kungumam: {
    name: 'குங்குமம்', en: 'Kungumam', paper: ['#fbf4f1', '#240d16'], accent: ['#b3202e', '#ff8a7a'],
    stops: [[0, 0xf0a48c], [15, 0xf9dccb], [30, 0xc62f3b], [45, 0x6a1a35], [60, 0xf0a48c]],
  },
  mayil: {
    name: 'மயில்', en: 'Peacock', paper: ['#eff7f5', '#08232e'], accent: ['#0b6f78', '#4fd6c2'],
    stops: [[0, 0x8fd0be], [15, 0xcdeed5], [30, 0x0f8f8c], [45, 0x1f5488], [60, 0x8fd0be]],
  },
  manjal: {
    name: 'மஞ்சள்', en: 'Turmeric', paper: ['#fdf8e6', '#241a08'], accent: ['#8a5200', '#ffc93c'],
    stops: [[0, 0xf3c13a], [15, 0xfae58c], [30, 0xd98a12], [45, 0x7d5218], [60, 0xf3c13a]],
  },
  karuppu: {
    name: 'கருப்பு வெள்ளை', en: 'Black & white', paper: ['#f5f6f6', '#141718'], accent: ['#17262b', '#f2efe4'],
    stops: [[0, 0xa9b0b3], [15, 0xd3d8da], [30, 0x7d878b], [45, 0x4a5358], [60, 0xa9b0b3]],
  },
};

// The birth card's colours for each சிறுபொழுது, so the card carries the sky someone was born under.
export const SKIES = {
  காலை: { paper: '#ffeeda', ink: '#33201a', accent: '#b03c14' },
  நண்பகல்: { paper: '#fdf5d2', ink: '#2c2610', accent: '#875000' },
  எற்பாடு: { paper: '#fadfc4', ink: '#3a1d10', accent: '#a03410' },
  மாலை: { paper: '#431c3b', ink: '#fbece4', accent: '#ffb27a' },
  யாமம்: { paper: '#10162e', ink: '#f2efe4', accent: '#ffb03a' },
  வைகறை: { paper: '#17324a', ink: '#eef4f4', accent: '#ffc49a' },
};

const CHOICES = {
  face: ['wheel', 'classic', 'rings', 'vattil'],
  palette: Object.keys(PALETTES),
  look: ['auto', 'light', 'dark'],
  start: ['fixed', 'sunrise'],
  digits: ['tamil', 'latin'],
  bell: ['off', 'nazhigai', 'jaamam'],
  sound: ['mani', 'sangu', 'parai'],
  alert: ['off', 'half', 'one'], // நாழிகை of warning before ராகு காலம்; Android app only
};
export const TOGGLES = ['seconds', 'vinadi', 'jaamam', 'regular', 'today', 'kaalam', 'nightmute', 'wallwords'];
export const TITLE_MAX = 40;

export const defaults = () => ({
  face: 'classic', palette: 'vaanam', look: 'auto', start: 'fixed', digits: 'tamil', bell: 'off', sound: 'mani', alert: 'off',
  seconds: true, vinadi: true, jaamam: true, regular: true, today: true, kaalam: true, nightmute: true, wallwords: true, title: '',
  place: { lat: PLACES[DEFAULT_CITY][0], lng: PLACES[DEFAULT_CITY][1] }, city: DEFAULT_CITY,
});

/** Merge saved data over the defaults, dropping anything missing, old or damaged. */
export function cleanSettings(saved) {
  const out = defaults();
  if (!saved || typeof saved !== 'object') return out;
  for (const k in CHOICES) if (CHOICES[k].includes(saved[k])) out[k] = saved[k];
  for (const k of TOGGLES) if (typeof saved[k] === 'boolean') out[k] = saved[k];
  if (typeof saved.title === 'string') out.title = saved.title.slice(0, TITLE_MAX);
  const p = saved.place;
  if (p && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180) {
    out.place = { lat: +p.lat, lng: +p.lng };
    out.city = saved.city in PLACES ? saved.city : ''; // '' means the phone's own location
  }
  return out;
}

/** Palette colour at `n` நாழிகை, 0 to 60. */
export function colourAt(palette, n) {
  const { stops } = PALETTES[palette];
  const i = Math.max(1, stops.findIndex(([k]) => k > n));
  const [k0, a] = stops[i - 1], [k1, b] = stops[i];
  const t = (n - k0) / (k1 - k0);
  const mix = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return `rgb(${mix(16)} ${mix(8)} ${mix(0)})`;
}
