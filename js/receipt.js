// receipt.js - renders one receipt as HTML (screen preview; the printer version draws the same layout to canvas).
import { TIERS } from './keywords.js';

// Page with the "hidden side" paragraph. The QR points here, never to the post itself.
// The QR on each slip points to where the post's imagery comes from: the antisemitic picture or trope
// url = the image file alone (opens as just the picture). page = the museum page with its caption, kept for the credits.
export const CATEGORY_LINKS = {
  money:      { url: 'https://encyclopedia.ushmm.org/images/large/211a4458-4a06-44fa-8f27-8d235a53a322.jpg', page: 'https://encyclopedia.ushmm.org/content/en/photo/poster-for-the-antisemitic-museum-exhibition-der-ewige-jude', label: 'POSTER · "THE ETERNAL JEW" · MUNICH 1937' },
  mention:    { url: 'https://encyclopedia.ushmm.org/images/large/211a4458-4a06-44fa-8f27-8d235a53a322.jpg', page: 'https://encyclopedia.ushmm.org/content/en/photo/poster-for-the-antisemitic-museum-exhibition-der-ewige-jude', label: 'POSTER · "THE ETERNAL JEW" · MUNICH 1937' },
  control:    { url: 'https://encyclopedia.ushmm.org/images/large/9fbd30a4-4d90-4de1-aa50-e1fd01ee0818.jpeg', page: 'https://encyclopedia.ushmm.org/content/en/photo/nazi-anti-jewish-propaganda', label: 'POSTER · "BEHIND THE ENEMY POWERS: THE JEW" · 1942' },
  conspiracy: { url: 'https://encyclopedia.ushmm.org/images/large/0b3ef9e3-c6d2-4c4f-a5ff-a926aafa8a75.jpeg', page: 'https://encyclopedia.ushmm.org/content/en/photo/cover-of-the-secrets-of-the-wise-men-of-zion', label: 'COVER · THE PROTOCOLS, FIRST GERMAN EDITION · 1920' },
  denial:     { url: 'https://encyclopedia.ushmm.org/images/large/e68b60b8-a57c-4e41-92c1-abb889060e00.jpeg', page: 'https://encyclopedia.ushmm.org/content/en/photo/eisenhower-tours-the-ohrdruf-camp', label: 'PHOTO · A SURVIVOR TESTIFIES · OHRDRUF 1945' },
  trope:      { url: 'https://encyclopedia.ushmm.org/images/large/942a0224-7255-42a3-af98-b06aa39a24a7.jpeg', page: 'https://encyclopedia.ushmm.org/content/en/photo/antisemitic-caricature-in-the-danzig-office-of-der-stuermer', label: 'PHOTO · DER STURMER WINDOW · DANZIG 1939' },
  slur:       { url: 'https://encyclopedia.ushmm.org/images/large/942a0224-7255-42a3-af98-b06aa39a24a7.jpeg', page: 'https://encyclopedia.ushmm.org/content/en/photo/antisemitic-caricature-in-the-danzig-office-of-der-stuermer', label: 'PHOTO · DER STURMER WINDOW · DANZIG 1939' },
  dehuman:    { url: 'https://encyclopedia.ushmm.org/images/large/e64e0dd4-1428-45e3-b5e6-a5c55717f09d.jpeg', page: 'https://encyclopedia.ushmm.org/content/en/photo/antisemitic-illustration-on-a-page-of-der-stuermer', label: 'PAGE · DER STURMER · NUREMBERG EVIDENCE · 1939' },
  violence:   { url: 'https://encyclopedia.ushmm.org/images/large/e64e0dd4-1428-45e3-b5e6-a5c55717f09d.jpeg', page: 'https://encyclopedia.ushmm.org/content/en/photo/antisemitic-illustration-on-a-page-of-der-stuermer', label: 'PAGE · DER STURMER · NUREMBERG EVIDENCE · 1939' },
  zionism:    { url: 'https://encyclopedia.ushmm.org/images/large/0b3ef9e3-c6d2-4c4f-a5ff-a926aafa8a75.jpeg', page: 'https://encyclopedia.ushmm.org/content/en/gallery/protocols-of-the-elders-of-zion-photographs', label: 'COVER · THE PROTOCOLS, FIRST GERMAN EDITION · 1920' },
  israel:     { url: 'https://encyclopedia.ushmm.org/images/large/0b3ef9e3-c6d2-4c4f-a5ff-a926aafa8a75.jpeg', page: 'https://encyclopedia.ushmm.org/content/en/gallery/protocols-of-the-elders-of-zion-photographs', label: 'COVER · THE PROTOCOLS, FIRST GERMAN EDITION · 1920' },
};
export const linkFor = tier => CATEGORY_LINKS[tier] || { url: 'https://encyclopedia.ushmm.org/images/large/211a4458-4a06-44fa-8f27-8d235a53a322.jpg', page: 'https://encyclopedia.ushmm.org/content/en/photo/poster-for-the-antisemitic-museum-exhibition-der-ewige-jude', label: 'POSTER · "THE ETERNAL JEW" · MUNICH 1937' };

export const HIDDEN_SIDE_URL = 'https://zakyshemesh-sketch.github.io/task-03/hidden-side.html';

export function renderReceipt(l) {
  const el = document.createElement('div');
  el.className = 'receipt';
  el.dataset.n = l.n;
  el.style.setProperty('--tier', TIERS[l.tier]?.color || '#999');
  const row = (k, v, ltr) => `<div class="r"><span>${k}</span><span${ltr ? ' dir="ltr"' : ''}>${v}</span></div>`;
  el.innerHTML = `
    <div class="title">קבלה</div><div class="sub" dir="ltr">RECEIPT · LIVE DATA</div>
    <hr>
    ${row('מס׳', '#' + String(l.n).padStart(4, '0') + '<span class="dup"></span>', true)}
    ${row('תאריך', l.date, true)}
    ${row('שעה', l.time, true)}
    ${row('פלטפורמה', l.platform, true)}
    ${row('שפה', l.langName)}
    ${row('אזור משוער', l.region, true)}
    ${l.type ? row('סוג', l.type) : ''}
    ${row('משתמש', 'לא נשמר')}
    <hr>
    ${l.searchKw ? row('מילת חיפוש', l.searchKw, true) : ''}
    ${l.words?.length ? row('מילים שזוהו', l.words.join(', '), true) : ''}
    <div class="lbl" style="margin-top:6px">תוכן:</div><div class="body" dir="ltr"></div>
    ${l.media ? `<div class="lbl" style="margin-top:4px">${l.media}: לא נבדקה</div>` : ''}
    <hr>
    ${row('קטגוריה', TIERS[l.tier]?.label || 'לא זוהתה')}
    ${l.archive ? row('מסווגים אנושיים', l.human) : ''}
    ${l.archive ? row('המכונה', l.machine) : row('ניקוד', `${l.score} (סף: ${l.threshold})`)}
    ${l.model ? row('ודאות המכונה', l.model, true) : ''}
    <div class="r"><span>נבדק על ידי</span></div><div class="lbl" style="text-align:left">${l.checkedBy}</div>
    <hr>
    <div class="big">1 מתוך ${l.ofMinute.toLocaleString()}</div>
    <div class="lbl" style="text-align:center">פוסטים בעולם בדקה האחרונה</div>
    <hr>
    ${row('זמן מאז הקודם', l.since || '--:--:--', true)}
    ${row('הודפסו עד כה', l.total, true)}
    <hr>
    ${l.archive ? `<div class="foot">מקור: ${l.source}<br>CC BY 4.0</div><hr>` : ''}
    <div class="foot">X: לא נגיש (בתשלום)<br>Facebook / Instagram: סגור לציבור</div>
    <div class="qr"></div>
    <div class="foot">מה המערכת לא רואה?</div>`;
  el.querySelector('.body').textContent = l.redacted.replace(/[⟦⟧]/g, '');
  try {
    const qr = window.qrcode(0, 'M');
    qr.addData(HIDDEN_SIDE_URL);
    qr.make();
    el.querySelector('.qr').innerHTML = qr.createSvgTag({ cellSize: 2, margin: 0 });
  } catch { /* QR library not loaded */ }
  return el;
}

export function markDuplicate(container, { n, count }) {
  const el = container.querySelector(`.receipt[data-n="${n}"] .dup`);
  if (el) el.textContent = `  ×${count}`;
}

export const RECEIPT_CSS = `
  .receipt { width:280px; background:#F4F1EA; color:#141414; font-family:"Courier New", ui-monospace, monospace; font-size:13px; line-height:1.55; padding:20px 18px 22px; direction:rtl; border-top:5px solid var(--tier); animation:rin .4s ease-out; flex:none; }
  .receipt .title { text-align:center; font-size:20px; letter-spacing:.3em; } .receipt .sub { text-align:center; font-size:11px; }
  .receipt hr { border:0; border-top:1px dashed #141414; margin:10px 0; }
  .receipt .r { display:flex; justify-content:space-between; gap:10px; } .receipt .lbl { font-size:11px; }
  .receipt .body { text-align:left; word-break:break-all; } .receipt .foot { text-align:center; font-size:11px; }
  .receipt .big { text-align:center; font-size:22px; letter-spacing:.05em; }
  .receipt .qr { display:flex; justify-content:center; margin:10px 0 4px; } .receipt .qr svg { width:64px; height:64px; }
  @keyframes rin { from { opacity:0; transform:translateY(-8px); } }
`;
