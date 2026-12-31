// Makes the three bell sounds from scratch, so there is no recording to license. Needs ffmpeg.
// Run from the project folder: node sounds/make.mjs
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
const RATE = 44100, { PI, sin, exp, min, max } = Math;
let seed = 7;
const noise = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 31 - 1; };
const clip = (x) => min(1, max(0, x));
/** Noise between two pitches, from simple one-pole filters. */
function hiss(lo, hi) {
  let a = 0, b = 0;
  const ka = 1 - exp(-2 * PI * hi / RATE), kb = 1 - exp(-2 * PI * lo / RATE);
  return () => { a += ka * (noise() - a); b += kb * (a - b); return 2 * (a - b); };
}
const sound = (seconds, at) => Float64Array.from({ length: RATE * seconds }, (_, i) => at(i / RATE));

/** Temple bell: uneven partials, each a close pair so it shimmers. */
function mani() {
  const parts = [[.5, .35, 2.1], [1, 1, 1.7], [1.19, .55, 1.3], [1.5, .4, 1], [2, .6, .9], [2.74, .35, .55], [3.76, .22, .35], [5.1, .14, .2]];
  const strike = hiss(1800, 7000);
  return sound(5.5, (t) => {
    let x = .5 * strike() * exp(-t / .012);
    for (const [ratio, level, fall] of parts) for (const d of [-.0011, .0011]) x += level / 2 * exp(-t / fall) * sin(2 * PI * 540 * ratio * (1 + d) * t);
    return x * min(1, t / .002) * clip((5.5 - t) / .6);
  });
}
/** Conch: one long breath that rises into the note, holds and falls away. */
function sangu() {
  const air = hiss(500, 2600);
  let phase = 0;
  return sound(4.2, (t) => {
    phase += 2 * PI * 311 * (1 - .1 * exp(-t / .16) - .05 * clip((t - 3.4) / .8) ** 2 + .0035 * sin(2 * PI * 4.6 * t) * clip(t - .8)) / RATE;
    const swell = clip(t / .35) ** 1.5 * clip((4.2 - t) / .9) ** 1.3 * (.8 + .2 * sin(PI * t / 4.2)), breath = air();
    let tone = 0;
    [1, .62, .38, .17, .1, .05].forEach((a, k) => { tone += a * sin((k + 1) * phase + k); });
    return swell * (tone * (1 + .06 * breath) + .07 * breath);
  });
}
/** Frame drum: a sharp stick on tight skin, in a short rolling call. */
function parai() {
  const hits = [[0, 1, 150], [.3, .55, 205], [.45, .6, 205], [.6, 1, 150], [.9, .55, 205], [1.05, .6, 205], [1.2, 1, 150],
    [1.5, .7, 205], [1.6, .7, 205], [1.7, .75, 205], [1.8, .8, 205], [1.95, 1.1, 140]];
  const crack = hiss(900, 6000);
  return sound(2.7, (t) => {
    let x = 0;
    const stick = crack();
    for (const [at, level, low] of hits) {
      const s = t - at;
      if (s < 0 || s > .7) continue;
      const turn = 2 * PI * low * (s + .7 * .018 * (1 - exp(-s / .018))); // the pitch drops as the skin settles
      x += level * (exp(-s / .11) * sin(turn) + .5 * exp(-s / .07) * sin(1.59 * turn) + .3 * exp(-s / .045) * sin(2.3 * turn) + 1.6 * stick * exp(-s / .016));
    }
    return x * clip((2.7 - t) / .2);
  });
}

// A held note sounds louder than a strike of the same height, so the conch is kept lower.
for (const [name, make, level] of [['mani', mani, .8], ['sangu', sangu, .45], ['parai', parai, .8]]) {
  let x = make();
  const loudest = (a) => a.reduce((m, v) => max(m, Math.abs(v)), 0);
  const before = loudest(x);
  x = x.map((v) => Math.tanh(1.2 * v / before));
  const top = loudest(x), pcm = Int16Array.from(x, (v) => v / top * level * 32767);
  const wav = `sounds/${name}.raw`;
  writeFileSync(wav, Buffer.from(pcm.buffer));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', RATE, '-ac', '1', '-i', wav, '-c:a', 'aac', '-b:a', '80k', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-movflags', '+faststart', `sounds/${name}.m4a`]);
  rmSync(wav);
}
