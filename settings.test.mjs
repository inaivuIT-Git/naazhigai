import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PALETTES, TITLE_MAX, cleanSettings, colourAt, defaults } from './settings.js';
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
  assert.equal(s.face, 'wheel');
});

test('sunrise without a place falls back to 6 AM; long titles are cut', () => {
  assert.equal(cleanSettings({ start: 'sunrise' }).start, 'fixed');
  assert.equal(cleanSettings({ title: 'x'.repeat(99) }).title.length, TITLE_MAX);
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
  for (const f of ['app.js', 'nazhigai.js', 'faces.js', 'settings.js', 'style.css']) assert.ok(sw.includes(`'${f}'`));
});
