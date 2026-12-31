import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PALETTES, TITLE_MAX, cleanSettings, colourAt, defaults } from './settings.js';
import { DEFAULT_CITY, PLACES, findCity } from './places.js';
import { FACES } from './faces.js';

test('no saved data, or damaged data, gives the defaults', () => {
  for (const bad of [null, undefined, 'x', 7, [], {}, { face: 'nope', seconds: 'yes', title: 5, place: {} }]) {
    assert.deepEqual(cleanSettings(bad), defaults());
  }
});

test('settings saved by the first version still load', () => {
  const old = { start: 'sunrise', digits: 'latin', place: { lat: 9.93, lng: 78.12 }, city: 'மதுரை (Madurai)' };
  const s = cleanSettings(old);
  assert.equal(s.start, 'sunrise');
  assert.equal(s.digits, 'latin');
  assert.deepEqual(s.place, old.place);
  assert.equal(s.face, 'classic');
});

test('a missing or impossible place becomes சென்னை; long titles are cut', () => {
  for (const place of [undefined, null, {}, { lat: 'x', lng: 1 }, { lat: 95, lng: 0 }]) {
    const s = cleanSettings({ start: 'sunrise', place });
    assert.equal(s.start, 'sunrise');
    assert.equal(s.city, DEFAULT_CITY);
    assert.deepEqual(s.place, { lat: 13.08, lng: 80.27 });
  }
  assert.equal(cleanSettings({ place: { lat: 1, lng: 2 }, city: 'gone' }).city, '');
  assert.equal(cleanSettings({ title: 'x'.repeat(99) }).title.length, TITLE_MAX);
});

test('cities can be found in Tamil or English', () => {
  assert.equal(findCity('salem'), 'சேலம் (Salem)');
  assert.equal(findCity(' சேலம் '), 'சேலம் (Salem)');
  assert.equal(findCity('சேலம் (Salem)'), 'சேலம் (Salem)');
  assert.equal(findCity('kumbak'), 'கும்பகோணம் (Kumbakonam)');
  assert.equal(findCity('tiru'), null); // several match
  assert.equal(findCity(''), null);
  for (const n in PLACES) assert.equal(findCity(n), n);
});

test('every palette covers the whole day', () => {
  for (const p in PALETTES) for (let n = 0; n < 60; n += 0.5) assert.match(colourAt(p, n), /^rgb\(\d+ \d+ \d+\)$/);
});

test('every face is a setting, a button and a function', () => {
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  for (const f in FACES) {
    assert.equal(cleanSettings({ face: f }).face, f);
    assert.ok(html.includes(`name="face" value="${f}"`));
  }
});

test('offline cache lists every script', () => {
  const sw = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
  for (const f of ['app.js', 'nazhigai.js', 'faces.js', 'settings.js', 'places.js', 'extras.js', 'panchang.js', 'vendor/astronomy.min.js', 'style.css', 'about.html', 'birth.html', 'birth.js', 'birth-page.js']) assert.ok(sw.includes(`'${f}'`));
});
