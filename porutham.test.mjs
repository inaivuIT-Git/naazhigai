import { test } from 'node:test';
import assert from 'node:assert/strict';
import { porutham } from './porutham.js';
import { STARS } from './panchang.js';
import { SIGNS } from './chart.js';

const at = (star, sign) => ({ star: STARS.indexOf(star), sign: SIGNS.indexOf(sign) });
const marks = (g, b) => Object.fromEntries(porutham(g, b).list.map((p) => [p.title, p.mark]));

test('பத்துப் பொருத்தம்: a pair published elsewhere, groom திருவோணம் and bride பூசம்', () => {
  assert.deepEqual(marks(at('பூசம்', 'கடகம்'), at('திருவோணம்', 'மகரம்')),
    // Published with ராசி 1; two other lists do not accept கடகம் and மகரம், so here it is ½.
    { தினம்: 1, கணம்: 1, மகேந்திரம்: 0, 'ஸ்திரீ தீர்க்கம்': 1, யோனி: 0, ராசி: 0.5, 'ராசி அதிபதி': 0, வசியம்: 0, ரஜ்ஜு: 1, வேதை: 1 });
});

test('ரஜ்ஜு and வேதை: the groups and pairs in the lists, the same whoever is the bride', () => {
  const groups = {};
  STARS.forEach((s, i) => { const k = STARS.findIndex((_, j) => porutham({ star: i, sign: 0 }, { star: j, sign: 0 }).list[8].mark === 0); (groups[STARS[k]] ??= []).push(s); });
  assert.deepEqual(groups['மிருகசீரிடம்'], ['மிருகசீரிடம்', 'சித்திரை', 'அவிட்டம்']);
  assert.deepEqual(groups['ரோகிணி'], ['ரோகிணி', 'திருவாதிரை', 'அஸ்தம்', 'சுவாதி', 'திருவோணம்', 'சதயம்']);
  assert.deepEqual(groups['கார்த்திகை'], ['கார்த்திகை', 'புனர்பூசம்', 'உத்திரம்', 'விசாகம்', 'உத்திராடம்', 'பூரட்டாதி']);
  assert.deepEqual(groups['பரணி'], ['பரணி', 'பூசம்', 'பூரம்', 'அனுஷம்', 'பூராடம்', 'உத்திரட்டாதி']);
  assert.deepEqual(groups['அசுவினி'], ['அசுவினி', 'ஆயில்யம்', 'மகம்', 'கேட்டை', 'மூலம்', 'ரேவதி']);
  const foes = STARS.map((_, i) => STARS.filter((_, j) => porutham({ star: i, sign: 0 }, { star: j, sign: 0 }).list[9].mark === 0));
  assert.deepEqual(foes[0], ['கேட்டை']);
  assert.deepEqual(foes[9], ['ரேவதி']);
  assert.deepEqual(foes[4], ['சித்திரை', 'அவிட்டம்']);
  assert.ok(foes.every((f, i) => f.length === ([4, 13, 22].includes(i) ? 2 : 1)));
});

test('every possible pair gives ten marks with words, and a total that adds up', () => {
  const places = [...Array(108).keys()].map((q) => ({ star: Math.floor(q / 4), sign: Math.floor(q / 9) }));
  for (const g of places) for (const b of places) {
    const { list, total } = porutham(g, b);
    assert.equal(list.length, 10);
    for (const p of list) assert.ok([0, 0.5, 1].includes(p.mark) && !/undefined|NaN/.test(p.ta + p.en) && p.ta && p.en, JSON.stringify(p));
    assert.equal(total, list.reduce((n, p) => n + p.mark, 0));
  }
});
