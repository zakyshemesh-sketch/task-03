// tools/prepare-archive.mjs - builds data/archive.json from two research datasets.
// Run once with Node:  node tools/prepare-archive.mjs <isca.csv> <hatexplain.json>
//
// Sources (both CC BY 4.0, credit required):
//  - ISCA, Indiana University: "Antisemitism on Twitter: A Dataset for Machine Learning and Text Analytics"
//    Jikeli, Karali, Miehling, Soemer. https://zenodo.org/records/14448399
//  - HateXplain: Mathew, Saha, Yimam, Biemann, Goyal, Mukherjee (AAAI 2021).
//    https://github.com/hate-alert/HateXplain
//
// What is kept: platform, the dataset's search word, the words our filter caught, the human annotators' label, OUR machine's verdict,
// the redacted text (bars + the caught word only) and the category.
// What is dropped: usernames, tweet ids and the readable text. The output can live in a public repo.
import fs from 'node:fs';
import { analyze, redact } from '../js/filter.js';
import { SHOW_SLURS } from '../js/keywords.js';

const [iscaPath, hxPath] = process.argv.slice(2);
const out = [];

// tiny CSV parser (quoted fields, commas and newlines inside quotes)
function parseCSV(src) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"' && src[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...rest] = rows;
  return rest.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const mask = w => w[0] + '▒'.repeat(w.length - 1);
const SLURS = /^(kikes?|yids?|heebs?|hymie|zionazis?)$/i;
function entry(src, platform, searchKw, hostile, humanLabel, text) {
  text = text.replace(/https?:\/\/\S+/g, '').replace(/@\w+/g, '@user').replace(/\s+/g, ' ').trim();
  text = text.split(' ').slice(0, 45).join(' ');
  const a = analyze(text, { contested: false });
  const hits = a.hits.slice().sort((x, y) => y.w - x.w);
  const strongest = hits[0];
  const main = hits.find(h => h.tier !== 'mention' && h.tier !== 'discourse') || strongest;
  const words = [...new Set(a.hits.map(h => (h.mask ? mask(h.text) : h.text).toLowerCase()))];
  return {
    s: src, p: platform, h: hostile ? 1 : 0, hl: humanLabel,
    kw: searchKw ? (SLURS.test(searchKw) && !SHOW_SLURS ? mask(searchKw) : searchKw) : null,   // the dataset's search word
    ws: words,                                                               // every word our filter caught
    r: redact(text, a.hits, { context: 2 }),
    k: strongest ? (strongest.mask ? mask(strongest.text) : strongest.text) : null,
    sh: text.split(' ').slice(0, 9).map(w => Math.min(w.length, 12)),
    t: main ? main.tier : null,
    sc: a.score,
  };
}

// ISCA: every antisemitic tweet, plus a sample of the non-antisemitic ones (they appear blue on screen)
const isca = parseCSV(fs.readFileSync(iscaPath, 'utf8'));
let keptNon = 0;
for (const r of isca) {
  const hostile = r.Biased === '1';
  if (!hostile && keptNon++ > 1500) continue;
  out.push(entry('ISCA', 'Twitter', r.Keyword, hostile, hostile ? 'אנטישמי (IHRA)' : 'לא אנטישמי', r.Text));
}

// HateXplain: posts that most annotators marked as hate or offensive AND as targeting Jews
const LAB = { 0: 'hatespeech', 1: 'normal', 2: 'offensive' };
const hx = JSON.parse(fs.readFileSync(hxPath, 'utf8'));
for (const [id, v] of Object.entries(hx)) {
  const labels = v.annotators.map(a => (typeof a.label === 'string' ? a.label : LAB[a.label]));
  const count = {}; labels.forEach(l => (count[l] = (count[l] || 0) + 1));
  const [maj, n] = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  const jewish = v.annotators.filter(a => a.target.includes('Jewish')).length;
  if (jewish < 2 || n < 2 || maj === 'normal') continue;
  const isTwitter = id.endsWith('_twitter');
  out.push(entry('HateXplain', isTwitter ? 'Twitter' : 'Gab', null, true, maj === 'hatespeech' ? 'דברי שנאה' : 'פוגעני', v.post_tokens.join(' ')));
}

// shuffle with a fixed seed so every run gives the same order
let seed = 42; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }

fs.writeFileSync(new URL('../data/archive.json', import.meta.url), '[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
const hostile = out.filter(o => o.h);
console.log(`archive.json: ${out.length} posts, ${hostile.length} hostile by human label`);
console.log(`machine caught ${hostile.filter(o => o.sc >= 3).length} of ${hostile.length} hostile posts (threshold 3)`);
const byTier = {}; hostile.forEach(o => (byTier[o.t || 'none'] = (byTier[o.t || 'none'] || 0) + 1));
console.log(byTier);
