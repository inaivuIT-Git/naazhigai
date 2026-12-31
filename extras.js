// The bell, and the picture people share.

let audio = null;
/** Browsers only allow sound after a tap, so this is also called from the first tap on the page. */
export function wakeAudio() {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return;
  audio ??= new Ctx();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}
/** A small temple bell, made from a few fading tones rather than a sound file. */
export function ring() {
  if (!audio || audio.state !== 'running') return false;
  const t = audio.currentTime + 0.02;
  for (const [ratio, level, seconds] of [[1, 0.22, 4.5], [2.01, 0.14, 3.2], [2.76, 0.09, 2.2], [5.4, 0.04, 1.1]]) {
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.value = 620 * ratio;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.05);
  }
  return true;
}

const STYLES = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'paint-order', 'opacity',
  'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline'];
/** The page's fonts as CSS with the files inside it, because a stand-alone image cannot load them itself. */
let fontCss;
const embeddedFonts = () => (fontCss ??= Promise.all([...document.styleSheets].flatMap((s) => [...s.cssRules])
  .filter((r) => r instanceof CSSFontFaceRule).map(async (r) => {
    const url = new URL(/url\("?([^")]+)/.exec(r.style.getPropertyValue('src'))[1], new URL('style.css', document.baseURI));
    const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
    const data = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
    return `@font-face{font-family:${r.style.getPropertyValue('font-family')};font-weight:400 700;src:url(data:font/woff2;base64,${data}) format("woff2");unicode-range:${r.style.getPropertyValue('unicode-range')}}`;
  })).then((all) => all.join('')).catch(() => { fontCss = undefined; return ''; })); // fall back to the device's font
/** The dial on a canvas of its own: page styles are copied on to each shape. */
async function dialImage(svg, size) {
  const copy = svg.cloneNode(true);
  const from = svg.querySelectorAll('*'), to = copy.querySelectorAll('*');
  from.forEach((el, i) => {
    const css = getComputedStyle(el);
    for (const p of STYLES) to[i].style.setProperty(p, css.getPropertyValue(p));
    to[i].style.transition = 'none';
  });
  copy.querySelectorAll('.now, .second-hand, .drop, .accent, [opacity="0.1"]').forEach((el) => { el.style.opacity = 1; });
  copy.setAttribute('width', size);
  copy.setAttribute('height', size);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = await embeddedFonts();
  copy.prepend(style);
  // Browsers can call the image ready before its fonts are, and then leave the words out. One letter in each font,
  // in the empty top corners, shows when they have arrived; the corners are wiped afterwards.
  for (const [x, letter] of [[-204, 'அ'], [192, '8']]) {
    const probe = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    probe.setAttribute('style', `font: 700 10px ${getComputedStyle(document.body).fontFamily}; fill: #000`);
    probe.setAttribute('x', x);
    probe.setAttribute('y', -194);
    probe.textContent = letter;
    copy.append(probe);
  }
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const box = Math.round(size / 25), corners = [0, size - box];
  for (let i = 0; i < 40; i++) {
    g.clearRect(0, 0, size, size);
    g.drawImage(img, 0, 0, size, size);
    if (corners.every((x) => g.getImageData(x, 0, box, box).data.some(Boolean))) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  for (const x of corners) g.clearRect(x, 0, box, box);
  return canvas;
}

/** Draws the card and returns a PNG blob. `lines`: [{ text, size, weight, colour }]. */
export async function makePicture(svg, { title, lines, paper, ink, footer }) {
  const W = 1080, H = 1350, DIAL = 800;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d');
  const family = getComputedStyle(document.body).fontFamily;
  await document.fonts.load(`700 40px ${family}`, 'அ a').catch(() => {});
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const write = (text, y, size, weight, colour) => {
    g.fillStyle = colour;
    // Shrink long lines rather than letting them run off the card.
    do { g.font = `${weight} ${size}px ${family}`; size -= 2; } while (g.measureText(text).width > W - 100 && size > 20);
    g.fillText(text, W / 2, y);
  };
  if (title) write(title, 72, 50, 700, ink);
  g.drawImage(await dialImage(svg, DIAL), (W - DIAL) / 2, title ? 120 : 70, DIAL, DIAL);
  let y = title ? 985 : 945;
  for (const { text, size, weight, colour } of lines) { write(text, y, size, weight, colour); y += size * 1.45; }
  write(footer, H - 48, 32, 500, ink);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
}

const android = globalThis.NaazhigaiAndroid; // set by the Android app (android/)
export const canSharePicture = (file) => Boolean(android || navigator.canShare?.({ files: [file] }));
/** Opens the phone's share sheet. `text` goes along as the message where the browser allows it. */
export function sharePicture(file, text) {
  if (!android) return navigator.share({ files: [file], ...(text && { text }) }).catch(() => {});
  const reader = new FileReader();
  reader.onload = () => android.sharePicture(reader.result.split(',')[1]);
  reader.readAsDataURL(file);
}
