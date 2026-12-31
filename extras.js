// The bell, and the picture people share.

let audio = null;
/** Browsers only allow sound after a tap, so this is also called from the first tap on the page. */
export function wakeAudio() {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return;
  audio ??= new Ctx();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}
const sounds = {};
/** Plays sounds/<name>.m4a: mani (bell), sangu (conch) or parai (drum). */
export async function ring(name) {
  if (!audio) return;
  sounds[name] ??= fetch(`sounds/${name}.m4a`).then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b));
  try {
    const buffer = await sounds[name];
    if (audio.state !== 'running') return;
    const play = audio.createBufferSource();
    play.buffer = buffer;
    play.connect(audio.destination);
    play.start();
  } catch { delete sounds[name]; } // offline before it was ever loaded: try again next time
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
/** The dial as a stand-alone image: page styles are copied on to each shape. */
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
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();
  return img;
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
