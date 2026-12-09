// filter.js - builds matchers from the lexicon, scores posts, and redacts text.
import { TIERS, LEXICON, SHOW_SLURS } from './keywords.js';

const HEB = /[֐-׿]/;
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Word boundaries that work for every script (\b only works for Latin letters).
function compile(entry) {
  let core = entry.re ? entry.t : escape(entry.t).replace(/\s+/g, '\\s+');
  if (!entry.re && HEB.test(entry.t)) core = `[הולבכמש]{0,2}${core}`; // Hebrew prefixes
  const src = entry.re && entry.t.startsWith('\\(')
    ? core
    : `(?<![\\p{L}\\p{N}])${core}(?![\\p{L}\\p{N}])`;
  return new RegExp(src, 'giu');
}

const MATCHERS = [];
for (const [tier, list] of Object.entries(LEXICON)) {
  for (const e of list) {
    MATCHERS.push({ tier, term: e.t, re: compile(e), w: e.w ?? TIERS[tier].weight, mask: !!e.mask && !SHOW_SLURS });
  }
}

export function analyze(text, { contested = false } = {}) {
  const hits = [];
  for (const m of MATCHERS) {
    if (m.tier === 'contested' && !contested) continue;
    m.re.lastIndex = 0;
    let r;
    while ((r = m.re.exec(text))) {
      hits.push({ tier: m.tier, start: r.index, end: r.index + r[0].length, text: r[0], w: m.w, mask: m.mask });
      if (r[0].length === 0) m.re.lastIndex++;
    }
  }
  // Drop overlapping hits, keep the heavier one.
  hits.sort((a, b) => b.w - a.w || a.start - b.start);
  const kept = [];
  for (const h of hits) if (!kept.some(k => h.start < k.end && k.start < h.end)) kept.push(h);
  kept.sort((a, b) => a.start - b.start);

  const score = kept.reduce((s, h) => s + h.w, 0);
  const tiers = [...new Set(kept.map(h => h.tier))];
  return { hits: kept, score, tiers, mentions: tiers.includes('mention') };
}

// Every visible character becomes a block, except the matched words.
// Slurs are masked too (first letter only), so the receipt never prints hate in full.
// Output, one token per word:
//   ⟦word⟧  a caught word        word  a context word left readable        ███  a redacted word
// context = how many words on each side of a caught word stay readable.
export function redact(text, hits, { context = 0 } = {}) {
  const words = []; const re = /\S+/gu; let m;
  while ((m = re.exec(text))) words.push({ s: m.index, e: m.index + m[0].length, t: m[0], kind: 'bar' });
  for (const h of hits) for (const w of words) if (w.s < h.end && h.start < w.e) { w.kind = 'hit'; w.mask = h.mask; }
  if (context > 0) words.forEach((w, i) => {
    if (w.kind !== 'hit') return;
    for (let k = Math.max(0, i - context); k <= Math.min(words.length - 1, i + context); k++)
      if (words[k].kind === 'bar' && !/^@user$/i.test(words[k].t)) words[k].kind = 'ctx';
  });
  return words.map(w => w.kind === 'bar' ? '█'.repeat([...w.t].length)
    : w.kind === 'hit' ? `⟦${w.mask ? w.t[0] + '▒'.repeat(Math.max(1, w.t.length - 1)) : w.t}⟧`
    : w.t).join(' ');
}

// plain display version (old renderers): drop the caught-word markers
export const plainRedacted = r => r.replace(/[⟦⟧]/g, '');
