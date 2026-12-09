// designs.js - three visual directions for the printed slip (576 dots wide, black on white only).
import { TIERS } from './keywords.js';
import { imageFor } from './images.js';

// Which look the printer uses for the censored post: 'dither' (grey bars) or 'invert' (black bars).
export const PRINT_STYLE = 'dither';

const W = 576, P = 22;
const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const SANS = 'Heebo, Arial, sans-serif';

function canvas(h = 2400) {
  const c = document.createElement('canvas'); c.width = W; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, h); g.fillStyle = '#000'; g.strokeStyle = '#000';
  return [c, g];
}
function crop(c, h) { const o = document.createElement('canvas'); o.width = W; o.height = Math.ceil(h); o.getContext('2d').drawImage(c, 0, 0); return o; }
const he = (g, t, x, y, font, align = 'right') => { g.font = font; g.direction = 'rtl'; g.textAlign = align; g.fillText(t, x, y); };
const en = (g, t, x, y, font, align = 'left') => { g.font = font; g.direction = 'ltr'; g.textAlign = align; g.fillText(t, x, y); };
const dash = (g, y) => { g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(P, y); g.lineTo(W - P, y); g.stroke(); g.setLineDash([]); };
const tokens = l => l.redacted.split(' ').flatMap(t => t.split(/(█+)/).filter(Boolean)).map(t => {
  if (/^█+$/.test(t)) return { t, bar: true, kind: 'bar' };
  const hit = /^⟦.*⟧$/.test(t);
  return { t: t.replace(/[⟦⟧]/g, ''), bar: false, kind: hit ? 'hit' : (/[⟦⟧]/.test(t) ? 'hit' : 'ctx') };
});
const mainWord = l => (l.words || []).slice().sort((a, b) => b.length - a.length).find(w => !/^jews?$|^jewish$/i.test(w)) || l.words?.[0] || '';
function fitFont(g, text, maxW, maxSize, weight = 700, fam = MONO, min = Math.min(20, maxSize)) {
  let s = maxSize; g.font = `${weight} ${s}px ${fam}`;
  while (g.measureText(text).width > maxW && s > min) { s -= 1; g.font = `${weight} ${s}px ${fam}`; }
  return s;
}
// style 'dither': bars become a grey dot screen, caught words bold, larger and boxed
// style 'invert': bars stay black, caught words are white type on a black block with a white halo
let BLOCK_STYLE = 'plain';
export const setBlockStyle = s => (BLOCK_STYLE = s);
function ditherPattern(g) {
  const t = document.createElement('canvas'); t.width = 4; t.height = 4;
  const tg = t.getContext('2d'); tg.fillStyle = '#fff'; tg.fillRect(0, 0, 4, 4); tg.fillStyle = '#000';
  tg.fillRect(0, 0, 2, 2); tg.fillRect(2, 2, 2, 2);
  return g.createPattern(t, 'repeat');
}
function redactionBlock(g, l, y, size = 20, lineH = 30) {      // bars with readable words
  if (BLOCK_STYLE !== 'plain') return redactionBlockStyled(g, l, y, size, lineH);
  g.font = `500 ${size}px ${MONO}`; g.direction = 'ltr'; g.textAlign = 'left';
  const unit = g.measureText('M').width, gap = unit * 0.8; let x = P;
  for (const { t, bar } of tokens(l)) {
    const w = bar ? t.length * unit : g.measureText(t).width;
    if (x + w > W - P) { x = P; y += lineH; }
    if (bar) g.fillRect(x, y - size * 0.75, w, size * 0.85); else g.fillText(t, x, y);
    x += w + gap;
  }
  return y;
}

function redactionBlockStyled(g, l, y, size, lineH) {
  if (BLOCK_STYLE === 'pull' || BLOCK_STYLE === 'note') return redactionBlockBreak(g, l, y, size, lineH);
  if (BLOCK_STYLE === 'hair' || BLOCK_STYLE === 'outline') return redactionBlockQuiet(g, l, y, size, lineH);
  const big = Math.round(size * 1.35), unit = (() => { g.font = `500 ${size}px ${MONO}`; return g.measureText('M').width; })();
  const gap = unit * 0.8, rowH = big + 18; let x = P; y += 6;
  const pat = ditherPattern(g);
  for (const { t: raw, bar, kind } of tokens(l)) {
    if (kind === 'ctx') {                                          // context: ordinary readable type
      g.font = `400 ${size}px ${MONO}`; const w = g.measureText(raw).width;
      if (x + w > W - P) { x = P; y += rowH; }
      en(g, raw, x, y, `400 ${size}px ${MONO}`); x += w + gap; continue;
    }
    const t = bar ? raw : raw.toUpperCase();                       // caught words in capitals
    g.font = `800 ${big}px ${MONO}`;
    const w = bar ? t.length * unit : g.measureText(t).width + 16;
    if (x + w > W - P) { x = P; y += rowH; }
    if (bar) {
      g.fillStyle = BLOCK_STYLE === 'dither' ? pat : '#000';
      g.fillRect(x, y - size * 0.8, w, size * 0.9);
      g.fillStyle = '#000';
    } else if (BLOCK_STYLE === 'dither') {
      g.lineWidth = 3; g.strokeRect(x, y - big * 0.95, w, big * 1.22);
      en(g, t, x + 8, y + 2, `800 ${big}px ${MONO}`);
    } else {
      g.fillStyle = '#fff'; g.fillRect(x - 6, y - big * 1.05, w + 12, big * 1.42); g.fillStyle = '#000';
      g.fillRect(x, y - big * 0.95, w, big * 1.22);
      g.fillStyle = '#fff'; en(g, t, x + 8, y + 2, `800 ${big}px ${MONO}`); g.fillStyle = '#000';
    }
    x += w + gap;
  }
  return y;
}

// 'hair': bars shrink to hairlines like ruled paper; 'outline': bars are hollow boxes.
// In both, a caught word is solid black type, sized by how heavy it is in the filter.
function redactionBlockQuiet(g, l, y, size, lineH) {
  g.font = `500 ${size}px ${MONO}`; const unit = g.measureText('M').width, gap = unit * 0.8;
  const sizeOf = t => { const h = _an(t).hits.sort((p, q) => q.w - p.w)[0]; return Math.round(size * (1.2 + 0.18 * Math.min(h?.w || 1, 4))); };
  let x = P; y += 10; const rowH = size * 2.3;
  for (const { t, bar } of tokens(l)) {
    const fs = bar ? size : sizeOf(t);
    g.font = `800 ${fs}px ${MONO}`;
    const w = bar ? t.length * unit : g.measureText(t).width;
    if (x + w > W - P) { x = P; y += rowH; }
    if (bar) {
      if (BLOCK_STYLE === 'hair') g.fillRect(x, y - 2, w, 2);
      else { g.lineWidth = 1.5; g.strokeRect(x + 0.5, y - size * 0.8, w - 1, size * 0.9); }
    } else en(g, t, x, y + 4, `800 ${fs}px ${MONO}`);
    x += w + gap;
  }
  return y + 8;
}

// 'pull': the line breaks at a caught word, which gets a full-width line of its own, huge, then the text resumes.
// 'note': a caught word becomes a numbered tag in the text; the words are listed large underneath, like footnotes.
function redactionBlockBreak(g, l, y, size, lineH) {
  g.font = `500 ${size}px ${MONO}`; const unit = g.measureText('M').width, gap = unit * 0.8;
  let x = P; const notes = [];
  for (const { t, bar } of tokens(l)) {
    if (bar) {
      const w = t.length * unit;
      if (x + w > W - P) { x = P; y += lineH; }
      g.fillRect(x, y - size * 0.75, w, size * 0.85); x += w + gap; continue;
    }
    if (BLOCK_STYLE === 'pull') {
      y += lineH * 0.6;
      g.lineWidth = 3; g.beginPath(); g.moveTo(P, y - lineH * 0.55); g.lineTo(W - P, y - lineH * 0.55); g.stroke();
      const fs = fitFont(g, t.toUpperCase(), W - 2 * P, 72, 800);
      y += fs * 0.8; en(g, t.toUpperCase(), W / 2, y, `800 ${fs}px ${MONO}`, 'center'); y += 16;
      g.beginPath(); g.moveTo(P, y); g.lineTo(W - P, y); g.stroke();
      y += lineH; x = P;
    } else {
      notes.push(t); const tag = `[${notes.length}]`;
      g.font = `800 ${size + 2}px ${MONO}`; const w = g.measureText(tag).width + 10;
      if (x + w > W - P) { x = P; y += lineH; }
      g.fillRect(x, y - size * 0.95, w, size * 1.25); g.fillStyle = '#fff'; en(g, tag, x + 5, y + 2, `800 ${size + 2}px ${MONO}`); g.fillStyle = '#000';
      x += w + gap;
    }
  }
  if (BLOCK_STYLE === 'note' && notes.length) {
    y += lineH * 0.6; dash(g, y); y += 14;
    notes.forEach((t, i) => {
      const fs = fitFont(g, t.toUpperCase(), W - 2 * P - 70, 54, 800);
      y += fs * 0.95; en(g, `${i + 1}`, P, y, `400 ${Math.round(fs * 0.5)}px ${MONO}`); en(g, t.toUpperCase(), P + 50, y, `800 ${fs}px ${MONO}`); y += 10;
    });
  }
  return y;
}

// ---------- A. Statement: the caught word becomes a headline ----------
export function designA(l, name) {
  const [c, g] = canvas(); let y = 0;
  g.fillRect(0, 0, W, 86);                                       // black band
  g.fillStyle = '#fff';
  he(g, name, W - P, 60, `700 46px ${SANS}`);
  en(g, '#' + String(l.n).padStart(4, '0'), P, 58, `500 30px ${MONO}`);
  g.fillStyle = '#000'; y = 86;

  const word = mainWord(l).toUpperCase();
  const s = fitFont(g, word, W - 2 * P, 170, 700);
  y += s * 0.95 + 18;
  en(g, word, W / 2, y, `700 ${s}px ${MONO}`, 'center');
  y += 44;
  he(g, TIERS[l.tier]?.label || 'לא זוהתה', W / 2, y, `500 32px ${SANS}`, 'center');
  y += 26; dash(g, y); y += 40;

  y = redactionBlock(g, l, y, 16, 24);
  y += 30; dash(g, y); y += 24;

  // two verdict boxes
  const bw = (W - 2 * P - 16) / 2, bh = 92;
  [['אדם', l.human, true], ['מכונה', l.machine, l.caught]].forEach(([k, v, filled], i) => {
    const x = W - P - bw - i * (bw + 16);
    g.lineWidth = 3; g.strokeRect(x, y, bw, bh);
    if (filled) { g.fillRect(x, y, bw, bh); g.fillStyle = '#fff'; }
    he(g, k, x + bw - 14, y + 34, `400 22px ${SANS}`);
    he(g, v.replace(/ \(ניקוד \d+\)/, ''), x + bw - 14, y + 72, `700 26px ${SANS}`);
    g.fillStyle = '#000';
  });
  y += bh + 48;

  he(g, `1 מתוך ${Number(l.ofMinute).toLocaleString('en-US')} פוסטים בדקה`, W / 2, y, `500 28px ${SANS}`, 'center'); y += 34;
  en(g, `${l.date}  ${l.time}  ·  ${l.platform}  ·  EN`, W / 2, y, `400 20px ${MONO}`, 'center'); y += 28;
  he(g, `מקור: ${l.source}`, W / 2, y, `400 16px ${SANS}`, 'center'); y += 30;
  return crop(c, y);
}

// ---------- B. Fingerprint: every post draws its own mark ----------
export function designB(l, name) {
  const [c, g] = canvas(); let y = 46;
  he(g, name, W - P, y, `700 40px ${SANS}`);
  en(g, '#' + String(l.n).padStart(4, '0') + '  ' + l.time, P, y - 4, `400 22px ${MONO}`);
  y += 22; dash(g, y); y += 20;

  // radial glyph: one spoke per word, length = word length, caught words reach the edge in bold
  const cx = W / 2, R = 250, cy = y + R, toks = tokens(l), n = toks.length;
  for (let ring = 1; ring <= Math.min(l.score, 9); ring++) {    // rings = machine score
    g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, 26 + ring * 9, 0, Math.PI * 2); g.stroke();
  }
  toks.forEach(({ t, bar }, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const r0 = 120, r1 = bar ? r0 + Math.min(t.length, 14) * 8 : R;
    g.lineWidth = bar ? 5 : 9; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
    if (!bar) {                                                   // label the caught word at the rim
      g.save(); g.translate(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6));
      const flip = Math.cos(a) < 0; g.rotate(flip ? a + Math.PI : a);
      g.fillStyle = '#fff'; g.font = `700 20px ${MONO}`; const tw = g.measureText(t).width;
      g.fillRect(flip ? 0 : -tw - 8, -16, tw + 8, 24);
      g.fillStyle = '#000'; en(g, t, flip ? 4 : -4, 2, `700 20px ${MONO}`, flip ? 'left' : 'right');
      g.restore();
    }
  });
  g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, 22, 0, Math.PI * 2); g.fill();
  y = cy + R + 30;
  he(g, `${n} מילים · ${(l.words || []).length} נתפסו · ניקוד ${l.score}`, W / 2, y, `400 20px ${SANS}`, 'center');
  y += 16; dash(g, y); y += 40;

  const rows = [['קטגוריה', TIERS[l.tier]?.label || 'לא זוהתה'], ['אדם', l.human], ['מכונה', l.machine],
    ['פלטפורמה', l.platform], ['מילת חיפוש', l.searchKw || '-'], ['בדקה הזו', `1 מתוך ${Number(l.ofMinute).toLocaleString('en-US')}`]];
  for (const [k, v] of rows) {
    he(g, k, W - P, y, `400 22px ${SANS}`);
    const isHe = /[֐-׿]/.test(v);
    if (isHe) he(g, v, P, y, `500 22px ${SANS}`, 'left'); else en(g, v, P, y, `500 22px ${MONO}`);
    y += 32;
  }
  y += 4; he(g, `מקור: ${l.source}`, W / 2, y, `400 16px ${SANS}`, 'center'); y += 30;
  return crop(c, y);
}

// ---------- C. Censored form: an official document with checkboxes, barcode and stamp ----------
export function designC(l, name) {
  const [c, g] = canvas(); let y = 50;
  g.lineWidth = 4; g.strokeRect(P / 2, P / 2, W - P, 74);
  he(g, `${name} · טופס תיעוד`, W - P - 6, y + 4, `700 32px ${SANS}`);
  en(g, 'No. ' + String(l.n).padStart(4, '0'), P + 6, y + 2, `500 24px ${MONO}`);
  y = 112;
  en(g, `${l.date}   ${l.time}   ${l.platform.toUpperCase()}   EN`, W / 2, y, `400 20px ${MONO}`, 'center');
  y += 22;

  // barcode: one bar per word, width = word length; caught words are white gaps with the word under them
  const toks = tokens(l), total = toks.reduce((s, k) => s + (k.bar ? k.t.length : k.t.length + 2) + 1, 0);
  const u = (W - 2 * P) / total; let x = P; const bh = 110, labels = [];
  for (const { t, bar } of toks) {
    const w = (bar ? t.length : t.length + 2) * u;
    if (bar) g.fillRect(x, y, Math.max(1, w), bh); else labels.push([t, x + w / 2]);
    x += w + u;
  }
  // labels under the gaps, stepped down a line when they would overlap
  y += bh + 26; g.font = `700 18px ${MONO}`;
  let lastEnd = -1e9, line = 0, maxLine = 0;
  for (const [t, lx] of labels) {
    const w = g.measureText(t).width, cx = Math.min(Math.max(lx, P + w / 2), W - P - w / 2);
    line = cx - w / 2 < lastEnd + 10 ? line + 1 : 0; maxLine = Math.max(maxLine, line);
    if (line) { g.lineWidth = 1; g.beginPath(); g.moveTo(lx, y - 22); g.lineTo(lx, y + line * 24 - 18); g.stroke(); }
    en(g, t, cx, y + line * 24, `700 18px ${MONO}`, 'center');
    lastEnd = cx + w / 2;
  }
  y += maxLine * 24 + 18; dash(g, y); y += 36;

  // category checklist: what this post was, and everything it was not
  he(g, 'סיווג:', W - P, y, `700 22px ${SANS}`); y += 12;
  const cats = Object.entries(TIERS).filter(([k]) => !['mention', 'discourse', 'contested'].includes(k));
  const colW = (W - 2 * P) / 2;
  cats.forEach(([k, t], i) => {
    const col = i % 2, row = Math.floor(i / 2), bx = W - P - col * colW - 22, by = y + 14 + row * 34;
    g.lineWidth = 2; g.strokeRect(bx, by, 20, 20);
    const hit = k === l.tier || (l.tiers || []).includes(k);
    if (hit) { g.fillRect(bx, by, 20, 20); }
    he(g, t.label, bx - 10, by + 17, `${hit ? 700 : 400} 20px ${SANS}`);
  });
  y += 14 + Math.ceil(cats.length / 2) * 34 + 10; dash(g, y); y += 40;

  he(g, `סיווג אנושי: ${l.human}`, W - P, y, `400 22px ${SANS}`); y += 32;
  he(g, `סיווג מכונה: ${l.machine}`, W - P, y, `400 22px ${SANS}`); y += 22;

  // stamp
  const sy = y + 20, txt = l.caught ? 'זוהה' : 'לא זוהה';
  g.save(); g.translate(W / 2, sy + 52); g.rotate(-0.09);
  g.lineWidth = 6; g.strokeRect(-150, -46, 300, 92); g.lineWidth = 2; g.strokeRect(-140, -36, 280, 72);
  he(g, txt, 0, 18, `800 52px ${SANS}`, 'center'); g.restore();
  y = sy + 130;
  he(g, `1 מתוך ${Number(l.ofMinute).toLocaleString('en-US')} פוסטים בעולם בדקה הזו`, W / 2, y, `400 20px ${SANS}`, 'center'); y += 28;
  he(g, `מקור: ${l.source}`, W / 2, y, `400 16px ${SANS}`, 'center'); y += 30;
  return crop(c, y);
}

// 1-bit preview, exactly what a thermal head can print
export function thermal(cv) {
  const g = cv.getContext('2d'), d = g.getImageData(0, 0, cv.width, cv.height);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11 < 150 ? 0 : 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
  }
  g.putImageData(d, 0, 0); return cv;
}

// ---------- D. ASCII testimony: the whole slip in English, monospace, with an ASCII barcode made of the post ----------
export const EN_TIER = {
  trope: 'CODE / TROPE', denial: 'HOLOCAUST DENIAL', slur: 'SLUR', money: 'MONEY & BANKERS', control: 'WORLD CONTROL',
  conspiracy: 'CONSPIRACY', dehuman: 'DEHUMANIZATION', zionism: 'ZIONISM', israel: 'ISRAEL / GAZA / IDF',
  violence: 'VIOLENCE', mention: 'MENTION', discourse: 'ABOUT ANTISEMITISM',
};
const EN_HUMAN = { 'אנטישמי (IHRA)': 'ANTISEMITIC (IHRA)', 'לא אנטישמי': 'NOT ANTISEMITIC', 'דברי שנאה': 'HATE SPEECH', 'פוגעני': 'OFFENSIVE' };
const RAMP = '.:-=+*#%@';                         // density by word length

export function designD(l, name = 'TESTIMONY') {
  const COLS = 46, ROWS = 16;
  const [c, g] = canvas(); const cw = (W - 2 * P) / COLS, fs = cw / 0.6;
  const font = w => `${w} ${fs}px ${MONO}`;
  let y = P + fs;
  const line = (t, w = 400) => { en(g, t.slice(0, COLS), P, y, font(w)); y += fs * 1.3; };
  const rule = ch => line(ch.repeat(COLS));
  const kv = (k, v) => {
    const head = ` ${k} ${'.'.repeat(Math.max(2, 13 - k.length))} `, room = COLS - head.length;
    let rest = String(v), first = true;
    while (rest.length) {
      let cut = rest.length <= room ? rest.length : rest.lastIndexOf(' ', room);
      if (cut <= 0) cut = room;
      line((first ? head : ' '.repeat(head.length)) + rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim(); first = false;
    }
  };
  const right = (a, b) => line(a + ' '.repeat(Math.max(1, COLS - a.length - b.length)) + b);

  rule('=');
  right(' ' + name.split('').join(' '), '#' + String(l.n).padStart(4, '0') + ' ');
  rule('=');
  line(` ${l.date.split('.').reverse().join('-')}  ${l.time}   ${l.platform.toUpperCase()}   EN`);
  rule('-');

  // ASCII barcode: one column per word, height = word length, character = density by length.
  // Caught words stand full height, inverted, their letters stacked top to bottom.
  const words = [];
  for (const k of tokens(l)) {
    if (!k.bar) { if (words.length && words[words.length - 1].t !== ' ') words.push({ t: ' ', gap: true }); words.push(k); words.push({ t: ' ', gap: true }); }
    else words.push(k);
  }
  words.splice(COLS);
  const x0 = P + (COLS - words.length) * cw / 2, top = y - fs * 0.6, rowH = fs * 1.02;
  words.forEach(({ t, bar }, i) => {
    const x = x0 + i * cw;
    if (words[i].gap) return;
    if (bar) {
      const h = Math.min(ROWS, 2 + t.length), ch = RAMP[Math.min(RAMP.length - 1, t.length - 1)];
      for (let r = ROWS - h; r < ROWS; r++) en(g, ch, x, top + r * rowH + fs * 0.8, font(700));
    } else {
      g.fillRect(x - 1, top, cw + 1, ROWS * rowH);
      g.fillStyle = '#fff';
      t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROWS).split('').forEach((ch, r) => en(g, ch, x, top + r * rowH + fs * 0.8, font(700)));
      g.fillStyle = '#000';
    }
  });
  y = top + ROWS * rowH + fs * 1.1;
  const nWords = words.filter(w => !w.gap).length;
  const code = [String(l.n).padStart(4, '0'), l.time.replace(/:/g, ''), String(l.ofMinute).padStart(5, '0'), String(l.score).padStart(2, '0'), String(nWords).padStart(2, '0')].join(' ');
  line(' '.repeat(Math.floor((COLS - code.length) / 2)) + code);
  rule('-');

  kv('SEARCH TERM', l.searchKw || '-');
  kv('CAUGHT', (l.words || []).join(' / ') || '-');
  kv('CATEGORY', EN_TIER[l.tier] || 'NOT DETECTED');
  rule('-');
  kv('HUMAN', EN_HUMAN[l.human] || l.human);
  kv('MACHINE', l.caught ? `DETECTED (SCORE ${l.score})` : `MISSED (SCORE ${l.score})`);
  line(`   [${'X'}] PEOPLE   [${l.caught ? 'X' : ' '}] MACHINE`);
  rule('-');
  y += fs * 0.3;
  const ratio = `1 OF ${Number(l.ofMinute).toLocaleString('en-US')}`;
  const bs = fitFont(g, ratio, W - 2 * P, fs * 2.6, 700);
  en(g, ratio, W / 2, y + bs * 0.55, `700 ${bs}px ${MONO}`, 'center'); y += bs * 1.1;
  line('     POSTS IN THE WORLD THIS MINUTE');
  rule('-');
  line(' USER .......... NOT STORED');
  line(' X ............. CLOSED (PAID ACCESS)');
  line(' FACEBOOK/INSTA  CLOSED TO THE PUBLIC');
  line(` SOURCE: ${l.source.toUpperCase()}`.slice(0, COLS));
  line(' CC BY 4.0');
  rule('=');
  line('     WHAT DOES THE SYSTEM NOT SEE?');
  return crop(c, y + 6);
}

// ---------- shared ASCII frame: header, body (drawn by each variant), data and footer ----------
function asciiSlip(l, title, body) {
  const COLS = 46, [c, g] = canvas(4000), cw = (W - 2 * P) / COLS, fs = cw / 0.6;
  const font = w => `${w} ${fs}px ${MONO}`;
  const S = { y: P + fs, COLS, cw, fs, g, font };
  S.line = (t, w = 400) => { en(g, t.slice(0, COLS), P, S.y, font(w)); S.y += fs * 1.3; };
  S.rule = ch => S.line(ch.repeat(COLS));
  S.center = (t, w = 400) => S.line(' '.repeat(Math.max(0, Math.floor((COLS - t.length) / 2))) + t, w);
  const kv = (k, v) => S.line(` ${k} ${'.'.repeat(Math.max(2, 13 - k.length))} ${v}`.slice(0, COLS));
  S.rule('=');
  const a = ' ' + title.split('').join(' '), b = '#' + String(l.n).padStart(4, '0') + ' ';
  S.line(a + ' '.repeat(Math.max(1, COLS - a.length - b.length)) + b);
  S.rule('=');
  S.line(` ${l.date.split('.').reverse().join('-')}  ${l.time}   ${l.platform.toUpperCase()}   EN`);
  S.rule('-');
  body(S);
  S.rule('-');
  kv('SEARCH TERM', l.searchKw || '-');
  kv('CAUGHT', (l.words || []).join(' / ') || '-');
  kv('CATEGORY', EN_TIER[l.tier] || 'NOT DETECTED');
  kv('HUMAN', EN_HUMAN[l.human] || l.human);
  kv('MACHINE', l.caught ? `DETECTED (SCORE ${l.score})` : `MISSED (SCORE ${l.score})`);
  S.rule('-');
  S.center(`1 OF ${Number(l.ofMinute).toLocaleString('en-US')} POSTS THIS MINUTE`, 700);
  S.line(` USER NOT STORED · X CLOSED · META CLOSED`);
  S.line(` ${l.source.toUpperCase()} · CC BY 4.0`);
  S.rule('=');
  return crop(c, S.y + 4);
}

// E. Seismograph: the post runs down the paper, one line per word, width = word length.
export function designE(l) {
  return asciiSlip(l, 'TESTIMONY', S => {
    const mid = S.COLS / 2;
    tokens(l).slice(0, 40).forEach(({ t, bar }, i) => {
      if (bar) {
        const half = Math.min(mid - 2, t.length * 1.6) | 0, ch = RAMP[Math.min(RAMP.length - 1, t.length - 1)];
        S.line(' '.repeat(mid - half) + ch.repeat(half * 2), 700);
      } else {                                     // caught word: inverted band across the full width
        const word = ` ${t.toUpperCase()} `, x0 = P, yb = S.y - S.fs * 0.95;
        S.g.fillRect(x0, yb, S.COLS * S.cw, S.fs * 1.3);
        S.g.fillStyle = '#fff';
        const pad = '>'.repeat(Math.floor((S.COLS - word.length) / 2));
        S.line((pad + word + '<'.repeat(S.COLS)).slice(0, S.COLS), 700);
        S.g.fillStyle = '#000';
      }
    });
  });
}

// F. Banner: the caught word is drawn in big ASCII art, the rest of the post is a field of dots.
export function designF(l) {
  return asciiSlip(l, 'TESTIMONY', S => {
    // render the word big on a hidden canvas, stretch it to fill the band, then sample every character cell
    const word = (mainWord(l) || '?').toUpperCase(), cols = S.COLS, rows = 12, SX = 6, SY = 12;
    const t = document.createElement('canvas'); t.width = cols * SX; t.height = rows * SY;
    const tg = t.getContext('2d'); tg.fillStyle = '#fff'; tg.fillRect(0, 0, t.width, t.height);
    let size = 200; tg.font = `900 ${size}px Arial`;
    while (tg.measureText(word).width > t.width * 0.96 && size > 8) { size -= 2; tg.font = `900 ${size}px Arial`; }
    const stretch = (t.height * 0.92) / (size * 0.72);
    tg.setTransform(1, 0, 0, stretch, 0, t.height / 2);
    tg.fillStyle = '#000'; tg.textAlign = 'center'; tg.textBaseline = 'middle'; tg.fillText(word, t.width / 2, size * 0.02);
    const px = tg.getImageData(0, 0, t.width, t.height).data;
    for (let r = 0; r < rows; r++) {
      let line = '';
      for (let x = 0; x < cols; x++) {
        let sum = 0;
        for (let yy = 0; yy < SY; yy++) for (let xx = 0; xx < SX; xx++) sum += px[((r * SY + yy) * t.width + x * SX + xx) * 4];
        const v = sum / (SX * SY);
        line += v < 70 ? '#' : v < 140 ? '%' : v < 200 ? '+' : v < 245 ? '.' : ' ';
      }
      S.line(line, 700);
    }
    S.y += S.fs * 0.3;
    // the whole post as a field: one character per word, caught words written in
    let s = ' ';
    for (const { t: tk, bar } of tokens(l)) {
      const piece = bar ? RAMP[Math.min(RAMP.length - 1, tk.length - 1)] + ' ' : `[${tk.toUpperCase()}] `;
      if (s.length + piece.length > S.COLS) { S.line(s); s = ' '; }
      s += piece;
    }
    if (s.trim()) S.line(s);
  });
}

// G. Punched tape: every word punched as its length in binary, the way machines once read text.
export function designG(l) {
  return asciiSlip(l, 'TESTIMONY', S => {
    S.line('  WORD  TAPE (LENGTH IN BINARY)     READ AS');
    tokens(l).slice(0, 32).forEach(({ t, bar }, i) => {
      const n = Math.min(t.length, 63), bits = n.toString(2).padStart(6, '0');
      const holes = bits.split('').map(b => (b === '1' ? 'O' : '.')).join(' ');
      const tape = `|${holes.slice(0, 5)} o ${holes.slice(6)}|`;
      const readAs = bar ? '.'.repeat(Math.min(n, 12)) : t.toUpperCase();
      const row = `  ${String(i + 1).padStart(3, '0')}   ${tape}   ${readAs}`;
      if (!bar) {
        S.g.fillRect(P, S.y - S.fs * 0.95, S.COLS * S.cw, S.fs * 1.3);
        S.g.fillStyle = '#fff'; S.line(row, 700); S.g.fillStyle = '#000';
      } else S.line(row);
    });
  });
}

// ---------- H. Sigil: every post draws its own symbol from a fixed set of rules ----------
// RULES
//  1. Category  -> the core shape (money = circle, control = grid square, conspiracy = linked triangle, ...)
//  2. People    -> core is FILLED when the human annotators judged the post hostile, outlined when not
//  3. Machine   -> the frame is CLOSED when our filter caught it, BROKEN (open at the top) when it missed
//  4. Score     -> one echo ring around the core per point (max 7)
//  5. Words     -> one tick per word around the core, tick length = word length
//  6. Caught    -> the caught words' ticks run all the way out to the frame, thick
//  7. Other categories -> small satellite shapes in the corners
//  8. Platform  -> notches on the frame edge (Twitter 1, Gab 2, Bluesky 3, Mastodon 4)
import { analyze as _an } from './filter.js';

export const SIGIL_ORDER = ['slur', 'violence', 'denial', 'dehuman', 'trope', 'conspiracy', 'control', 'money', 'zionism', 'israel', 'discourse', 'mention'];

function prim(g, kind, x, y, s, fill, lw = 4) {
  g.lineWidth = lw; g.beginPath();
  const done = () => { fill ? g.fill() : g.stroke(); };
  switch (kind) {
    case 'money': g.arc(x, y, s, 0, Math.PI * 2); done(); break;
    case 'control': {
      if (fill) g.fillRect(x - s, y - s, 2 * s, 2 * s); else g.strokeRect(x - s, y - s, 2 * s, 2 * s);
      g.strokeStyle = fill ? '#fff' : '#000'; g.lineWidth = Math.max(2, lw / 2);
      for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(x - s + (2 * s * i) / 3, y - s); g.lineTo(x - s + (2 * s * i) / 3, y + s); g.moveTo(x - s, y - s + (2 * s * i) / 3); g.lineTo(x + s, y - s + (2 * s * i) / 3); g.stroke(); }
      g.strokeStyle = '#000'; break;
    }
    case 'conspiracy': {
      const pts = [0, 1, 2].map(i => [x + s * Math.cos(-Math.PI / 2 + i * 2.094), y + s * Math.sin(-Math.PI / 2 + i * 2.094)]);
      g.moveTo(...pts[0]); pts.slice(1).forEach(p => g.lineTo(...p)); g.closePath(); done();
      pts.forEach(([px, py]) => { g.beginPath(); g.arc(px, py, s * 0.16, 0, Math.PI * 2); g.fill(); });
      g.beginPath(); g.arc(x, y, s * 0.18, 0, Math.PI * 2); fill ? (g.fillStyle = '#fff', g.fill(), g.fillStyle = '#000') : g.fill(); break;
    }
    case 'dehuman': for (let i = 0; i < 6; i++) {          // a broken circle, pieces pushed apart
      const a = (i / 6) * Math.PI * 2, o = s * 0.14;
      g.beginPath(); g.moveTo(x + Math.cos(a + 0.5) * o, y + Math.sin(a + 0.5) * o);
      g.arc(x + Math.cos(a + 0.5) * o, y + Math.sin(a + 0.5) * o, s, a + 0.08, a + 1.0); g.closePath(); done();
    } break;
    case 'zionism': for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; i ? g.lineTo(x + s * Math.cos(a), y + s * Math.sin(a)) : g.moveTo(x + s, y); } g.closePath(); done(); break;
    case 'israel': if (fill) g.fillRect(x - s * 1.2, y - s * 0.3, s * 2.4, s * 0.6); else g.strokeRect(x - s * 1.2, y - s * 0.3, s * 2.4, s * 0.6); break;
    case 'violence': for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r = i % 2 ? s * 0.45 : s; i ? g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) : g.moveTo(x + r, y); } g.closePath(); done(); break;
    case 'slur': g.lineWidth = s * (fill ? 0.42 : 0.18); g.lineCap = 'square';
      g.moveTo(x - s * 0.8, y - s * 0.8); g.lineTo(x + s * 0.8, y + s * 0.8); g.moveTo(x + s * 0.8, y - s * 0.8); g.lineTo(x - s * 0.8, y + s * 0.8); g.stroke(); g.lineCap = 'butt'; break;
    case 'trope': for (let i = 0; i < 3; i++) {             // the "echo": three nested brackets on each side
      g.lineWidth = lw * (fill ? 1.6 : 1); const r = s * (0.45 + i * 0.25);
      g.beginPath(); g.arc(x, y, r, Math.PI * 0.65, Math.PI * 1.35); g.stroke();
      g.beginPath(); g.arc(x, y, r, -Math.PI * 0.35, Math.PI * 0.35); g.stroke();
    } break;
    case 'denial': g.setLineDash([s * 0.18, s * 0.14]); g.lineWidth = lw * (fill ? 2 : 1); g.arc(x, y, s, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); break;
    case 'discourse': g.arc(x, y, s * 0.55, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(x, y, s * 0.2, 0, Math.PI * 2); g.fill(); break;
    case 'mention': g.arc(x, y, s * (fill ? 0.5 : 0.3), 0, Math.PI * 2); fill ? g.fill() : g.stroke(); break;
    default: g.setLineDash([6, 8]); g.strokeRect(x - s * 0.6, y - s * 0.6, s * 1.2, s * 1.2); g.setLineDash([]);
  }
}

export function drawSigil(g, l, cx, cy, R) {
  const tiers = l.tiers || _an((l.words || []).join(' ')).tiers;
  const ordered = SIGIL_ORDER.filter(t => tiers.includes(t));
  const main = l.tier && ordered.includes(l.tier) ? l.tier : ordered[0];
  const others = ordered.filter(t => t !== main && t !== 'mention').slice(0, 4);
  const hostile = !/^לא|^NOT/.test(l.human || '');
  g.fillStyle = '#000'; g.strokeStyle = '#000';

  // 3. frame: closed if the machine caught it, open at the top if it missed
  g.lineWidth = 6; const F = R;
  if (l.caught) g.strokeRect(cx - F, cy - F, 2 * F, 2 * F);
  else {
    g.beginPath(); g.moveTo(cx - F * 0.35, cy - F); g.lineTo(cx - F, cy - F); g.lineTo(cx - F, cy + F); g.lineTo(cx + F, cy + F); g.lineTo(cx + F, cy - F); g.lineTo(cx + F * 0.35, cy - F); g.stroke();
  }
  // 8. platform notches
  const notches = { Twitter: 1, Gab: 2, Bluesky: 3, Mastodon: 4 }[l.platform] || 1;
  for (let i = 0; i < notches; i++) g.fillRect(cx + F - 16 - i * 22, cy + F - 2, 12, 14);

  // 5 + 6. ticks: one per word, around a ring
  const toks = tokens(l).slice(0, 60), n = toks.length, r0 = R * 0.62;
  toks.forEach(({ t, bar }, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const len = bar ? Math.min(t.length, 14) * R * 0.017 : null;
    const r1 = bar ? r0 + len : R * 0.97 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    g.lineWidth = bar ? 2.5 : 7;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
  });

  // 4. echo rings = score
  for (let k = 1; k <= Math.min(l.score || 0, 7); k++) { g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R * 0.38 + k * R * 0.028, 0, Math.PI * 2); g.stroke(); }

  // 1 + 2. core shape
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, R * 0.37, 0, Math.PI * 2); g.fill(); g.fillStyle = '#000';
  prim(g, main, cx, cy, R * 0.3, hostile, 5);

  // 7. satellites in the corners
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  others.forEach((t, i) => prim(g, t, cx + corners[i][0] * R * 0.8, cy + corners[i][1] * R * 0.8, R * 0.09, false, 3));
  return { main, others, hostile };
}

export function designH(l) {
  const [c, g] = canvas(); let y = 46;
  en(g, 'TESTIMONY', P, y, `700 34px ${MONO}`);
  en(g, '#' + String(l.n).padStart(4, '0'), W - P, y, `500 28px ${MONO}`, 'right');
  y += 16; dash(g, y); y += 24;
  const R = (W - 2 * P) / 2 - 6;
  const info = drawSigil(g, l, W / 2, y + R + 6, R);
  y += 2 * R + 46;
  en(g, (l.words || []).join(' · ').toUpperCase() || '-', W / 2, y, `700 24px ${MONO}`, 'center'); y += 20;
  dash(g, y); y += 34;
  const kv = (k, v) => { en(g, k, P, y, `400 21px ${MONO}`); en(g, v, W - P, y, `500 21px ${MONO}`, 'right'); y += 30; };
  kv('CATEGORY', EN_TIER[info.main] || 'NONE');
  kv('PEOPLE', EN_HUMAN[l.human] || l.human);
  kv('MACHINE', l.caught ? `CAUGHT · ${l.score}` : `MISSED · ${l.score}`);
  kv('PLATFORM', l.platform.toUpperCase());
  kv('TIME', `${l.date.split('.').reverse().join('-')} ${l.time}`);
  dash(g, y - 8); y += 30;
  en(g, `1 OF ${Number(l.ofMinute).toLocaleString('en-US')} POSTS THIS MINUTE`, W / 2, y, `700 22px ${MONO}`, 'center'); y += 30;
  en(g, `${l.source.toUpperCase()} · CC BY 4.0`, W / 2, y, `400 16px ${MONO}`, 'center'); y += 26;
  return crop(c, y);
}

// the key: printed once and hung on the wall, so visitors can read every slip
export function sigilLegend() {
  const [c, g] = canvas(); let y = 50;
  en(g, 'HOW TO READ A TESTIMONY', W / 2, y, `700 28px ${MONO}`, 'center'); y += 20; dash(g, y); y += 30;
  const cats = SIGIL_ORDER.filter(k => k !== 'mention' && k !== 'discourse').concat(['mention']);
  const cols = 3, cwid = (W - 2 * P) / cols, rh = 116;
  cats.forEach((k, i) => {
    const cx = P + cwid * (i % cols) + cwid / 2, cy = y + Math.floor(i / cols) * rh + 40;
    prim(g, k, cx, cy, 30, true, 4);
    en(g, (EN_TIER[k] || k).replace(' & ', '/'), cx, cy + 62, `500 15px ${MONO}`, 'center');
  });
  y += Math.ceil(cats.length / cols) * rh + 10; dash(g, y); y += 34;
  const rules = ['FILLED CORE ... PEOPLE: HOSTILE', 'OUTLINE CORE .. PEOPLE: NOT HOSTILE', 'CLOSED FRAME .. MACHINE CAUGHT IT',
    'BROKEN FRAME .. MACHINE MISSED IT', 'RINGS ......... MACHINE SCORE', 'TICKS ......... ONE PER WORD',
    'LONG TICK ..... A CAUGHT WORD', 'CORNERS ....... OTHER CATEGORIES', 'NOTCHES ....... 1 X  2 GAB  3 BSKY'];
  rules.forEach(r => { en(g, r, P, y, `400 20px ${MONO}`); y += 30; });
  return crop(c, y + 6);
}

// ---------- I. Notation: a visual Morse code. Read left to right, row by row, one mark per word ----------
// RULES
//  LENGTH    a mark is as long as its word (one unit per letter); words of 1-3 letters become dots, one per letter
//  POSITION  ordinary words sit on the middle line; a caught word jumps to its category's lane
//            (hostile categories above the line, political words and mentions below)
//  THICKNESS a caught word is thick; the heavier its weight in the filter, the thicker the mark
//  START     the call sign: dots for the platform (1 X/Twitter, 2 Gab, 3 Bluesky, 4 Mastodon)
//  END       closed double bar = the machine caught it, a single broken bar = it missed;
//            filled square = people judged it hostile, hollow = not; small ticks above = machine score
export const LANES = ['slur', 'violence', 'denial', 'dehuman', 'trope', 'conspiracy', 'control', 'money', '_', 'zionism', 'israel', 'discourse', 'mention'];
const LANE_CODE = { slur: 'SL', violence: 'VI', denial: 'DN', dehuman: 'DH', trope: 'TR', conspiracy: 'CN', control: 'CT', money: 'MN', _: '--', zionism: 'ZN', israel: 'IL', discourse: 'AS', mention: 'JW' };

function notation(g, l, x0, y0, width, opt = {}) {
  const laneH = opt.laneH || 10, unit = opt.unit || 5, gap = opt.gap || 8, rowGap = opt.rowGap || 34, labels = opt.labels !== false;
  const lanes = LANES.length, staffH = (lanes - 1) * laneH, mid = LANES.indexOf('_');
  const left = x0 + (labels ? 30 : 0), right = x0 + width;
  let x = left, row = 0;
  const top = () => y0 + row * (staffH + rowGap);
  const laneY = i => top() + i * laneH;
  const staff = () => {                                      // sparse dot grid for the lanes, solid middle line
    for (let i = 0; i < lanes; i++) { if (i === mid) continue; for (let xx = left; xx <= right; xx += 22) g.fillRect(xx, laneY(i), 1.6, 1.6); }
    g.lineWidth = 2; g.beginPath(); g.moveTo(left, laneY(mid)); g.lineTo(right, laneY(mid)); g.stroke();
    if (labels) for (let i = 0; i < lanes; i++) if (i !== mid) en(g, LANE_CODE[LANES[i]], x0, laneY(i) + 4, `500 10px ${MONO}`);
  };
  const newRow = () => { row++; x = left; staff(); };
  staff();

  // call sign: platform dots
  const calls = { Twitter: 1, Gab: 2, Bluesky: 3, Mastodon: 4 }[l.platform] || 1;
  for (let i = 0; i < calls; i++) { g.beginPath(); g.arc(x + 4, laneY(mid), 4, 0, Math.PI * 2); g.fill(); x += 11; }
  x += gap * 1.5;

  const caughtLabels = [];
  for (const { t, bar } of tokens(l)) {
    const n = t.length;
    let lane = mid, weight = 0;
    if (!bar) {
      const a = _an(t); const h = a.hits.slice().sort((p, q) => q.w - p.w)[0];
      if (h) { lane = LANES.indexOf(h.tier); weight = h.w; if (lane < 0) lane = mid; }
    }
    const dots = n <= 3;
    const w = dots ? n * 9 : n * unit;
    if (x + w > right) newRow();
    const y = laneY(lane);
    if (!bar) {                                               // caught: thick, in its lane, with a stem to the middle line
      const th = 4 + weight * 2.5;
      g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, laneY(mid)); g.stroke();
      if (dots) for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x + 4 + i * 9, y, th / 2 + 1, 0, Math.PI * 2); g.fill(); }
      else g.fillRect(x, y - th / 2, w, th);
      caughtLabels.push([t, x + w / 2, top() + staffH + 14]);
    } else if (dots) for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x + 4 + i * 9, y, 2.6, 0, Math.PI * 2); g.fill(); }
    else g.fillRect(x, y - 1.5, w, 3);
    x += w + gap;
  }

  // end mark
  if (x + 46 > right) newRow();
  const ty = laneY(0) + 2, by = laneY(lanes - 1) - 2;
  if (l.caught) { g.fillRect(x, ty, 6, by - ty); g.fillRect(x + 10, ty, 2, by - ty); }
  else { g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(x + 4, ty); g.lineTo(x + 4, by); g.stroke(); g.setLineDash([]); }
  const hostile = !/^לא|^NOT/.test(l.human || '');
  g.lineWidth = 2.5; const sq = 14, sx = x + 22, sy = laneY(mid) - sq / 2;
  hostile ? g.fillRect(sx, sy, sq, sq) : g.strokeRect(sx, sy, sq, sq);
  for (let i = 0; i < Math.min(l.score || 0, 9); i++) g.fillRect(sx + (i % 3) * 5, ty + 2 + Math.floor(i / 3) * 6, 3, 4);

  let lastEnd = -1e9, lastY = 0;                               // labels under the staff, stepped when they collide
  for (const [t, lx, ly] of caughtLabels) {
    g.font = `700 11px ${MONO}`; const w = g.measureText(t).width;
    const yy = ly === lastY && lx - w / 2 < lastEnd + 6 ? ly + 12 : ly;
    en(g, t.toUpperCase(), lx, yy, `700 11px ${MONO}`, 'center'); lastEnd = lx + w / 2; lastY = ly;
  }
  return top() + staffH + 22;
}

export function designI(l) {
  const [c, g] = canvas(); let y = 46;
  en(g, 'TESTIMONY', P, y, `700 34px ${MONO}`);
  en(g, '#' + String(l.n).padStart(4, '0'), W - P, y, `500 28px ${MONO}`, 'right');
  y += 16; dash(g, y); y += 34;
  y = notation(g, l, P, y, W - 2 * P);
  y += 6; dash(g, y); y += 34;
  const kv = (k, v) => { en(g, k, P, y, `400 21px ${MONO}`); en(g, v, W - P, y, `500 21px ${MONO}`, 'right'); y += 30; };
  kv('CAUGHT', (l.words || []).join(' / ').toUpperCase() || '-');
  kv('CATEGORY', EN_TIER[l.tier] || 'NONE');
  kv('PEOPLE', EN_HUMAN[l.human] || l.human);
  kv('MACHINE', l.caught ? `CAUGHT · ${l.score}` : `MISSED · ${l.score}`);
  kv('PLATFORM', l.platform.toUpperCase());
  kv('TIME', `${l.date.split('.').reverse().join('-')} ${l.time}`);
  dash(g, y - 8); y += 30;
  en(g, `1 OF ${Number(l.ofMinute).toLocaleString('en-US')} POSTS THIS MINUTE`, W / 2, y, `700 22px ${MONO}`, 'center'); y += 30;
  en(g, `${l.source.toUpperCase()} · CC BY 4.0`, W / 2, y, `400 16px ${MONO}`, 'center'); y += 26;
  return crop(c, y);
}

export function notationLegend() {
  const [c, g] = canvas(); let y = 50;
  en(g, 'HOW TO READ A TESTIMONY', W / 2, y, `700 28px ${MONO}`, 'center'); y += 20; dash(g, y); y += 40;
  const ex = (label, draw) => { draw(P + 10, y); en(g, label, P + 170, y + 5, `400 18px ${MONO}`); y += 40; };
  ex('A WORD (LENGTH = LETTERS)', (x, yy) => g.fillRect(x, yy - 1.5, 60, 3));
  ex('A SHORT WORD (1 DOT/LETTER)', (x, yy) => [0, 1, 2].forEach(i => { g.beginPath(); g.arc(x + 4 + i * 9, yy, 2.6, 0, 7); g.fill(); }));
  ex('A CAUGHT WORD (THICK)', (x, yy) => g.fillRect(x, yy - 7, 70, 14));
  ex('HEAVIER WORD = THICKER', (x, yy) => { g.fillRect(x, yy - 3, 40, 6); g.fillRect(x + 50, yy - 6, 40, 12); g.fillRect(x + 100, yy - 9, 40, 18); });
  ex('PLATFORM CALL SIGN', (x, yy) => [0, 1].forEach(i => { g.beginPath(); g.arc(x + 4 + i * 11, yy, 4, 0, 7); g.fill(); }));
  ex('MACHINE CAUGHT IT', (x, yy) => { g.fillRect(x, yy - 18, 6, 36); g.fillRect(x + 10, yy - 18, 2, 36); });
  ex('MACHINE MISSED IT', (x, yy) => { g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(x + 4, yy - 18); g.lineTo(x + 4, yy + 18); g.stroke(); g.setLineDash([]); });
  ex('PEOPLE: HOSTILE / NOT', (x, yy) => { g.fillRect(x, yy - 7, 14, 14); g.lineWidth = 2.5; g.strokeRect(x + 30, yy - 7, 14, 14); });
  y += 6; dash(g, y); y += 34;
  en(g, 'LANES (TOP TO BOTTOM)', P, y, `700 18px ${MONO}`); y += 30;
  LANES.forEach(k => { if (k === '_') { en(g, '--  ORDINARY WORDS (MIDDLE LINE)', P, y, `500 16px ${MONO}`); } else en(g, `${LANE_CODE[k]}  ${EN_TIER[k]}`, P, y, `400 16px ${MONO}`); y += 24; });
  return crop(c, y + 6);
}
export const notationAt = (g, l, x, y, w) => notation(g, l, x, y, w);

// ---------- J. Clock panel: a wall of small clocks, like a mechanical digital clock ----------
// Every slip is a 13 x 9 panel of dials, each with two hands.
// RULES
//  MIDDLE BAND  the hands line up to show the time of the post (HH:MM), seven-segment style
//               when the MACHINE MISSED the post, the band does not form digits: the time stays unseen
//  WORD DIALS   the rows above and below: one dial per word, in order
//               short hand = word length (1 letter = 1 o'clock ... 12+ = 12 o'clock); long hand rests at 6
//  CAUGHT WORD  the dial turns solid, and its long hand points to the category's hour
//  PANEL        black panel = PEOPLE judged the post hostile, white panel = they did not
//  IDLE         unused dials rest at 7:30
export const CAT_HOUR = { slur: 12, violence: 1, denial: 2, dehuman: 3, trope: 4, conspiracy: 5, discourse: 6, control: 7, money: 8, zionism: 9, israel: 10, mention: 11 };
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const IDLE = [225, 225];

function digitCells(d) {                       // 3 x 5 cells for one seven-segment digit: [row][col] = [angle, angle] | null
  const on = new Set(SEG[d]); const cells = Array.from({ length: 5 }, () => Array(3).fill(null));
  const H = [90, 270], V = [0, 180];
  if (on.has('a')) cells[0][1] = H; if (on.has('g')) cells[2][1] = H; if (on.has('d')) cells[4][1] = H;
  if (on.has('f')) cells[1][0] = V; if (on.has('b')) cells[1][2] = V; if (on.has('e')) cells[3][0] = V; if (on.has('c')) cells[3][2] = V;
  for (const r of [0, 2, 4]) for (const c of [0, 2]) {           // corners: join the segments that meet there (two hands max)
    const up = r > 0 && cells[r - 1][c] === V, down = r < 4 && cells[r + 1][c] === V, side = cells[r][1] === H;
    const toward = c === 0 ? 90 : 270, hands = [];
    if (up) hands.push(0); if (down) hands.push(180); if (side && hands.length < 2) hands.push(toward);
    if (hands.length === 1) hands.push(hands[0]);
    if (hands.length) cells[r][c] = hands;
  }
  return cells;
}

export function clockPanel(g, l, x0, y0, width) {
  const COLS = 13, ROWS = 9, cs = width / COLS, R = cs * 0.44;
  const hostile = !/^לא|^NOT/.test(l.human || '');
  const ink = hostile ? '#fff' : '#000', panel = hostile ? '#000' : '#fff';
  g.fillStyle = panel; g.fillRect(x0, y0, width, ROWS * cs);
  if (!hostile) { g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeRect(x0, y0, width, ROWS * cs); }

  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  // time digits in rows 2-6: H H : M M  -> columns 0-2, 3-5, [6 colon], 7-9, 10-12
  const [hh, mm] = l.time.split(':');
  const digits = (hh + mm).split('').map(Number), at = [0, 3, 7, 10];
  if (l.caught) digits.forEach((d, i) => digitCells(d).forEach((row, r) => row.forEach((h, c) => { if (h) grid[r + 2][at[i] + c] = { hands: h, seg: true }; })));
  if (l.caught) { grid[3][6] = { dot: true }; grid[5][6] = { dot: true }; }

  // word dials: rows 0-1 and 7-8
  const slots = [];
  for (const r of [0, 1, 7, 8]) for (let c = 0; c < COLS; c++) slots.push([r, c]);
  tokens(l).slice(0, slots.length).forEach(({ t, bar }, i) => {
    const [r, c] = slots[i], len = Math.min(t.length, 12);
    const hour = (len % 12) * 30;
    if (bar) grid[r][c] = { hands: [hour, 180], word: true };
    else {
      const h = _an(t).hits.sort((p, q) => q.w - p.w)[0];
      grid[r][c] = { hands: [hour, ((CAT_HOUR[h?.tier] ?? 11) % 12) * 30], caught: true };
    }
  });

  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const cx = x0 + c * cs + cs / 2, cy = y0 + r * cs + cs / 2, cell = grid[r][c];
    g.lineWidth = 1.5; g.strokeStyle = ink;
    if (cell?.caught) { g.fillStyle = ink; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill(); }
    else { g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke(); }
    if (cell?.dot) { g.fillStyle = ink; g.beginPath(); g.arc(cx, cy, R * 0.28, 0, Math.PI * 2); g.fill(); continue; }
    const [a1, a2] = cell ? cell.hands : IDLE;
    const handColor = cell?.caught ? panel : ink;
    const hand = (deg, len, wdt) => {
      const a = (deg - 90) * Math.PI / 180;
      g.strokeStyle = handColor; g.lineWidth = wdt; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); g.stroke();
    };
    if (cell?.seg) { hand(a1, R * 1.14, cs * 0.3); hand(a2, R * 1.14, cs * 0.3); }       // digits: bold, edge to edge
    else if (cell) { hand(a1, R * 0.55, cs * 0.12); hand(a2, R * 0.85, cs * 0.06); }    // word: short hour, long minute
    else { hand(a1, R * 0.5, cs * 0.04); hand(a2, R * 0.5, cs * 0.04); }                 // idle
    g.lineCap = 'butt';
  }
  g.fillStyle = '#000'; g.strokeStyle = '#000';
  return y0 + ROWS * cs;
}

export function designJ(l) {
  const [c, g] = canvas(); let y = 46;
  en(g, 'TESTIMONY', P, y, `700 34px ${MONO}`);
  en(g, '#' + String(l.n).padStart(4, '0'), W - P, y, `500 28px ${MONO}`, 'right');
  y += 22;
  y = clockPanel(g, l, P, y, W - 2 * P) + 34;
  en(g, (l.words || []).join(' · ').toUpperCase() || '-', W / 2, y, `700 22px ${MONO}`, 'center'); y += 18;
  dash(g, y); y += 32;
  const kv = (k, v) => { en(g, k, P, y, `400 21px ${MONO}`); en(g, v, W - P, y, `500 21px ${MONO}`, 'right'); y += 30; };
  kv('CATEGORY', EN_TIER[l.tier] || 'NONE');
  kv('PEOPLE', EN_HUMAN[l.human] || l.human);
  kv('MACHINE', l.caught ? `CAUGHT · ${l.score}` : `MISSED · ${l.score}`);
  kv('PLATFORM', l.platform.toUpperCase());
  dash(g, y - 8); y += 30;
  en(g, `1 OF ${Number(l.ofMinute).toLocaleString('en-US')} POSTS THIS MINUTE`, W / 2, y, `700 22px ${MONO}`, 'center'); y += 30;
  en(g, `${l.source.toUpperCase()} · CC BY 4.0`, W / 2, y, `400 16px ${MONO}`, 'center'); y += 26;
  return crop(c, y);
}

export function clockLegend() {
  const [c, g] = canvas(); let y = 50;
  en(g, 'HOW TO READ A TESTIMONY', W / 2, y, `700 28px ${MONO}`, 'center'); y += 20; dash(g, y); y += 34;
  const lines = [
    'MIDDLE BAND .. TIME OF THE POST',
    '               BLANK = THE MACHINE MISSED IT',
    'TOP + BOTTOM . ONE DIAL PER WORD, IN ORDER',
    'SHORT HAND ... WORD LENGTH (1-12 LETTERS)',
    'SOLID DIAL ... A CAUGHT WORD',
    'LONG HAND .... ITS CATEGORY (SEE CLOCK)',
    'BLACK PANEL .. PEOPLE: HOSTILE',
    'WHITE PANEL .. PEOPLE: NOT HOSTILE',
    'IDLE (7:30) .. NO WORD',
  ];
  lines.forEach(t => { en(g, t, P, y, `400 18px ${MONO}`); y += 28; });
  y += 10; dash(g, y); y += 30;
  // the category clock face
  const cx = W / 2, R = 170, cy = y + R + 20;
  g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R * 0.55, 0, Math.PI * 2); g.stroke();
  Object.entries(CAT_HOUR).forEach(([k, h]) => {
    const a = ((h % 12) * 30 - 90) * Math.PI / 180;
    g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.45, cy + Math.sin(a) * R * 0.45); g.lineTo(cx + Math.cos(a) * R * 0.6, cy + Math.sin(a) * R * 0.6); g.stroke();
    const rr = Math.abs(Math.cos(a)) > 0.8 ? 1.05 : 0.86, tx = cx + Math.cos(a) * R * rr, ty = cy + Math.sin(a) * R * 0.86 + 5;
    en(g, (EN_TIER[k] || k).split(' ')[0].replace('&', ''), tx, ty, `500 15px ${MONO}`, 'center');
  });
  en(g, 'CATEGORY', cx, cy + 6, `700 16px ${MONO}`, 'center');
  return crop(c, cy + R + 20);
}

// ---------- K. Modules: one grid of identical units; the post walks through them and leaves its figure ----------
// Inspired by the method of a clock-of-clocks: every module has the same two hands; only their angles change.
// RULES
//  REST         a module no word reached rests vertical
//  PATH         the post walks through the grid, one module per word, never crossing itself
//  TURN         each word turns the path by its length: length % 3 = 0 straight, 1 left, 2 right
//  CAUGHT WORD  the module becomes a solid node, and the path turns toward the category's side
//               (hostile categories turn left, political words and mentions turn right)
//  START        the column the path starts in = the platform
//  PANEL        dark = PEOPLE judged it hostile, light = they did not
//  STROKE       bold hands = the MACHINE caught it, thin hands = it missed
//  JUMP         when the walk is boxed in, the pen lifts and a new stroke starts at the nearest free module
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];              // up, right, down, left
const DIR_DEG = [0, 90, 180, 270];
const HOSTILE_TIERS = new Set(['slur', 'violence', 'denial', 'dehuman', 'trope', 'conspiracy', 'control', 'money']);

export function moduleWalk(l, COLS = 6, ROWS = 8) {
  const start = { Twitter: 2, Gab: 3, Bluesky: 1, Mastodon: 4 }[l.platform] ?? 2;
  let x = start, y = ROWS - 1, d = 0;
  const seen = new Set([`${x},${y}`]), path = [{ x, y, in: null, node: false }];
  for (const { t, bar } of tokens(l)) {
    let turn = t.length % 3, node = false;
    if (!bar) {
      node = true;
      const h = _an(t).hits.sort((p, q) => q.w - p.w)[0];
      turn = h && HOSTILE_TIERS.has(h.tier) ? 1 : 2;
    }
    const want = turn === 0 ? d : turn === 1 ? (d + 3) % 4 : (d + 1) % 4;
    const tries = [want, (want + 1) % 4, (want + 3) % 4, d];
    let moved = false;
    for (const nd of tries) {
      const nx = x + DIRS[nd][0], ny = y + DIRS[nd][1];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || seen.has(`${nx},${ny}`)) continue;
      path[path.length - 1].out = nd;
      x = nx; y = ny; d = nd; seen.add(`${x},${y}`);
      path.push({ x, y, in: (nd + 2) % 4, node }); moved = true; break;
    }
    if (!moved) {                                               // boxed in: lift the pen, start a new stroke nearby
      let best = null, bd = 1e9;
      for (let yy = 0; yy < ROWS; yy++) for (let xx = 0; xx < COLS; xx++) {
        if (seen.has(`${xx},${yy}`)) continue;
        const dist = Math.abs(xx - x) + Math.abs(yy - y);
        if (dist < bd) { bd = dist; best = [xx, yy]; }
      }
      if (!best) break;                                         // grid full
      [x, y] = best; seen.add(`${x},${y}`);
      path.push({ x, y, in: null, node });
    }
  }
  return path;
}

export function modulePanel(g, l, x0, y0, width, COLS = 6, ROWS = 8) {
  const cs = width / COLS, R = cs * 0.42;
  const hostile = !/^לא|^NOT/.test(l.human || '');
  const bg = hostile ? '#000' : '#fff', fg = hostile ? '#fff' : '#000';
  g.fillStyle = bg; g.fillRect(x0, y0, width, ROWS * cs);
  if (!hostile) { g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeRect(x0, y0, width, ROWS * cs); }
  const path = moduleWalk(l, COLS, ROWS), map = new Map(path.map(p => [`${p.x},${p.y}`, p]));
  const hand = (cx, cy, deg, len, w, hollow) => {
    const a = (deg - 90) * Math.PI / 180, ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len;
    g.lineCap = 'round'; g.strokeStyle = fg; g.lineWidth = w;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
    if (hollow) { g.strokeStyle = bg; g.lineWidth = w - 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke(); }
  };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const cx = x0 + c * cs + cs / 2, cy = y0 + r * cs + cs / 2, p = map.get(`${c},${r}`);
    g.strokeStyle = fg; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    if (!p) { hand(cx, cy, 0, R * 0.62, cs * 0.09); hand(cx, cy, 180, R * 0.02, cs * 0.09); continue; }   // rest
    if (p.node) { g.fillStyle = fg; g.beginPath(); g.arc(cx, cy, R * 0.92, 0, Math.PI * 2); g.fill(); }
    const dirs = [p.in, p.out].filter(v => v != null);
    if (!dirs.length) {                                          // a lone word between two pen lifts: a short dash
      g.strokeStyle = p.node ? bg : fg; g.lineWidth = l.caught ? cs * 0.24 : cs * 0.08; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - cs * 0.18, cy); g.lineTo(cx + cs * 0.18, cy); g.stroke(); continue;
    }
    if (dirs.length === 1) dirs.push(dirs[0]);
    const w = l.caught ? cs * 0.24 : cs * 0.08, len = cs * 0.5 + (l.caught ? w / 2 : 0);
    for (const dd of dirs) hand(cx, cy, DIR_DEG[dd], len, w);
    if (p.node) { g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, cs * 0.07, 0, Math.PI * 2); g.fill(); }
  }
  g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineCap = 'butt';
  return { bottom: y0 + ROWS * cs, steps: path.length };
}

export function designK(l) {
  const [c, g] = canvas(); let y = 46;
  en(g, 'TESTIMONY', P, y, `700 34px ${MONO}`);
  en(g, '#' + String(l.n).padStart(4, '0'), W - P, y, `500 28px ${MONO}`, 'right');
  y += 22;
  const { bottom } = modulePanel(g, l, P, y, W - 2 * P); y = bottom + 34;
  en(g, (l.words || []).join(' · ').toUpperCase() || '-', W / 2, y, `700 22px ${MONO}`, 'center'); y += 18;
  dash(g, y); y += 32;
  const kv = (k, v) => { en(g, k, P, y, `400 21px ${MONO}`); en(g, v, W - P, y, `500 21px ${MONO}`, 'right'); y += 30; };
  kv('CATEGORY', EN_TIER[l.tier] || 'NONE');
  kv('PEOPLE', EN_HUMAN[l.human] || l.human);
  kv('MACHINE', l.caught ? `CAUGHT · ${l.score}` : `MISSED · ${l.score}`);
  kv('PLATFORM', l.platform.toUpperCase());
  kv('TIME', `${l.date.split('.').reverse().join('-')} ${l.time}`);
  dash(g, y - 8); y += 30;
  en(g, `1 OF ${Number(l.ofMinute).toLocaleString('en-US')} POSTS THIS MINUTE`, W / 2, y, `700 22px ${MONO}`, 'center'); y += 30;
  en(g, `${l.source.toUpperCase()} · CC BY 4.0`, W / 2, y, `400 16px ${MONO}`, 'center'); y += 26;
  return crop(c, y);
}

export function moduleLegend() {
  const [c, g] = canvas(); let y = 50;
  en(g, 'HOW TO READ A TESTIMONY', W / 2, y, `700 28px ${MONO}`, 'center'); y += 20; dash(g, y); y += 34;
  [
    'EVERY MODULE HAS THE SAME TWO HANDS.',
    'THE POST WALKS THROUGH THE GRID,',
    'ONE MODULE PER WORD, NEVER CROSSING ITSELF.',
    '',
    'REST (VERTICAL) .. NO WORD REACHED IT',
    'STRAIGHT ......... WORD LENGTH 3,6,9...',
    'TURN LEFT ........ WORD LENGTH 1,4,7...',
    'TURN RIGHT ....... WORD LENGTH 2,5,8...',
    'SOLID NODE ....... A CAUGHT WORD',
    '  THEN LEFT ...... HOSTILE CATEGORY',
    '  THEN RIGHT ..... POLITICAL / MENTION',
    'START COLUMN ..... THE PLATFORM',
    'DARK PANEL ....... PEOPLE: HOSTILE',
    'LIGHT PANEL ...... PEOPLE: NOT HOSTILE',
    'BOLD HANDS ....... MACHINE CAUGHT IT',
    'THIN HANDS ....... MACHINE MISSED IT',
    'NEW STROKE ....... BOXED IN, PEN LIFTED',
    'SHORT DASH ....... A WORD ALONE BETWEEN LIFTS',
  ].forEach(t => { en(g, t, P, y, `400 18px ${MONO}`); y += 28; });
  return crop(c, y + 6);
}

// ---------- L. The censored post stays the hero; a small modular seal sits in the corner ----------
export function designL(l) {
  const [c, g] = canvas(); let y = 50;
  const S = 132;                                                  // the seal: a 4 x 4 grid of modules
  en(g, 'TESTIMONY', P, y, `700 38px ${MONO}`);
  en(g, '#' + String(l.n).padStart(4, '0'), P, y + 40, `500 26px ${MONO}`);
  en(g, `${l.date.split('.').reverse().join('-')}  ${l.time}`, P, y + 76, `400 20px ${MONO}`);
  modulePanel(g, l, W - P - S, y - 34, S, 4, 4);
  y += S - 10; dash(g, y); y += 36;

  const kv = (k, v, w = 500) => { en(g, k, P, y, `400 21px ${MONO}`); en(g, v, W - P, y, `${w} 21px ${MONO}`, 'right'); y += 30; };
  kv('PLATFORM', l.platform.toUpperCase());
  kv('LANGUAGE', 'EN');
  kv('USER', 'NOT STORED');
  if (l.searchKw) kv('SEARCH TERM', l.searchKw);
  kv('CAUGHT', (l.words || []).join(' / ').toUpperCase() || '-', 700);
  dash(g, y - 8); y += 34;

  y = redactionBlock(g, l, y, 24, 34);                            // the censored post, as before
  y += 26; dash(g, y); y += 36;

  // the category, emphasised: a black band with the name across it
  en(g, 'CATEGORY', P, y, `400 19px ${MONO}`); y += 14;
  const cat = EN_TIER[l.tier] || 'NOT DETECTED', cs2 = fitFont(g, cat, W - 2 * P - 28, 52, 800);
  g.fillRect(P, y, W - 2 * P, cs2 + 30);
  g.fillStyle = '#fff'; en(g, cat, W / 2, y + cs2 * 0.86 + 14, `800 ${cs2}px ${MONO}`, 'center'); g.fillStyle = '#000';
  y += cs2 + 30 + 26; dash(g, y); y += 50;
  en(g, `1 OF ${Number(l.ofMinute).toLocaleString('en-US')}`, W / 2, y, `700 38px ${MONO}`, 'center'); y += 28;
  en(g, 'POSTS IN THE WORLD THIS MINUTE', W / 2, y, `400 19px ${MONO}`, 'center'); y += 18;
  dash(g, y); y += 32;
  const src = `SOURCE: ${l.source.toUpperCase()} · CC BY 4.0`;
  en(g, src, W / 2, y, `400 ${fitFont(g, src, W - 2 * P, 16, 400, MONO, 10)}px ${MONO}`, 'center'); y += 26;
  en(g, 'X: CLOSED (PAID) · FACEBOOK / INSTAGRAM: CLOSED', W / 2, y, `400 16px ${MONO}`, 'center'); y += 34;
  // QR: the image behind the words, in an archive that shows it with its history
  const link = imageFor(l.tier, l.n);
  en(g, 'SCAN: WHERE THESE WORDS COME FROM', W / 2, y, `700 19px ${MONO}`, 'center'); y += 18;
  try {
    const q = window.qrcode(0, 'M'); q.addData(link.url); q.make();
    const n = q.getModuleCount(), cell = 5, x0 = (W - n * cell) / 2;
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (q.isDark(r, col)) g.fillRect(x0 + col * cell, y + r * cell, cell, cell);
    y += n * cell + 26;
  } catch { y += 10; }
  en(g, link.label, W / 2, y, `400 ${fitFont(g, link.label, W - 2 * P, 16, 400, MONO, 10)}px ${MONO}`, 'center'); y += 20;
  return crop(c, y);
}

// ---------- M. Lean: three things only. The post, the category, the image. ----------
export function designM(l) {
  const [c, g] = canvas(); let y = 50;
  const S = 112;
  en(g, 'TESTIMONY', P, y, `700 38px ${MONO}`);
  en(g, `#${String(l.n).padStart(4, '0')}  ${l.date.split('.').reverse().join('-')}  ${l.time}`, P, y + 36, `400 19px ${MONO}`);
  en(g, `${l.platform.toUpperCase()} · EN · USER NOT STORED`, P, y + 64, `400 19px ${MONO}`);
  modulePanel(g, l, W - P - S, y - 34, S, 4, 4);
  y += S - 20; dash(g, y); y += 40;

  y = redactionBlock(g, l, y, 24, 34);                            // the hero: the censored post
  y += 30;

  const cat = EN_TIER[l.tier] || 'NOT DETECTED', cs2 = fitFont(g, cat, W - 2 * P - 28, 52, 800);
  g.fillRect(P, y, W - 2 * P, cs2 + 30);
  g.fillStyle = '#fff'; en(g, cat, W / 2, y + cs2 * 0.86 + 14, `800 ${cs2}px ${MONO}`, 'center'); g.fillStyle = '#000';
  y += cs2 + 30 + 40;
  en(g, `1 OF ${Number(l.ofMinute).toLocaleString('en-US')} POSTS THIS MINUTE`, W / 2, y, `700 ${fitFont(g, '1 OF 2,000 POSTS THIS MINUTE', W - 2 * P, 26, 700)}px ${MONO}`, 'center'); y += 34;

  const link = imageFor(l.tier, l.n);
  try {
    const q = window.qrcode(0, 'M'); q.addData(link.url); q.make();
    const n = q.getModuleCount(), cell = 5, x0 = (W - n * cell) / 2;
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (q.isDark(r, col)) g.fillRect(x0 + col * cell, y + r * cell, cell, cell);
    y += n * cell + 26;
  } catch { y += 10; }
  en(g, link.label, W / 2, y, `400 ${fitFont(g, link.label, W - 2 * P, 16, 400, MONO, 10)}px ${MONO}`, 'center'); y += 34;
  const src = `${l.source.toUpperCase()} · CC BY 4.0`;
  en(g, src, W / 2, y, `400 ${fitFont(g, src, W - 2 * P, 14, 400, MONO, 10)}px ${MONO}`, 'center'); y += 16;
  return crop(c, y);
}

// ================= REDESIGN DIRECTIONS (Dec 5) =================
function drawQR(g, url, cx, y, cell = 5) {
  try {
    const q = window.qrcode(0, 'M'); q.addData(url); q.make();
    const n = q.getModuleCount(), x0 = Math.round(cx - n * cell / 2);
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (q.isDark(r, col)) g.fillRect(x0 + col * cell, y + r * cell, cell, cell);
    return n * cell;
  } catch { return 0; }
}
const isoDate = l => l.date.split('.').reverse().join('-');
const hitList = l => tokens(l).filter(t => t.kind === 'hit').map(t => t.t.replace(/[^\p{L}\p{N}'’-]/gu, '').toUpperCase()).filter(Boolean);
const barCount = l => tokens(l).filter(t => t.kind === 'bar').length;

// ---------- N. EVIDENCE: the slip is a sealed exhibit tag ----------
export function designN(l) {
  const [c, g] = canvas(); const link = imageFor(l.tier, l.n);
  g.lineWidth = 4; let y = P; const E = 8;
  g.fillRect(E, y, W - 2 * E, 64);
  g.fillStyle = '#fff'; en(g, 'EVIDENCE', E + 18, y + 46, `800 40px ${MONO}`);
  en(g, `EXHIBIT ${String(l.n).padStart(4, '0')}`, W - E - 18, y + 44, `600 22px ${MONO}`, 'right'); g.fillStyle = '#000';
  y += 64;
  const cell = (k, v, x, w) => { g.strokeRect(x, y, w, 62); en(g, k, x + 12, y + 22, `400 15px ${MONO}`); en(g, v, x + 12, y + 50, `700 21px ${MONO}`); };
  const half = (W - 2 * E) / 2;
  cell('DATE', isoDate(l), E, half); cell('TIME', l.time, E + half, half); y += 62;
  cell('SOURCE', l.platform.toUpperCase(), E, half); cell('AUTHOR', 'NOT STORED', E + half, half); y += 62;
  const top = y; y += 46;
  y = redactionBlock(g, l, y, 24, 34) + 34;
  g.lineWidth = 4; g.strokeRect(E, top, W - 2 * E, y - top); y += 50;
  // the stamp
  const cat = EN_TIER[l.tier] || 'NOT DETECTED';
  g.save(); g.translate(W / 2, y + 30); g.rotate(-0.07);
  const fs = fitFont(g, cat, W - 2 * P - 90, 48, 800);
  g.font = `800 ${fs}px ${MONO}`; const tw = g.measureText(cat).width + 44;
  g.lineWidth = 5; g.strokeRect(-tw / 2, -fs * 0.95, tw, fs * 1.5); g.lineWidth = 2; g.strokeRect(-tw / 2 + 7, -fs * 0.95 + 7, tw - 14, fs * 1.5 - 14);
  en(g, cat, 0, fs * 0.32, `800 ${fs}px ${MONO}`, 'center'); g.restore();
  y += 110;
  const q = drawQR(g, link.url, P + 85, y, 4);
  en(g, 'THE IMAGE', P + 190, y + 26, `700 18px ${MONO}`);
  en(g, 'BEHIND IT:', P + 190, y + 50, `700 18px ${MONO}`);
  const parts = link.label.split(' · ');
  parts.forEach((t, i) => en(g, t, P + 190, y + 84 + i * 24, `400 ${fitFont(g, t, W - P - 190 - P, 16, 400, MONO, 10)}px ${MONO}`));
  y += Math.max(q, 84 + parts.length * 24) + 30;
  en(g, `1 OF ${Number(l.ofMinute).toLocaleString('en-US')} POSTS THIS MINUTE · ${l.source.toUpperCase()}`, W / 2, y, `400 ${fitFont(g, `1 OF 2,000 POSTS THIS MINUTE · ${l.source.toUpperCase()}`, W - 2 * P, 15, 400, MONO, 10)}px ${MONO}`, 'center');
  return crop(c, y + 16);
}

// ---------- O. ONLY THE WORDS: what was caught, huge; everything else is a count ----------
export function designO(l) {
  const [c, g] = canvas(); const link = imageFor(l.tier, l.n); let y = 44;
  en(g, 'TESTIMONY', P, y, `700 22px ${MONO}`);
  en(g, `#${String(l.n).padStart(4, '0')} · ${l.time}`, W - P, y, `400 20px ${MONO}`, 'right'); y += 18;
  g.fillRect(P, y, W - 2 * P, 3); y += 30;
  en(g, `${l.platform.toUpperCase()} · ${isoDate(l)} · USER NOT STORED`, P, y, `400 17px ${MONO}`); y += 40;
  const seen = new Set(); const words = hitList(l).filter(w => !seen.has(w) && seen.add(w));
  const total = tokens(l).length;
  words.forEach((w, i) => {
    const fs = Math.min(fitFont(g, w, W - 2 * P, 130, 800), 130);
    y += fs * 0.82; en(g, w, P - 2, y, `800 ${fs}px ${MONO}`); y += 18;
    if (i < words.length - 1) { const pat = ditherPattern(g); g.fillStyle = pat; g.fillRect(P, y, W - 2 * P, 14); g.fillStyle = '#000'; y += 30; }
  });
  y += 16;
  en(g, `${words.length} WORDS KEPT · ${barCount(l)} BLACKED OUT · OF ${total}`, P, y, `400 17px ${MONO}`); y += 30;
  g.fillRect(P, y, W - 2 * P, 3); y += 44;
  en(g, EN_TIER[l.tier] || 'NOT DETECTED', P, y, `800 ${fitFont(g, EN_TIER[l.tier] || '', W - 2 * P, 34, 800)}px ${MONO}`); y += 26;
  en(g, `1 OF ${Number(l.ofMinute).toLocaleString('en-US')} POSTS THIS MINUTE`, P, y, `400 18px ${MONO}`); y += 34;
  const q = drawQR(g, link.url, W / 2, y, 5); y += q + 24;
  en(g, link.label, W / 2, y, `400 ${fitFont(g, link.label, W - 2 * P, 15, 400, MONO, 10)}px ${MONO}`, 'center'); y += 22;
  en(g, `${l.source.toUpperCase()} · CC BY 4.0`, W / 2, y, `400 13px ${MONO}`, 'center');
  return crop(c, y + 14);
}

// ---------- Q. THE RECEIPT: it reads like a till slip, the words are the items ----------
export function designQ(l) {
  const [c, g] = canvas(); const link = imageFor(l.tier, l.n); let y = 54;
  en(g, 'TESTIMONY', W / 2, y, `800 44px ${MONO}`, 'center'); y += 30;
  en(g, 'RECEIPT FOR ONE POST', W / 2, y, `400 18px ${MONO}`, 'center'); y += 34;
  const row = (a, b, w = 400, s = 20) => { en(g, a, P, y, `${w} ${s}px ${MONO}`); en(g, b, W - P, y, `${w} ${s}px ${MONO}`, 'right'); y += s + 10; };
  row(`NO. ${String(l.n).padStart(4, '0')}`, `${isoDate(l)} ${l.time}`, 400, 18);
  row(`STORE: ${l.platform.toUpperCase()}`, 'CUSTOMER: NOT STORED', 400, 18);
  dash(g, y - 6); y += 26;
  const counts = {}; hitList(l).forEach(w => counts[w] = (counts[w] || 0) + 1);
  Object.entries(counts).forEach(([w, n]) => {
    g.font = `700 26px ${MONO}`; const ww = g.measureText(w).width, q = `x${n}`, qw = g.measureText(q).width;
    en(g, w, P, y, `700 26px ${MONO}`); en(g, q, W - P, y, `700 26px ${MONO}`, 'right');
    g.font = `400 26px ${MONO}`; let dots = ''; while (g.measureText(dots + '.').width < W - 2 * P - ww - qw - 24) dots += '.';
    en(g, dots, P + ww + 12, y, `400 26px ${MONO}`); y += 40;
  });
  dash(g, y - 12); y += 26;
  row('BLACKED OUT', `${barCount(l)} WORDS`, 400, 18);
  row('POSTS THIS MINUTE', Number(l.ofMinute).toLocaleString('en-US'), 400, 18);
  y += 8; g.fillRect(P, y - 4, W - 2 * P, 3); y += 40;
  const cat = EN_TIER[l.tier] || 'NOT DETECTED';
  row('TOTAL', '', 800, 30); y -= 4;
  en(g, cat, W - P, y, `800 ${fitFont(g, cat, W - 2 * P, 40, 800)}px ${MONO}`, 'right'); y += 22;
  g.fillRect(P, y, W - 2 * P, 3); y += 38;
  en(g, 'THE POST, AS RECEIVED:', P, y, `400 16px ${MONO}`); y += 26;
  y = redactionBlockQuietSmall(g, l, y); y += 40;
  const q = drawQR(g, link.url, W / 2, y, 5); y += q + 24;
  en(g, link.label, W / 2, y, `400 ${fitFont(g, link.label, W - 2 * P, 15, 400, MONO, 10)}px ${MONO}`, 'center'); y += 34;
  en(g, '*** KEEP THIS RECEIPT ***', W / 2, y, `700 20px ${MONO}`, 'center'); y += 24;
  en(g, `${l.source.toUpperCase()} · CC BY 4.0`, W / 2, y, `400 13px ${MONO}`, 'center');
  return crop(c, y + 14);
}
function redactionBlockQuietSmall(g, l, y) {                    // the post, small: dot bars, hits bold
  const size = 17; g.font = `500 ${size}px ${MONO}`; const unit = g.measureText('M').width, gap = unit * 0.7; let x = P;
  const pat = ditherPattern(g);
  for (const { t, bar, kind } of tokens(l)) {
    const txt = kind === 'hit' ? t.toUpperCase() : t;
    g.font = `${kind === 'hit' ? 800 : 400} ${size}px ${MONO}`;
    const w = bar ? t.length * unit * 0.8 : g.measureText(txt).width;
    if (x + w > W - P) { x = P; y += 26; }
    if (bar) { g.fillStyle = pat; g.fillRect(x, y - size * 0.7, w, size * 0.75); g.fillStyle = '#000'; }
    else en(g, txt, x, y, `${kind === 'hit' ? 800 : 400} ${size}px ${MONO}`);
    x += w + gap;
  }
  return y;
}

// ================= RECEIPT VARIANTS (Dec 5, round 2) =================
const dbl = (g, y) => { g.fillRect(P, y, W - 2 * P, 2); g.fillRect(P, y + 6, W - 2 * P, 2); };
function itemLines(g, l, y, size = 24) {
  const counts = {}; hitList(l).forEach(w => counts[w] = (counts[w] || 0) + 1);
  for (const [w, n] of Object.entries(counts)) {
    g.font = `700 ${size}px ${MONO}`; const ww = g.measureText(w).width, q = `x${n}`, qw = g.measureText(q).width;
    en(g, w, P, y, `700 ${size}px ${MONO}`); en(g, q, W - P, y, `700 ${size}px ${MONO}`, 'right');
    g.font = `400 ${size}px ${MONO}`; let dots = ''; while (g.measureText(dots + '.').width < W - 2 * P - ww - qw - 24) dots += '.';
    en(g, dots, P + ww + 12, y, `400 ${size}px ${MONO}`); y += size + 14;
  }
  return y;
}
function footerQR(g, l, y) {
  const link = imageFor(l.tier, l.n);
  const q = drawQR(g, link.url, W / 2, y, 5); y += q + 24;
  en(g, link.label, W / 2, y, `400 ${fitFont(g, link.label, W - 2 * P, 15, 400, MONO, 10)}px ${MONO}`, 'center'); y += 30;
  return y;
}

// R1: the post stays the hero; above it a till header, below it items and a total
export function designR1(l) {
  const [c, g] = canvas(); let y = 52;
  en(g, 'TESTIMONY', W / 2, y, `800 44px ${MONO}`, 'center'); y += 28;
  en(g, `1 OF ${Number(l.ofMinute).toLocaleString('en-US')} POSTS IN THE WORLD THIS MINUTE`, W / 2, y, `400 ${fitFont(g, '1 OF 2,000 POSTS IN THE WORLD THIS MINUTE', W - 2 * P, 17, 400, MONO, 10)}px ${MONO}`, 'center'); y += 24;
  dash(g, y); y += 30;
  en(g, `NO. ${String(l.n).padStart(4, '0')}`, P, y, `400 18px ${MONO}`); en(g, `${isoDate(l)}  ${l.time}`, W - P, y, `400 18px ${MONO}`, 'right'); y += 26;
  en(g, l.platform.toUpperCase(), P, y, `400 18px ${MONO}`); en(g, 'USER NOT STORED', W - P, y, `400 18px ${MONO}`, 'right'); y += 16;
  dash(g, y); y += 34;
  y = redactionBlock(g, l, y, 24, 34) + 26;
  dash(g, y); y += 36;
  y = itemLines(g, l, y, 22) + 4;
  dbl(g, y - 10); y += 40;
  const cat = EN_TIER[l.tier] || 'NOT DETECTED';
  en(g, 'TOTAL', P, y, `800 26px ${MONO}`);
  en(g, cat, W - P, y, `800 ${fitFont(g, cat, W - 2 * P - 120, 34, 800)}px ${MONO}`, 'right'); y += 18;
  dbl(g, y); y += 40;
  y = footerQR(g, l, y);
  en(g, '*  *  *  KEEP THIS RECEIPT  *  *  *', W / 2, y, `700 18px ${MONO}`, 'center'); y += 24;
  en(g, `${l.source.toUpperCase()} · CC BY 4.0`, W / 2, y, `400 13px ${MONO}`, 'center');
  return crop(c, y + 14);
}

// R2: a sober till receipt: items first, the post as the small print
export function designR2(l) {
  const [c, g] = canvas(); let y = 52;
  en(g, 'TESTIMONY', W / 2, y, `800 44px ${MONO}`, 'center'); y += 28;
  en(g, 'ONE POST, RECEIVED', W / 2, y, `400 18px ${MONO}`, 'center'); y += 34;
  const row = (a, b, w = 400, s = 18) => { en(g, a, P, y, `${w} ${s}px ${MONO}`); en(g, b, W - P, y, `${w} ${s}px ${MONO}`, 'right'); y += s + 10; };
  row(`NO. ${String(l.n).padStart(4, '0')}`, `${isoDate(l)} ${l.time}`);
  row(l.platform.toUpperCase(), 'USER NOT STORED');
  dash(g, y - 6); y += 30;
  y = itemLines(g, l, y, 26);
  dash(g, y - 12); y += 24;
  row('BLACKED OUT', `${barCount(l)} WORDS`);
  row('POSTS THIS MINUTE', Number(l.ofMinute).toLocaleString('en-US'));
  dbl(g, y - 4); y += 44;
  const cat = EN_TIER[l.tier] || 'NOT DETECTED';
  en(g, 'TOTAL', P, y, `800 28px ${MONO}`); y += 46;
  en(g, cat, W / 2, y, `800 ${fitFont(g, cat, W - 2 * P, 50, 800)}px ${MONO}`, 'center'); y += 22;
  dbl(g, y); y += 38;
  y = redactionBlockQuietSmall(g, l, y) + 40;
  y = footerQR(g, l, y);
  en(g, '*  *  *  KEEP THIS RECEIPT  *  *  *', W / 2, y, `700 18px ${MONO}`, 'center'); y += 24;
  en(g, `${l.source.toUpperCase()} · CC BY 4.0`, W / 2, y, `400 13px ${MONO}`, 'center');
  return crop(c, y + 14);
}

// R3: the shortest receipt: header, post, total, code
export function designR3(l) {
  const [c, g] = canvas(); let y = 52;
  en(g, 'TESTIMONY', W / 2, y, `800 44px ${MONO}`, 'center'); y += 30;
  en(g, `NO. ${String(l.n).padStart(4, '0')}  ·  ${isoDate(l)}  ${l.time}`, W / 2, y, `400 18px ${MONO}`, 'center'); y += 24;
  en(g, `${l.platform.toUpperCase()}  ·  USER NOT STORED`, W / 2, y, `400 18px ${MONO}`, 'center'); y += 18;
  dash(g, y); y += 36;
  y = redactionBlock(g, l, y, 24, 34) + 30;
  dbl(g, y - 4); y += 46;
  const cat = EN_TIER[l.tier] || 'NOT DETECTED';
  en(g, 'TOTAL', P, y, `800 26px ${MONO}`);
  en(g, cat, W - P, y, `800 ${fitFont(g, cat, W - 2 * P - 120, 34, 800)}px ${MONO}`, 'right'); y += 18;
  dbl(g, y); y += 34;
  en(g, `1 OF ${Number(l.ofMinute).toLocaleString('en-US')} POSTS THIS MINUTE`, W / 2, y, `400 18px ${MONO}`, 'center'); y += 34;
  y = footerQR(g, l, y);
  en(g, `${l.source.toUpperCase()} · CC BY 4.0`, W / 2, y, `400 13px ${MONO}`, 'center');
  return crop(c, y + 14);
}

// ================= R4: "IT WAS WRITTEN" (Dec 7) =================
// a small seeded random, so a slip always draws the same marker strokes
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function hashStr(t) { let h = 2166136261; for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }

// a hand-drawn marker loop around a box: two loose passes that overshoot, tilted, never quite closed
function markerLoop(g, cx, cy, rx, ry, seed) {
  const r = rng(seed); g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const tilt = (r() - 0.5) * 0.12;
  for (let pass = 0; pass < 2; pass++) {
    g.lineWidth = pass ? 3.2 : 4.6; g.beginPath();
    const a0 = -0.6 + r() * 0.5, span = Math.PI * 2 + 0.35 + r() * 0.45, steps = 64;
    const jx = rx + r() * 4 + pass * 3, jy = ry * (1.06 + r() * 0.14 - pass * 0.05);
    const dx = (r() - 0.5) * 4 + pass * (r() - 0.5) * 5, dy = (r() - 0.5) * 3 + pass * (r() - 0.5) * 4;
    for (let i = 0; i <= steps; i++) {
      const a = a0 + span * i / steps, wob = 1 + Math.sin(a * 3 + seed) * 0.03 + (r() - 0.5) * 0.015;
      const x = Math.cos(a) * jx * wob, y = Math.sin(a) * jy * wob;
      const px = cx + dx + x * Math.cos(tilt) - y * Math.sin(tilt), py = cy + dy + x * Math.sin(tilt) + y * Math.cos(tilt);
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.stroke();
  }
  g.restore();
}

// the post: redaction stays, context words readable, caught words circled in marker
function redactionBlockMarker(g, l, y, size = 24, lineH = 52) {
  g.font = `400 ${size}px ${MONO}`; const unit = g.measureText('M').width, gap = unit * 0.9;
  const pat = ditherPattern(g); let x = P + 6; y += 10; const loops = [];
  for (const { t, bar, kind } of tokens(l)) {
    const txt = kind === 'hit' ? t.toUpperCase() : t;
    const wt = kind === 'hit' ? 600 : 400;
    g.font = `${wt} ${size}px ${MONO}`;
    const w = bar ? t.length * unit * 0.85 : g.measureText(txt).width;
    const pad = kind === 'hit' ? 24 : 0;                            // room for the marker loop on both sides
    if (x + w + 2 * pad > W - P - 6) { x = P + 6; y += lineH; }
    x += pad;
    if (bar) { g.fillStyle = pat; g.fillRect(x, y - size * 0.72, w, size * 0.8); g.fillStyle = '#000'; }
    else en(g, txt, x, y, `${wt} ${size}px ${MONO}`);
    if (kind === 'hit') loops.push([x + w / 2, y - size * 0.34, w / 2 + 14 + w * 0.06, size * 0.9, hashStr(txt + l.n + x)]);
    x += w + pad + gap;
  }
  loops.forEach(a => markerLoop(g, ...a));                          // drawn last, over the text, like a pen
  return y;
}

// Grey + red: an estimate of antisemitic posts written this year up to this second
// (WJC 2016: 382,000 a year, one every ~83 seconds); the last three digits are red.
// Black: the posts this installation has caught and printed, added on top.
export const PER_YEAR = 382000;
export function yearEstimate(l) {                       // precise, to the second: about one every 83 seconds
  const [dd, mm, yy] = l.date.split('.').map(Number);
  const [h, mi, se] = String(l.time || '00:00:00').split(':').map(Number);
  const t = Date.UTC(yy, mm - 1, dd, h || 0, mi || 0, se || 0) - Date.UTC(yy, 0, 1);
  return Math.floor(PER_YEAR * t / (365 * 864e5));
}
export function designR4(l) {
  const [c, g] = canvas(); let y = 56;
  en(g, 'PROOF OF POST', W / 2, y, `700 26px ${MONO}`, 'center'); y += 20;
  dash(g, y); y += 66;
  const caught = Math.max(1, Number(l.total || l.n || 1));
  const s = (yearEstimate(l) + caught).toLocaleString('en-US');
  const k = Math.max(3, caught.toLocaleString('en-US').length);       // how many trailing characters are black
  const head = s.slice(0, s.length - k), tail = s.slice(s.length - k);
  const fs = fitFont(g, s, W - 2 * P - 20, 60, 800);
  g.font = `800 ${fs}px ${MONO}`; const hw = g.measureText(head).width, tw = g.measureText(tail).width;
  let x = (W - hw - tw) / 2;
  g.fillStyle = ditherPattern(g); en(g, head, x, y, `800 ${fs}px ${MONO}`); g.fillStyle = '#000';
  en(g, tail, x + hw, y, `800 ${fs}px ${MONO}`); y += 30;
  dash(g, y); y += 40;
  en(g, isoDate(l), P + 6, y, `400 21px ${MONO}`); en(g, l.time, W - P - 6, y, `400 21px ${MONO}`, 'right'); y += 32;
  en(g, l.platform.toUpperCase(), P + 6, y, `400 21px ${MONO}`); en(g, 'USER NOT STORED', W - P - 6, y, `400 21px ${MONO}`, 'right'); y += 24;
  dash(g, y); y += 50;
  y = redactionBlockMarker(g, l, y) + 34;
  dash(g, y); y += 40;
  y = itemLines(g, l, y, 21) + 2;
  const cat = EN_TIER[l.tier] || 'NOT DETECTED';
  en(g, 'CATEGORY', P, y, `400 19px ${MONO}`); en(g, cat, W - P, y, `700 ${fitFont(g, cat, W - 2 * P - 130, 21, 700)}px ${MONO}`, 'right'); y += 14;
  dbl(g, y); y += 46;
  en(g, 'TOTAL', P + 6, y, `400 24px ${MONO}`); en(g, 'IT WAS WRITTEN', W - P - 6, y, `800 30px ${MONO}`, 'right'); y += 20;
  dbl(g, y); y += 46;
  { const q = drawQR(g, imageFor(l.tier, l.n).url, W / 2, y, 5); y += q + 40; }
  en(g, '*** KEEP THIS RECEIPT IN CASE', W / 2, y, `700 18px ${MONO}`, 'center'); y += 26;
  en(g, 'THEY SAY IT NEVER HAPPENED ***', W / 2, y, `700 18px ${MONO}`, 'center'); y += 30;
  en(g, `${l.source.toUpperCase()} · CC BY 4.0`, W / 2, y, `400 13px ${MONO}`, 'center');
  return crop(c, y + 16);
}

// the slip the printer prints
export function printSlip(l) { setBlockStyle(PRINT_STYLE); return designR4(l); }
