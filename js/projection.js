// projection.js - TESTIMONY, the screen.
// Every post in the world falls as a thin rain of redaction bars. A scanner line keeps reading it.
// When a hostile post is found, time slows almost to a stop, brackets lock onto it, the post is
// decoded word by word, classified, and pulled down a red thread into the printer.
//
// The screen shows three things instead of plain counters:
//   CAUGHT       the words the system caught, newest on top, older ones fading
//   WHAT IT SAYS which categories of hatred came through, as a live tally
//   THE LEDGER   one tick per printed slip along the bottom: solid = caught, hollow = missed
import { createEngine } from './engine.js';
import { markDuplicate, RECEIPT_CSS } from './receipt.js';
import { connectNetwork, connectUSB, printTest, printReceipt as sendToPrinter, printerState } from './printer.js';
import { printSlip, moduleWalk, EN_TIER, yearEstimate } from './designs.js';

const q = new URLSearchParams(location.search);
const OPT = {
  blue: q.get('blue') !== '0',
  paper: q.get('paper') === '1' || q.get('demo') === '1' || !!window.FORCE_DEMO,
  demo: q.get('demo') === '1' || !!window.FORCE_DEMO,
};
const settings = () => ({
  threshold: +(q.get('threshold') || 3), contested: q.get('contested') === '1',
  useModel: false, modelThreshold: 0.7, minWords: 4,
});

// The real rate: one antisemitic post every 83 seconds across social media
// (World Jewish Congress with Vigo Social Intelligence, 382,000 posts in 2016).
// ?speed=1 shows it in real time; the default compresses time x8, and the screen says so.
const REAL_EVERY = 83;
const SPEED = Math.max(1, +(q.get('speed') || 8));
const EVERY = +(q.get('every') || REAL_EVERY / SPEED);

const RED = '255,59,48', REDX = '#ff3b30', ASH = '215,215,215', BLUE = '120,170,225';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';

document.head.insertAdjacentHTML('beforeend', `<style>${RECEIPT_CSS}</style>`);
if (OPT.paper) document.body.classList.add('paper');

// ---------- canvas, vignette and grain ----------
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let W = 0, H = 0, vignette = null;
const grain = document.createElement('canvas');
grain.width = grain.height = 256;
{
  const g = grain.getContext('2d'), d = g.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 14; }
  g.putImageData(d, 0, 0);
}
function resize() {
  const dpr = devicePixelRatio || 1;
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  vignette = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.25, W / 2, H * 0.45, Math.max(W, H) * 0.75);
  vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.85)');
}
addEventListener('resize', resize);
resize();
const slot = () => ({ x: W / 2, y: H - 54, w: Math.min(300, W * 0.26) });

// ---------- state ----------
const engine = createEngine(settings);
const rain = [];
const queue = [];
const actives = [];                  // up to MAX_PARALLEL posts are captured at the same time
const MAX_PARALLEL = Math.max(1, Math.min(2, +(q.get('parallel') || 2)));
let lastStart = 0, column = 0, nextGap = 1200;
// One random gate for every capture, live or archive: gaps are exponential around EVERY seconds,
// so sometimes two overlap and sometimes there is a long silence. Extra posts wait in a short queue.
const gap = () => -Math.log(1 - Math.random()) * EVERY * 1000;
let nextAt = performance.now() + 2500;
const caughtLog = [];                // { word, t }
let timeScale = 1, dim = 1, flash = 0, slotGlow = 0, scanY = 0;
const tally = {};                    // category -> count
let caughtCount = 0, countBump = 0;   // the counter: grey = estimate for the year so far, red = caught here
const ledger = [];                   // { caught }
let streamTotal = 0;

// ---------- the falling fragments ----------
function drawBars(shape, keyword, cx, y, size, barColor, keyColor) {
  const unit = size * 0.55, gap = unit * 0.9, barH = Math.max(1.2, size * 0.3);
  ctx.font = `500 ${size}px ${MONO}`; ctx.direction = 'ltr'; ctx.textAlign = 'left';
  const split = keyword ? Math.max(1, Math.floor(shape.length / 2)) : shape.length;
  const kw = keyword ? ctx.measureText(keyword).width + gap : 0;
  let x = cx - (shape.reduce((a, n) => a + n * unit + gap, 0) + kw) / 2;
  shape.forEach((n, i) => {
    if (i === split && keyword) { ctx.fillStyle = keyColor; ctx.fillText(keyword, x, y); x += kw; }
    ctx.fillStyle = barColor; ctx.fillRect(x, y - barH, n * unit, barH); x += n * unit + gap;
  });
}

engine.on('post', p => {
  streamTotal++;
  if (p.kind === 'red' && !p.duplicate) { queue.push(p); if (queue.length > 6) queue.shift(); return; }
  if (timeScale < 0.6 && Math.random() > timeScale) return;          // time is slowed: the stream thins instead of piling up
  const kind = p.kind === 'blue' && !OPT.blue ? 'gray' : p.kind;
  rain.push({
    x: 30 + Math.random() * (W - 60), y: -20 - Math.random() * 60, z: 0.2 + Math.random() ** 1.8 * 0.8,
    kind, shape: (p.shape || [3, 5, 2]).slice(0, 6), keyword: kind === 'blue' ? p.keyword : null,
  });
  if (rain.length > 900) rain.splice(0, rain.length - 900);
});

const paper = document.getElementById('paper');
engine.on('duplicate', d => markDuplicate(paper, d));
engine.on('status', t => (document.getElementById('status').textContent = t));

function printed(r) {
  sendToPrinter(r);
  caughtCount = Math.max(caughtCount + 1, Number(r.total) || 0); countBump = 1;
  ledger.push({ caught: r.caught !== false });
  for (const w of (r.words || []).slice(0, 3)) caughtLog.unshift({ word: w.toUpperCase(), t: performance.now() });
  caughtLog.splice(14);
  const cat = r.tier || 'none'; tally[cat] = (tally[cat] || 0) + 1;
  if (!OPT.paper) return;
  const el = printSlip(r);
  el.style.cssText = 'position:static;width:290px;height:auto;flex:none';
  paper.querySelector('.head').after(el);
  while (paper.children.length > 6) paper.lastChild.remove();
}

// ---------- the capture sequence ----------
// FALL -> LOCK -> DECODE -> CLASSIFY -> HOLD -> EXTRACT -> RELEASE
const T = { lock: 700, decode: 1800, classify: 1300, hold: 1700, extract: 1000, release: 600 };
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&@$/\\<>*+=';
const ease = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = t => 1 - (1 - t) ** 3;

function parseTokens(red) {
  return red.split(' ').map(t => {
    if (/^█+$/.test(t)) return { kind: 'bar', t };
    if (/^⟦.*⟧$/.test(t)) return { kind: 'hit', t: t.replace(/[⟦⟧]/g, '').toUpperCase() };
    return { kind: 'ctx', t };
  });
}

function startCapture(p) {
  window.__captures = (window.__captures || 0) + 1;            // for testing the pace
  const r = p.receipt;
  const toks = parseTokens(r.redacted).slice(0, 40);
  // with two channels, captures alternate between the left and the right half of the screen
  const colX = MAX_PARALLEL > 1 ? (column++ % 2 ? W * 0.73 : W * 0.27) : W / 2;
  lastStart = performance.now();
  return {
    p, r, toks, phase: 'fall', t: 0, colX,
    fx: colX + (Math.random() - 0.5) * W * 0.15, fy: -20,          // the falling red fragment
    seal: moduleWalk(r, 4, 4), layout: null,
  };
}

function layoutBlock(a) {                                          // wrap the decoded post into lines
  const two = MAX_PARALLEL > 1;
  const size = Math.round(two ? Math.min(16, Math.max(11, W / 106)) : Math.min(21, Math.max(13, W / 80)));
  const maxW = two ? W * 0.26 : Math.min(W * 0.44, 700), unit = size * 0.6, gap = size * 0.55, lineH = size * 1.65;
  const lines = [[]]; let lw = 0;
  ctx.font = `600 ${size}px ${MONO}`;
  for (const k of a.toks) {
    const w = k.kind === 'bar' ? k.t.length * unit : ctx.measureText(k.t).width + (k.kind === 'hit' ? size * 1.4 : 0);
    if (lw + w > maxW && lines[lines.length - 1].length) { lines.push([]); lw = 0; }
    lines[lines.length - 1].push({ ...k, w }); lw += w + gap;
  }
  const blockH = lines.length * lineH;
  return { size, unit, gap, lineH, lines, maxW, top: Math.max(210, H * 0.43 - blockH / 2), blockH };   // keep clear of the panels
}

function scramble(text, progress, seed) {                          // letters resolve from noise, left to right
  if (progress >= 1) return text;
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const at = (i / Math.max(1, text.length)) * 0.75;
    out += progress > at + 0.15 ? text[i] : progress > at - 0.25 ? GLYPHS[(seed * 31 + i * 7 + Math.floor(performance.now() / 50)) % GLYPHS.length] : ' ';
  }
  return out;
}

function drawCapture(a, dt) {                                       // returns false when the capture is over
  const s = slot();
  a.t += dt;
  const ph = a.phase, end = T[ph];

  if (ph === 'fall') {                                             // the red fragment falls with the rain
    a.fy += 300 * dt / 1000;
    drawBars(a.p.shape || [4, 3, 6], a.p.keyword, a.fx, a.fy, 15, `rgba(${RED},0.55)`, `rgba(${RED},1)`);
    if (a.fy > H * 0.3 || scanY > a.fy - 4 && scanY < a.fy + 4) { a.phase = 'lock'; a.t = 0; flash = 1; }
    return true;
  }

  if (!a.layout) a.layout = layoutBlock(a);
  const L = a.layout, u = Math.min(1, a.t / end);

  // block geometry: grows out of the fragment's position during LOCK
  const grow = ph === 'lock' ? ease(u) : 1;
  const cx = a.fx + (a.colX - a.fx) * grow, cy = a.fy + (L.top + L.blockH / 2 - a.fy) * grow;
  const bw = 60 + (L.maxW + 80 - 60) * grow, bh = 30 + (L.blockH + 60 - 30) * grow;

  // brackets: they start wide and snap tight around the post
  const pad = ph === 'lock' ? (1 - easeOut(u)) * Math.max(W, H) * 0.35 : 0;
  const bx = cx - bw / 2 - pad, by = cy - bh / 2 - pad, BW = bw + pad * 2, BH = bh + pad * 2, arm = 26;
  const collapse = ph === 'extract' ? ease(Math.min(1, u * 1.6)) : 0;
  const alpha = ph === 'release' ? 1 - u : 1;
  if (ph !== 'release') {
    ctx.strokeStyle = `rgba(${RED},${0.95 * (1 - collapse)})`; ctx.lineWidth = 2.5;
    for (const [x, y, dx, dy] of [[bx, by, 1, 1], [bx + BW, by, -1, 1], [bx, by + BH, 1, -1], [bx + BW, by + BH, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x + dx * arm, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * arm); ctx.stroke();
    }
    ctx.font = `500 12px ${MONO}`; ctx.fillStyle = `rgba(${RED},${0.8 * (1 - collapse)})`; ctx.textAlign = 'left'; ctx.direction = 'ltr';
    ctx.fillText(`PROOF OF POST #${String(a.r.n).padStart(4, '0')}  ·  ${a.r.platform.toUpperCase()}  ·  ${a.r.time}`, bx, by - 10);
  }

  // the post: bars stay redacted, context words resolve from noise, caught words resolve last, in red
  if (ph !== 'lock' && collapse < 1) {
    const decodeP = ph === 'decode' ? u : 1;
    const squash = 1 - collapse;
    ctx.save();
    ctx.translate(0, cy); ctx.scale(1, Math.max(0.02, squash)); ctx.translate(0, -cy);
    let wordIndex = 0; const words = a.toks.length;
    L.lines.forEach((line, li) => {
      const lineW = line.reduce((x, k) => x + k.w + L.gap, -L.gap);
      let x = a.colX - lineW / 2; const y = L.top + li * L.lineH + L.size;
      for (const k of line) {
        const at = wordIndex++ / words;
        const local = Math.max(0, Math.min(1, (decodeP - at * 0.7) / 0.3));
        if (k.kind === 'bar') {
          ctx.fillStyle = `rgba(${ASH},${0.22 * local * alpha + 0.04})`;
          ctx.fillRect(x, y - L.size * 0.62, k.w, L.size * 0.5);
        } else if (k.kind === 'ctx') {
          ctx.font = `400 ${L.size}px ${MONO}`; ctx.fillStyle = `rgba(${ASH},${0.85 * alpha})`;
          ctx.fillText(scramble(k.t, local, wordIndex), x, y);
        } else {
          const hitP = Math.max(0, Math.min(1, (decodeP - 0.55) / 0.35));
          ctx.font = `700 ${L.size}px ${MONO}`; ctx.fillStyle = `rgba(${hitP > 0.95 ? '255,255,255' : RED},${alpha})`;
          ctx.fillText(scramble(k.t, hitP, wordIndex), x + L.size * 0.7, y);
          k.cx = x + k.w / 2; k.cy = y - L.size * 0.34; k.tw = k.w - L.size * 1.4;                // where its marker loop goes
        }
        x += k.w + L.gap;
      }
    });
    // the marker: a red loop drawn by hand around each caught word, one after another
    if (ph === 'classify' || ph === 'hold' || ph === 'extract') {
      const hits = L.lines.flat().filter(k => k.kind === 'hit' && k.cx != null);
      const drawP = ph === 'classify' ? Math.min(1, u * 1.25) : 1;
      hits.forEach((k, i) => {
        const p = Math.max(0, Math.min(1, drawP * hits.length - i));
        if (p > 0) screenLoop(k.cx, k.cy, k.tw / 2 + L.size * 0.4 + k.tw * 0.05, L.size * 0.9, a.r.n * 7 + i, p, L.size, alpha);
      });
    }
    ctx.restore();
  }

  // the total: the category, quietly, then IT WAS WRITTEN slams in
  if ((ph === 'classify' || ph === 'hold' || ph === 'extract') && collapse < 1) {
    const cu = ph === 'classify' ? Math.max(0, (u - 0.55) / 0.45) : 1;   // the category arrives after the loops
    const label = EN_TIER[a.r.tier] || 'NOT DETECTED';
    const big = Math.round(MAX_PARALLEL > 1 ? Math.min(34, W / 48) : Math.min(48, W / 34));
    const room = MAX_PARALLEL > 1 ? W * 0.44 : W * 0.85;
    const y0 = L.top + L.blockH + 40;
    ctx.save(); ctx.translate(0, y0); ctx.scale(1, 1 - collapse); ctx.translate(0, -y0);
    ctx.textAlign = 'center';
    ctx.font = `500 ${Math.round(big * 0.3)}px ${MONO}`; ctx.fillStyle = `rgba(${ASH},${0.8 * cu})`;
    ctx.fillText(`CATEGORY · ${label}`, a.colX, y0 + big * 0.3);
    // a double rule, like the total on a receipt
    const rw = Math.min(room, big * 8.5), rx = a.colX - rw / 2, ry = y0 + big * 0.62;
    ctx.fillStyle = `rgba(${RED},${0.9 * cu})`;
    ctx.fillRect(rx, ry, rw, 2); ctx.fillRect(rx, ry + 6, rw, 2);
    if (ph !== 'classify') {
      const hu = ph === 'hold' ? easeOut(Math.min(1, a.t / 260)) : 1;      // the slam
      let fsz = big; ctx.font = `800 ${fsz}px ${MONO}`;
      while (ctx.measureText('IT WAS WRITTEN').width > room && fsz > 18) { fsz -= 2; ctx.font = `800 ${fsz}px ${MONO}`; }
      const sc = 1 + (1 - hu) * 0.6, ty = ry + 18 + fsz;
      ctx.save(); ctx.translate(a.colX, ty - fsz * 0.35); ctx.scale(sc, sc); ctx.translate(-a.colX, -(ty - fsz * 0.35));
      ctx.fillStyle = `rgba(${RED},${hu})`; ctx.fillText('IT WAS WRITTEN', a.colX, ty);
      ctx.restore();
      ctx.fillStyle = `rgba(${RED},${0.9 * hu})`;
      ctx.fillRect(rx, ty + fsz * 0.3, rw, 2); ctx.fillRect(rx, ty + fsz * 0.3 + 6, rw, 2);
      if (ph === 'hold' && a.t < 120) flash = Math.max(flash, 0.5);
    }
    ctx.restore();
    ctx.textAlign = 'left';
  }

  // extract: the post folds into a line and runs down a red thread into the printer
  if (ph === 'extract') {
    const tu = Math.max(0, (u - 0.25) / 0.75);
    const x0 = a.colX, y0 = cy, x1 = s.x, y1 = s.y;                // the thread bends from the post to the slot
    const pt = v => { const m = 1 - v; return [m * m * x0 + 2 * m * v * x0 + v * v * x1, m * m * y0 + 2 * m * v * y1 + v * v * y1]; };
    ctx.strokeStyle = `rgba(${RED},0.9)`; ctx.lineWidth = 2;
    ctx.beginPath(); const reach = easeOut(Math.min(1, tu * 1.4));
    for (let i = 0; i <= 40; i++) { const [px, py] = pt((i / 40) * reach); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    if (collapse > 0.9) { ctx.fillStyle = REDX; ctx.fillRect(x0 - (L.maxW / 2) * (1 - tu), y0 - 1.5, L.maxW * (1 - tu), 3); }
    const [bx2, by2] = pt(ease(tu));
    ctx.fillStyle = REDX; ctx.beginPath(); ctx.arc(bx2, by2, 5, 0, 7); ctx.fill();
  }

  if (a.t >= end) {
    const next = { lock: 'decode', decode: 'classify', classify: 'hold', hold: 'extract', extract: 'release', release: null }[ph];
    if (ph === 'extract') { slotGlow = 1; printed(a.r); }
    if (!next) return false;
    a.phase = next; a.t = 0;
  }
  return true;
}

function screenLoop(cx, cy, rx, ry, seed, progress, size, alpha) {
  let st = seed >>> 0 || 1; const r = () => (st = (st * 1664525 + 1013904223) >>> 0) / 4294967296;
  const tilt = (r() - 0.5) * 0.12;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = `rgba(${RED},${0.95 * alpha})`;
  for (let pass = 0; pass < 2; pass++) {
    const pp = Math.max(0, Math.min(1, progress * 2 - pass * 0.6));     // the second pass starts a little later
    if (!pp) continue;
    ctx.lineWidth = Math.max(2, size * (pass ? 0.1 : 0.14));
    const a0 = -0.6 + r() * 0.5, span = (Math.PI * 2 + 0.35 + r() * 0.45) * pp, steps = Math.max(2, Math.round(64 * pp));
    const jx = rx + r() * 4 + pass * 3, jy = ry * (1.06 + r() * 0.14 - pass * 0.05);
    const dx = (r() - 0.5) * 4 + pass * (r() - 0.5) * 5, dy = (r() - 0.5) * 3 + pass * (r() - 0.5) * 4;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const ang = a0 + span * i / steps, wob = 1 + Math.sin(ang * 3 + seed) * 0.03;
      const x = Math.cos(ang) * jx * wob, y = Math.sin(ang) * jy * wob;
      const px = cx + dx + x * Math.cos(tilt) - y * Math.sin(tilt), py = cy + dy + x * Math.sin(tilt) + y * Math.cos(tilt);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawSeal(a, x, y, size, progress) {                       // the slip's 4 x 4 seal, drawn step by step
  const cs = size / 4, steps = Math.floor(a.seal.length * progress);
  ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${RED},0.35)`;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { ctx.beginPath(); ctx.arc(x + c * cs + cs / 2, y + r * cs + cs / 2, cs * 0.42, 0, 7); ctx.stroke(); }
  const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  ctx.strokeStyle = REDX; ctx.lineWidth = cs * 0.2; ctx.lineCap = 'round';
  a.seal.slice(0, steps).forEach(p => {
    const cx = x + p.x * cs + cs / 2, cy = y + p.y * cs + cs / 2;
    for (const d of [p.in, p.out]) if (d != null) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + D[d][0] * cs / 2, cy + D[d][1] * cs / 2); ctx.stroke(); }
    if (p.node) { ctx.fillStyle = REDX; ctx.beginPath(); ctx.arc(cx, cy, cs * 0.3, 0, 7); ctx.fill(); }
  });
  ctx.lineCap = 'butt';
}

// ---------- frame ----------
let last = performance.now();
function frame(now) {
  const real = Math.min(now - last, 60); last = now;
  const dt = real * timeScale;
  ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, W, H);

  // scanner line, always reading
  scanY = (scanY + dt * 0.18) % (H + 200);
  const sg = ctx.createLinearGradient(0, scanY - 120, 0, scanY);
  sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, `rgba(255,255,255,${0.035 * dim})`);
  ctx.fillStyle = sg; ctx.fillRect(0, scanY - 120, W, 120);
  ctx.fillStyle = `rgba(255,255,255,${0.12 * dim})`; ctx.fillRect(0, scanY, W, 1);

  // rain
  for (let i = rain.length - 1; i >= 0; i--) {
    const d = rain[i];
    d.y += (90 + d.z * 190) * dt / 1000;
    if (d.y > H + 20) { rain.splice(i, 1); continue; }
    const size = Math.round(6 + d.z * 11);
    let al = (0.04 + d.z ** 2.2 * 0.5) * dim;
    if (Math.abs(d.y - scanY) < 18) al = Math.min(1, al * 2.2);        // the scanner lights what it passes
    if (d.y > H - 170) al *= Math.max(0, (H - 60 - d.y) / 110);
    if (d.kind === 'blue') drawBars(d.shape, d.keyword, d.x, d.y, size, `rgba(${BLUE},${al})`, `rgba(${BLUE},${Math.min(1, al * 2.2)})`);
    else drawBars(d.shape, null, d.x, d.y, size, `rgba(${ASH},${al})`);
  }

  // start a capture when a channel is free; a second one may begin once the first is under way
  if (queue.length && actives.length < MAX_PARALLEL && now >= nextAt && (!actives.length || now - lastStart > 1500)) {
    // live posts first, then the strongest; the rest wait for the next gap
    queue.sort((x, y) => (!!x.receipt?.archive - !!y.receipt?.archive) || ((y.receipt?.score || 0) - (x.receipt?.score || 0)));
    actives.push(startCapture(queue.shift()));
    nextAt = now + gap();
  }
  const holding = actives.some(a => a.phase !== 'fall' && a.phase !== 'release');
  timeScale += ((holding ? 0.05 : 1) - timeScale) * (holding ? 0.12 : 0.06);
  dim += ((holding ? 0.2 : 1) - dim) * 0.08;
  for (let i = actives.length - 1; i >= 0; i--) if (!drawCapture(actives[i], real)) actives.splice(i, 1);

  // atmosphere
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = ctx.createPattern(grain, 'repeat');
  ctx.save(); ctx.translate((Math.random() * 256) | 0, (Math.random() * 256) | 0); ctx.fillRect(-256, -256, W + 512, H + 512); ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  if (flash > 0) { ctx.fillStyle = `rgba(${RED},${flash * 0.18})`; ctx.fillRect(0, 0, W, H); flash = Math.max(0, flash - real / 450); }

  drawSlot(real);
  drawPanels();
  requestAnimationFrame(frame);
}

function drawSlot(dt) {
  const s = slot();
  slotGlow = Math.max(0, slotGlow - dt / 1100);
  ctx.fillStyle = '#111'; ctx.fillRect(s.x - s.w / 2, s.y - 8, s.w, 16);
  ctx.fillStyle = '#000'; ctx.fillRect(s.x - s.w / 2 + 14, s.y - 1, s.w - 28, 2);
  if (slotGlow > 0) {
    ctx.fillStyle = `rgba(${RED},${slotGlow})`; ctx.fillRect(s.x - s.w / 2 + 14, s.y - 1, s.w - 28, 2);
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.w * 0.8);
    g.addColorStop(0, `rgba(${RED},${0.25 * slotGlow})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(s.x - s.w, s.y - s.w, s.w * 2, s.w * 2);
  }
}

function drawCounter(pad) {
  const now = new Date(), date = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}.${now.getFullYear()}`;
  const time = `${now.getHours()}:${now.getMinutes()}:${now.getSeconds()}`;
  const n = yearEstimate({ date, time }) + caughtCount, s = n.toLocaleString('en-US');
  const k = Math.max(3, caughtCount.toLocaleString('en-US').length);
  const head = s.slice(0, s.length - k), tail = s.slice(s.length - k);
  countBump = Math.max(0, countBump - 0.03);
  const fs = Math.round(Math.min(46, W / 40) * (1 + countBump * 0.15));
  ctx.font = `800 ${fs}px ${MONO}`; ctx.textAlign = 'left';
  const hw = ctx.measureText(head).width, tw = ctx.measureText(tail).width, x = W / 2 - (hw + tw) / 2, y = pad + fs * 0.8;
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillText(head, x, y);
  ctx.fillStyle = countBump > 0.5 ? '#fff' : REDX; ctx.fillText(tail, x + hw, y);
}

function drawPanels() {
  const pad = Math.max(32, W * 0.03);
  ctx.direction = 'ltr';
  drawCounter(pad);
  // CAUGHT: the words the system caught, newest first, older ones fading away
  ctx.textAlign = 'left';
  ctx.font = `500 12px ${MONO}`; ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText('CAUGHT', pad, pad + 4);
  caughtLog.slice(0, 6).forEach((c, i) => {
    const age = Math.min(1, (performance.now() - c.t) / 600);
    const size = i === 0 ? 30 : Math.max(13, 20 - i * 1.5);
    ctx.font = `${i === 0 ? 800 : 600} ${size}px ${MONO}`;
    ctx.fillStyle = `rgba(${RED},${(i === 0 ? 1 : Math.max(0.12, 0.8 - i * 0.08)) * age})`;
    ctx.fillText(c.word, pad, pad + 44 + (i === 0 ? 0 : 14 + i * (size + 6)));
  });

  // WHAT IT SAYS: live tally of categories
  const entries = Object.entries(tally).filter(([k]) => k !== 'none').sort((x, y) => y[1] - x[1]).slice(0, 5);
  const maxN = entries[0]?.[1] || 1, colW = Math.min(300, W * 0.22), x0 = W - pad - colW;
  ctx.font = `500 12px ${MONO}`; ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText('WHAT IT SAYS', x0, pad + 4);
  entries.forEach(([k, n], i) => {
    const y = pad + 32 + i * 30;
    ctx.font = `500 13px ${MONO}`; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.textAlign = 'left';
    ctx.fillText(EN_TIER[k] || k.toUpperCase(), x0, y);
    ctx.textAlign = 'right'; ctx.fillText(String(n), x0 + colW, y); ctx.textAlign = 'left';
    ctx.fillStyle = `rgba(${RED},0.85)`; ctx.fillRect(x0, y + 7, colW * (n / maxN), 3);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x0 + colW * (n / maxN), y + 7, colW * (1 - n / maxN), 3);
  });

  // THE LEDGER: one tick per slip, solid = caught, hollow = missed
  const ly = H - 26, lx = pad, maxTicks = Math.floor((W / 2 - slot().w / 2 - pad * 2) / 7);
  ctx.font = `500 11px ${MONO}`; ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.textAlign = 'left';
  ctx.fillText(`${ledger.length} PRINTED`, lx, ly - 26);
  ledger.slice(-maxTicks).forEach((e, i) => {
    const x = lx + i * 7;
    if (e.caught) { ctx.fillStyle = REDX; ctx.fillRect(x, ly - 14, 3, 14); }
    else { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, ly - 13.5, 2, 13); }
  });
  ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillText(`THE STREAM · ${streamTotal.toLocaleString('en-US')} POSTS READ`, W - pad, ly);
  ctx.fillText(q.get('every') ? `ONE HOSTILE POST EVERY ~${EVERY}S`
    : `REAL RATE: ONE ANTISEMITIC POST EVERY 83 SECONDS (WJC, 2016)${SPEED > 1 ? ` · SHOWN x${SPEED} FASTER` : ' · REAL TIME'}`, W - pad, ly - 18);
  ctx.textAlign = 'left';
}

// ---------- start screen and printer controls ----------
const startUI = document.getElementById('start');
async function go(demo) {
  // full screen straight from the start click: no address bar, no tabs; the cursor hides too
  if (q.get('fs') !== '0') try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch {}
  document.body.style.cursor = 'none';
  keepAwake();
  try { await document.fonts.ready; } catch {}
  startUI.remove();
  engine.start({ demo, archive: q.get('archive') !== '0', archiveEvery: EVERY * 0.6 });   // supply a little faster; the screen's gate sets the pace
}
const pStatus = t => (document.getElementById('pStatus').textContent = t);
document.getElementById('pNet').onclick = async () => {
  pStatus('מתחבר ל-bridge.py...');
  try { pStatus('מחוברת ברשת: ' + await connectNetwork()); }
  catch (e) { pStatus('לא הצלחתי: ודא ש-bridge.py רץ בטרמינל (' + e.message + ')'); }
};
document.getElementById('pUsb').onclick = async () => {
  try { pStatus('מחוברת ב-USB: ' + await connectUSB()); }
  catch (e) { pStatus('לא הצלחתי: ' + e.message); }
};
document.getElementById('pTest').onclick = async () => {
  try { await printTest(); pStatus('קבלת בדיקה נשלחה'); }
  catch (e) { pStatus('לא הצלחתי: ' + e.message); }
};
setInterval(() => {
  const el = document.getElementById('pdot');
  if (!el) return;
  el.textContent = printerState.connected
    ? `printer: ${printerState.kind} · ${printerState.printed} printed${printerState.error ? ' · error: ' + printerState.error : ''}`
    : '';
}, 1000);
document.getElementById('goLive').onclick = () => go(false);
document.getElementById('goDemo').onclick = () => go(true);
if (OPT.demo) go(true);
requestAnimationFrame(frame);

// F toggles full screen at any time (Esc leaves it)
addEventListener('keydown', e => {
  if (e.key !== 'f' && e.key !== 'F') return;
  if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
});

// keep the computer and the screen awake while the installation runs (Chrome Screen Wake Lock);
// the lock drops when the tab is hidden, so it is taken again when the page comes back
let wakeLock = null;
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wakeLock) keepAwake(); });
