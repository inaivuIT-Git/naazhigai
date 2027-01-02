// The chart as an A4 PDF, made on the device. Each page is drawn on a canvas and put in the PDF as a picture,
// because the browser then joins the Tamil letters properly and no font has to be on the reader's side.
const W = 1654, H = 2339, M = 120, END = H - 130; // A4 at 200 dots an inch
const INK = '#17262b', SOFT = '#566268', LINE = '#c9d0d2', ACCENT = '#b83a17', TINT = '#f8e4dc';

/**
 * content: { title, details, count, note, sections }. A section has heading and en, and one of
 * items [{ title, ta, en }], facts [[name, value]], charts [{ title, cells }], rows [[text]] (with now, the row to mark), fine.
 */
export async function makeSheet({ title, details, count, note, sections, footer }) {
  const family = getComputedStyle(document.body).fontFamily;
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 40px ${family}`, 'அ a'))).catch(() => {});
  const pages = [];
  let g, y;
  const page = () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    pages.push(canvas);
    g = canvas.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';
    y = M;
  };
  const room = (height) => { if (y + height > END) page(); };
  const font = (size, weight = 400) => { g.font = `${weight} ${size}px ${family}`; };
  const wrap = (text, size, weight, width) => {
    font(size, weight);
    const lines = [];
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
      if (lines.length && g.measureText(longer).width <= width) lines[lines.length - 1] = longer; else lines.push(word);
    }
    return lines;
  };
  /** Writes wrapped text from y down; returns nothing, moves y. */
  const text = (words, { size = 32, weight = 400, colour = INK, x = M, width = W - 2 * M, lead = 1.5 } = {}) => {
    for (const line of wrap(words, size, weight, width)) {
      room(size * lead);
      font(size, weight);
      g.fillStyle = colour;
      y += size * lead;
      g.fillText(line, x, y - size * 0.4);
    }
  };
  const tall = (words, size, weight = 400, lead = 1.5) => wrap(words, size, weight, W - 2 * M).length * size * lead;
  const fit = (words, size, weight, x, at, width, colour) => { // one line, smaller if it has to be
    do font(size, weight); while (g.measureText(words).width > width && --size > 18);
    g.fillStyle = colour;
    g.fillText(words, x, at);
  };
  const rule = (at) => { g.fillStyle = LINE; g.fillRect(M, at, W - 2 * M, 2); };

  const SPOT = [[0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3], [3, 2], [3, 1], [3, 0], [2, 0], [1, 0], [0, 0]];
  const chart = ({ title: name, cells }, left, top, size) => {
    const box = size / 4;
    g.textAlign = 'center';
    cells.forEach(({ lagna, names }, sign) => {
      const [row, col] = SPOT[sign], x = left + col * box, t = top + row * box;
      if (lagna) { g.fillStyle = TINT; g.fillRect(x, t, box, box); }
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.strokeRect(x, t, box, box);
      const all = [...(lagna ? ['ல'] : []), ...names], letters = all.length > 5 ? 27 : 33, lines = wrap(all.join('  '), letters, 600, box - 18);
      lines.forEach((line, i) => {
        font(letters, 600);
        g.fillStyle = INK;
        g.fillText(line, x + box / 2, t + box / 2 + (i - (lines.length - 1) / 2) * letters * 1.4 + letters * 0.35);
      });
    });
    fit(name, 42, 700, left + size / 2, top + size / 2, box * 1.8, INK);
    fit('ல = லக்னம்', 28, 400, left + size / 2, top + size / 2 + 48, box * 1.8, SOFT);
    g.textAlign = 'left';
  };

  page();
  text(title, { size: 54, weight: 700, lead: 1.45 });
  text(details, { size: 32, colour: SOFT });
  y += 10;
  text(count, { size: 50, weight: 700, colour: ACCENT, lead: 1.5 });
  if (note) text(note, { size: 28, colour: SOFT });

  const COLUMNS = { 2: [0, 430], 3: [0, 300, 1010] };
  for (const s of sections) {
    const first = s.charts ? 760 : s.items ? 190 : s.fine ? 0 : 130; // a heading never stands alone at the foot of a page
    if (s.heading) {
      room(90 + first);
      y += 90;
      font(40, 700);
      const wide = g.measureText(s.heading).width;
      fit(s.heading, 40, 700, M, y - 18, W - 2 * M, INK);
      if (s.en) fit(s.en, 28, 400, M + wide + 18, y - 18, W - 2 * M - wide - 18, SOFT);
    } else y += 24;
    if (s.charts) {
      const gap = 54, size = (W - 2 * M - gap) / 2;
      room(size + 20);
      s.charts.forEach((c, i) => chart(c, M + i * (size + gap), y + 8, size));
      y += size + 20;
    }
    for (const it of s.items ?? []) {
      room(tall(it.title, 32, 700) + tall(it.ta, 31) + (it.en ? tall(it.en, 27) : 0) + 16);
      text(it.title, { weight: 700 });
      text(it.ta, { size: 31 });
      if (it.en) text(it.en, { size: 27, colour: SOFT });
      y += 8;
      rule(y);
      y += 6;
    }
    if (s.facts) {
      const half = (W - 2 * M - 60) / 2, rows = Math.ceil(s.facts.length / 2);
      room(rows * 54);
      s.facts.forEach(([name, value], i) => {
        const x = M + (i >= rows ? half + 60 : 0), at = y + (i % rows) * 54 + 38;
        fit(name, 30, 400, x, at, 200, SOFT);
        fit(value, 30, 600, x + 210, at, half - 210, INK);
      });
      y += rows * 54;
    }
    (s.rows ?? []).forEach((row, i) => {
      room(54);
      const x = COLUMNS[row.length], colour = i === s.now ? ACCENT : INK;
      row.forEach((cell, n) => fit(cell, 30, i === s.now ? 700 : 400, M + x[n], y + 37, (x[n + 1] ?? W - 2 * M) - x[n] - 20, colour));
      y += 52;
      rule(y);
      y += 2;
    });
    if (s.fine) text(s.fine, { size: 26, colour: SOFT });
  }
  pages.forEach((canvas, i) => {
    g = canvas.getContext('2d');
    fit(footer, 26, 400, M, H - 70, W - 2 * M - 120, SOFT);
    g.textAlign = 'right';
    fit(`${i + 1} / ${pages.length}`, 26, 400, W - M, H - 70, 110, SOFT);
  });
  const pictures = await Promise.all(pages.map((c) => new Promise((ok, no) => {
    c.toBlob((b) => (b ? b.arrayBuffer().then((a) => ok(new Uint8Array(a))) : no(new Error('no picture'))), 'image/jpeg', 0.9);
  })));
  return new Blob([pdf(pictures, title)], { type: 'application/pdf' });
}

/** Gives the PDF to the person: a download, or in the Android app (android/) a screen for choosing where it goes. */
export async function keepPdf(file, name) {
  const android = globalThis.NaazhigaiAndroid;
  if (android) {
    const reader = new FileReader();
    await new Promise((ok, no) => { reader.onload = ok; reader.onerror = no; reader.readAsDataURL(file); });
    android.savePdf(reader.result.split(',')[1], name);
    return;
  }
  const url = URL.createObjectURL(file), link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** A PDF with one full-page JPEG on each page. */
export function pdf(pictures, title) {
  const parts = [], at = [], bytes = new TextEncoder();
  let size = 0;
  const put = (x) => { const b = typeof x === 'string' ? bytes.encode(x) : x; parts.push(b); size += b.length; };
  const object = (n, head, stream) => {
    at[n] = size;
    put(`${n} 0 obj\n${head}\n`);
    if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); }
    put('endobj\n');
  };
  const name = [...Array(title.length).keys()].map((i) => title.charCodeAt(i).toString(16).padStart(4, '0')).join('');
  put('%PDF-1.4\n');
  put(new Uint8Array([37, 226, 227, 207, 211, 10])); // tells other programs that this is not plain text
  object(1, '<< /Type /Catalog /Pages 2 0 R /Lang (ta) >>');
  object(2, `<< /Type /Pages /Count ${pictures.length} /Kids [${pictures.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
  object(3, `<< /Title <feff${name}> >>`);
  pictures.forEach((jpeg, i) => {
    const n = 4 + i * 3, draw = bytes.encode('q 595.28 0 0 841.89 0 0 cm /P Do Q');
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /P ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    object(n + 1, `<< /Length ${draw.length} >>`, draw);
    object(n + 2, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  });
  const table = size, total = at.length;
  put(`xref\n0 ${total}\n0000000000 65535 f \n${at.slice(1).map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`);
  put(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const out = new Uint8Array(size);
  let from = 0;
  for (const b of parts) { out.set(b, from); from += b.length; }
  return out;
}
