// printer.js - draws a receipt on a canvas (Hebrew and fonts exactly as designed),
// converts it to ESC/POS raster bytes and sends it to the printer.
// Two ways to reach the printer:
//   'network' : through bridge.py on this computer (printer on an Ethernet cable)
//   'usb'     : directly with WebUSB (Chrome / Edge only, printer on a USB cable)
import { TIERS } from './keywords.js';
import { HIDDEN_SIDE_URL } from './receipt.js';
import { printSlip } from './designs.js';

const DOTS = 576;              // 80mm paper at 203 dpi = 576 dots per line
const PAD = 18;
const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const SANS = 'Heebo, Arial, sans-serif';

let transport = null;          // { kind, send(bytes) }
const queue = [];
let busy = false;
export const printerState = { connected: false, kind: null, printed: 0, error: null };

// ---------- connect ----------
export async function connectNetwork(bridge = 'http://localhost:9101') {
  const r = await fetch(`${bridge}/status`);
  const text = await r.text();
  if (!r.ok) throw new Error(text);
  transport = {
    kind: 'network',
    async send(bytes) {
      const res = await fetch(`${bridge}/print`, { method: 'POST', body: bytes });
      if (!res.ok) throw new Error(await res.text());
    },
  };
  Object.assign(printerState, { connected: true, kind: 'network', error: null });
  return text;
}

export async function connectUSB() {
  if (!navigator.usb) throw new Error('WebUSB לא זמין. צריך Chrome או Edge.');
  const device = await navigator.usb.requestDevice({ filters: [] });
  await device.open();
  if (device.configuration === null) await device.selectConfiguration(1);
  let iface = null, endpoint = null;
  for (const i of device.configuration.interfaces) {
    for (const alt of i.alternates) {
      const ep = alt.endpoints.find(e => e.direction === 'out' && e.type === 'bulk');
      if (ep && (alt.interfaceClass === 7 || !iface)) { iface = i; endpoint = ep; }
    }
  }
  if (!iface) throw new Error('לא נמצא ערוץ הדפסה במכשיר');
  await device.claimInterface(iface.interfaceNumber);
  transport = {
    kind: 'usb',
    async send(bytes) {
      for (let i = 0; i < bytes.length; i += 4096) {
        await device.transferOut(endpoint.endpointNumber, bytes.slice(i, i + 4096));
      }
    },
  };
  Object.assign(printerState, { connected: true, kind: 'usb', error: null });
  return device.productName || 'USB printer';
}

// ---------- print queue (one receipt at a time) ----------
export function printReceipt(r) {
  if (!transport) return;
  queue.push(r);
  if (queue.length > 20) queue.shift();     // never fall hopelessly behind
  pump();
}
async function pump() {
  if (busy || !queue.length) return;
  busy = true;
  const r = queue.shift();
  try {
    await transport.send(toEscPos(printSlip(r)));
    printerState.printed++;
    printerState.error = null;
  } catch (e) {
    printerState.error = e.message;
  }
  busy = false;
  pump();
}
export async function printTest() {
  if (!transport) throw new Error('המדפסת לא מחוברת');
  await transport.send(toEscPos(printSlip(SAMPLE)));
}

// ---------- draw the receipt on a canvas ----------
export function drawReceipt(l) {
  const c = document.createElement('canvas');
  c.width = DOTS; c.height = 2400;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, DOTS, c.height);
  g.fillStyle = '#000'; g.strokeStyle = '#000';
  let y = PAD + 6;

  const center = (text, font, gap) => { g.font = font; g.direction = 'rtl'; g.textAlign = 'center'; g.fillText(text, DOTS / 2, y + gap); y += gap + 8; };
  const dash = () => { y += 10; g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(PAD, y); g.lineTo(DOTS - PAD, y); g.stroke(); g.setLineDash([]); y += 16; };
  const row = (label, value) => {
    y += 30;
    g.font = `400 23px ${SANS}`; g.direction = 'rtl'; g.textAlign = 'right';
    g.fillText(label, DOTS - PAD, y);
    g.font = `400 23px ${MONO}`; g.direction = /[֐-׿]/.test(value) ? 'rtl' : 'ltr';
    g.textAlign = 'left'; g.fillText(String(value), PAD, y);
  };

  center('ק ב ל ה', `500 40px ${SANS}`, 36);
  center('RECEIPT · LIVE DATA', `400 17px ${MONO}`, 14);
  dash();
  row('מס׳', '#' + String(l.n).padStart(4, '0'));
  row('תאריך', l.date);
  row('שעה', l.time);
  row('פלטפורמה', l.platform);
  row('שפה', l.langName);
  row('אזור משוער', l.region);
  if (l.type) row('סוג', l.type);
  row('משתמש', 'לא נשמר');
  dash();

  if (l.searchKw) row('מילת חיפוש', l.searchKw);
  if (l.words?.length) {
    y += 30; g.font = `400 23px ${SANS}`; g.direction = 'rtl'; g.textAlign = 'right'; g.fillText('מילים שזוהו', DOTS - PAD, y);
    g.font = `500 23px ${MONO}`; g.direction = 'ltr'; g.textAlign = 'left';
    let wx = PAD; y += 32;
    for (const w of l.words) {                     // wrap the list of caught words
      const ww = g.measureText(w + ',  ').width;
      if (wx + ww > DOTS - PAD) { wx = PAD; y += 30; }
      g.fillText(w, wx, y); wx += ww;
    }
  }
  // content: redaction bars with the caught words left readable
  y += 22;
  g.font = `400 18px ${SANS}`; g.direction = 'rtl'; g.textAlign = 'right'; g.fillText('תוכן:', DOTS - PAD, y);
  y += 12;
  g.font = `500 24px ${MONO}`; g.direction = 'ltr'; g.textAlign = 'left';
  const unit = g.measureText('M').width, space = unit * 0.9, lineH = 34;
  let x = PAD; y += lineH - 8;
  for (const tok of l.redacted.replace(/[⟦⟧]/g, '').split(' ')) {
    const isBar = /^[█]+$/.test(tok);
    const w = isBar ? tok.length * unit : g.measureText(tok).width;
    if (x + w > DOTS - PAD) { x = PAD; y += lineH; }
    if (isBar) g.fillRect(x, y - 19, w, 22); else g.fillText(tok, x, y);
    x += w + space;
  }
  if (l.media) { y += 30; g.font = `400 18px ${SANS}`; g.direction = 'rtl'; g.textAlign = 'right'; g.fillText(`${l.media}: לא נבדקה`, DOTS - PAD, y); }
  dash();

  row('קטגוריה', TIERS[l.tier]?.label || 'לא זוהתה');
  if (l.archive) { row('מסווגים אנושיים', l.human); row('המכונה', l.machine); }
  else row('ניקוד / סף', `${l.score} / ${l.threshold}`);
  row('נבדק על ידי', l.checkedBy.split(' · ')[0]);
  dash();

  y += 14;
  center(`1 מתוך ${Number(l.ofMinute).toLocaleString('en-US')}`, `500 44px ${MONO}`, 40);
  center('פוסטים בעולם בדקה האחרונה', `400 19px ${SANS}`, 18);
  dash();
  row('זמן מאז הקודם', l.since || '--:--:--');
  row('הודפסו עד כה', l.total);
  dash();

  if (l.archive) { center(`מקור: ${l.source}`, `400 17px ${SANS}`, 20); center('CC BY 4.0', `400 15px ${MONO}`, 18); dash(); }
  center('X: לא נגיש (בתשלום)', `400 19px ${SANS}`, 22);
  center('Facebook / Instagram: סגור לציבור', `400 19px ${SANS}`, 22);
  y += 10;
  try {                                         // QR to the hidden-side page, never to the post
    const q = window.qrcode(0, 'M'); q.addData(HIDDEN_SIDE_URL); q.make();
    const n = q.getModuleCount(), cell = 5, x0 = (DOTS - n * cell) / 2;
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (q.isDark(r, col)) g.fillRect(x0 + col * cell, y + r * cell, cell, cell);
    y += n * cell + 10;
  } catch { /* QR library not loaded */ }
  center('מה המערכת לא רואה?', `400 20px ${SANS}`, 22);
  y += 20;

  const out = document.createElement('canvas');
  out.width = DOTS; out.height = Math.ceil(y);
  out.getContext('2d').drawImage(c, 0, 0);
  return out;
}

// ---------- canvas -> ESC/POS raster ----------
// One continuous roll by default. Add ?cut=1 to the address to cut after every slip.
const CUT = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cut') === '1';
export function toEscPos(canvas) {
  const w = canvas.width, h = canvas.height, bw = w / 8;
  const px = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const parts = [[0x1b, 0x40]];                                    // ESC @  init
  const BAND = 128;
  for (let y0 = 0; y0 < h; y0 += BAND) {
    const bh = Math.min(BAND, h - y0);
    const band = new Uint8Array(8 + bw * bh);
    band.set([0x1d, 0x76, 0x30, 0x00, bw & 255, bw >> 8, bh & 255, bh >> 8]); // GS v 0
    for (let y = 0; y < bh; y++) for (let x = 0; x < w; x++) {
      const i = ((y0 + y) * w + x) * 4;
      if (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11 < 150) band[8 + y * bw + (x >> 3)] |= 0x80 >> (x & 7);
    }
    parts.push(band);
  }
  if (CUT) {
    parts.push([0x1b, 0x64, 0x04]);                                // feed 4 lines
    parts.push([0x1d, 0x56, 0x42, 0x00]);                          // GS V B  feed and cut
  } else {
    parts.push([0x1b, 0x64, 0x02]);                                // no cut: a small gap, then the next slip, one long roll
  }
  const total = parts.reduce((s, p) => s + p.length, 0);
  const bytes = new Uint8Array(total);
  let o = 0; for (const p of parts) { bytes.set(p, o); o += p.length; }
  return bytes;
}

const SAMPLE = {
  n: 1, date: '01.12.2026', time: '09:52:07', platform: 'Bluesky', langName: 'אנגלית', region: 'US / UK / CA / AU',
  type: 'תגובה לפוסט אחר', media: 'תמונה', redacted: '████ ██ ███████ a ⟦test⟧ ⟦print⟧ of the ██████ ███ █████',
  tier: 'trope', score: 3, threshold: 3, caught: true, human: 'TEST', words: ['test', 'print'], searchKw: 'TEST', source: 'TEST PRINT', checkedBy: 'מסנן מילים v1.1 · סף 3', ofMinute: 2431, since: '00:00:42', total: 1,
};
