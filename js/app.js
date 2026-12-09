// app.js - test / control page: counters, calibration, receipt preview, record/replay.
import { TIERS } from './keywords.js';
import { createEngine } from './engine.js';
import { renderReceipt, markDuplicate, RECEIPT_CSS } from './receipt.js';

const $ = id => document.getElementById(id);
document.head.insertAdjacentHTML('beforeend', `<style>${RECEIPT_CSS}</style>`);

const settings = () => ({
  threshold: +$('threshold').value,
  contested: $('contested').checked,
  useModel: $('useModel').checked,
  modelThreshold: +$('modelThreshold').value,
  minWords: +$('minWords').value,
});

const engine = createEngine(settings);
const S = engine.state;
const rec = { on: false, items: [] };
let running = false;

engine.on('status', t => { $('status').textContent = t; $('status').classList.toggle('ok', /מחובר|הדגמה/.test(t)); });
engine.on('mastodon', t => ($('mastoStatus').textContent = t));
engine.on('print', r => {
  $('roll').prepend(renderReceipt(r));
  while ($('roll').children.length > 40) $('roll').lastChild.remove();
  if (rec.on) rec.items.push({ t: Date.now(), ...r });   // redacted receipt only: no user, no readable text
});
engine.on('duplicate', d => markDuplicate($('roll'), d));

function toggle(demo = false) {
  if (running) { engine.stop(); running = false; $('startBtn').textContent = 'התחבר (דאטה חי)'; return; }
  running = true;
  engine.start({ demo, mastodon: $('useMastodon').checked });
  $('startBtn').textContent = 'עצור';
}

function render() {
  $('rate').textContent = (engine.perMinute() / 60).toFixed(1);
  $('seen').textContent = S.seen.toLocaleString();
  $('candidates').textContent = S.candidates.toLocaleString();
  $('printed').textContent = S.printed.toLocaleString();
  $('tiers').innerHTML = Object.entries(TIERS).map(([k, t]) =>
    `<li><i style="background:${t.color}"></i>${t.label}<b>${S.perTier[k]}</b></li>`).join('');
  $('platforms').innerHTML = Object.entries(S.perPlatform).map(([k, v]) => `<li>${k}<b>${v}</b></li>`).join('');
  $('langs').innerHTML = Object.entries(S.perLang).sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([k, v]) => `<li>${k}<b>${v}</b></li>`).join('') || '<li class="muted">אין עדיין</li>';
  $('recCount').textContent = rec.items.length;
  requestAnimationFrame(render);
}

// record / replay
$('recBtn').onclick = () => {
  rec.on = !rec.on;
  $('recBtn').textContent = rec.on ? 'עצור הקלטה' : 'התחל הקלטה';
  $('recBtn').classList.toggle('on', rec.on);
};
$('dlBtn').onclick = () => {
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([JSON.stringify(rec.items, null, 1)], { type: 'application/json' })),
    download: 'backup.json',
  });
  a.click();
};
async function replay(file) {
  if (running) toggle();
  const data = file ? JSON.parse(await file.text()) : await (await fetch('data/backup.json')).json();
  if (!data.length) return;
  $('status').textContent = 'מנגן גיבוי';
  const t0 = data[0].t, start = Date.now();
  for (const r of data) {
    const wait = (r.t - t0) - (Date.now() - start);
    if (wait > 0) await new Promise(res => setTimeout(res, wait));
    $('roll').prepend(renderReceipt(r));
  }
  $('status').textContent = 'הגיבוי הסתיים';
}

$('startBtn').onclick = () => toggle(false);
$('demoBtn').onclick = () => toggle(true);
$('replayFile').onchange = e => e.target.files[0] && replay(e.target.files[0]);
$('replayRepo').onclick = () => replay();
$('useModel').onchange = async e => {
  if (!e.target.checked) return;
  try { await engine.loadModel(t => ($('modelStatus').textContent = t)); }
  catch (err) { $('modelStatus').textContent = 'טעינת המודל נכשלה'; e.target.checked = false; }
};
for (const id of ['threshold', 'modelThreshold', 'minWords']) $(id).oninput = () => ($(id + 'Val').textContent = $(id).value);
render();
