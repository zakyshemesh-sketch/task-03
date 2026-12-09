// engine.js - one data engine for both screens (test page + projection).
// Listens to Bluesky + Mastodon, classifies every post, and emits:
//   'post'      for EVERY post   { platform, lang, kind: 'gray' | 'blue' | 'red' }
//   'print'     for each red post that passes all filters (a receipt)
//   'duplicate' when a red post repeats a recent one       { n, count }
//   'status'    connection status text
import { TIERS } from './keywords.js';
import { analyze, redact } from './filter.js';
import { langInfo } from './lang.js';
import { startMastodon, stopMastodon } from './mastodon.js';

const JETSTREAM = 'wss://jetstream2.us-east.bsky.network/subscribe?wantedCollections=app.bsky.feed.post';
export const FILTER_VERSION = 'מסנן מילים v1.1';

export function createEngine(getSettings) {
  const handlers = {};
  const emit = (ev, data) => (handlers[ev] || []).forEach(fn => fn(data));
  const S = {
    ws: null, cursor: null, running: false, simTimer: null,
    seen: 0, candidates: 0, printed: 0, blue: 0, lineNo: 0,
    minute: [],                 // timestamps of Bluesky posts in the last 60s
    lastPrint: null,
    recent: new Map(),          // dedupe: normalized text -> { n, count, t }
    perTier: Object.fromEntries(Object.keys(TIERS).map(k => [k, 0])),
    perLang: {}, perPlatform: { Bluesky: 0, Mastodon: 0 },
    model: null,
    archive: [], archiveIdx: 0, archiveTimer: null,
  };

  // ---------- classification + filters ----------
  async function handlePost(p) {
    S.seen++;
    const now = Date.now();
    if (p.platform === 'Bluesky') {
      S.minute.push(now);
      while (S.minute.length && now - S.minute[0] > 60_000) S.minute.shift();
    }
    const s = getSettings();
    const a = analyze(p.text, { contested: s.contested });
    const L = langInfo(p.langs[0]);
    // Shape only (word lengths), never content: used to draw the falling fragment.
    const shape = p.text.trim().split(/\s+/).slice(0, 9).map(w => Math.min(w.length, 12));
    const keyword = a.hits.length ? (a.hits[0].mask ? a.hits[0].text[0] + '▒'.repeat(a.hits[0].text.length - 1) : a.hits[0].text) : null;

    let kind = 'gray';
    if (a.hits.length) {
      S.candidates++;
      a.tiers.forEach(t => S.perTier[t]++);
      kind = 'blue';                                  // mentions Jews / talks about antisemitism
      // Precision for live posts: the post must name Jews (or use a Jewish-specific code, slur or denial),
      // and the hostile part must come from antisemitic tiers, not from Israel / Gaza vocabulary alone.
      const SPECIFIC = new Set(['mention', 'trope', 'slur', 'denial', 'zionism']);
      const HOSTILE = new Set(['trope', 'slur', 'denial', 'money', 'control', 'conspiracy', 'dehuman', 'violence', 'zionism']);
      const specific = a.hits.some(h => SPECIFIC.has(h.tier));
      const hostileScore = a.hits.filter(h => HOSTILE.has(h.tier)).reduce((t, h) => t + h.w, 0);
      let hostile = a.score >= s.threshold && specific && hostileScore >= 2;
      let modelScore = null;
      if (!hostile && a.mentions && s.useModel && S.model) {
        modelScore = await toxicity(p.text);
        hostile = modelScore >= s.modelThreshold;
      }
      // Filter: minimum length (one word is not enough to judge).
      const words = p.text.trim().split(/\s+/).length;
      if (hostile && words < s.minWords && p.text.length < 25) hostile = false;
      if (hostile) kind = 'red';
      if (kind === 'blue') S.blue++;

      if (kind === 'red') {
        // Filter: duplicates / bots. Same text within 10 minutes is counted, not printed again.
        const key = p.text.toLowerCase().replace(/https?:\/\/\S+/g, '').replace(/\W+/gu, ' ').trim();
        const prev = S.recent.get(key);
        if (prev && now - prev.t < 10 * 60_000) {
          prev.count++;
          emit('post', { platform: p.platform, lang: L.code, kind: 'red', duplicate: true, shape, keyword });
          emit('duplicate', { n: prev.n, count: prev.count });
          return;
        }
        const receipt = buildReceipt(p, a, L, modelScore, s, now);
        S.recent.set(key, { n: receipt.n, count: 1, t: now });
        if (S.recent.size > 500) S.recent.delete(S.recent.keys().next().value);
        emit('post', { platform: p.platform, lang: L.code, kind: 'red', receipt, shape, keyword });
        emit('print', receipt);
        return;
      }
    }
    emit('post', { platform: p.platform, lang: L.code, kind, shape, keyword });
  }

  // ---------- archive: real posts from research datasets, labelled by people ----------
  // Archive posts show a random platform name (an artistic choice: the real ones are Twitter and Gab).
  // realPlatform keeps the truth, and the slip's bottom line still credits the real dataset.
  const SHOWN_PLATFORMS = ['Twitter', 'Facebook', 'Instagram', 'TikTok'];
  let lastShown = null;
  const shownPlatform = () => {
    let p; do p = SHOWN_PLATFORMS[Math.floor(Math.random() * SHOWN_PLATFORMS.length)]; while (p === lastShown);
    return (lastShown = p);
  };
  const SOURCES = {
    ISCA: 'ISCA, Indiana University (Jikeli et al.)',
    HateXplain: 'HateXplain (Mathew et al.)',
  };
  function handleArchive(e) {
    S.seen++;
    const s = getSettings();
    const kind = e.h ? 'red' : 'blue';
    if (kind === 'blue') { S.blue++; emit('post', { platform: e.p, lang: 'EN', kind, shape: e.sh, keyword: e.k }); return; }
    S.printed++;
    S.perLang.EN = (S.perLang.EN || 0) + 1;
    S.perPlatform[e.p] = (S.perPlatform[e.p] || 0) + 1;
    if (e.t) S.perTier[e.t] = (S.perTier[e.t] || 0) + 1;
    const now = Date.now(), d = new Date(now);
    const since = S.lastPrint ? now - S.lastPrint : null;
    S.lastPrint = now;
    const caught = e.sc >= s.threshold;
    const receipt = {
      n: ++S.lineNo, archive: true,
      date: d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      time: d.toLocaleTimeString('he-IL', { hour12: false }),
      searchKw: e.kw || null,
      words: e.ws || [],
      platform: shownPlatform(), realPlatform: e.p, lang: 'EN', langName: 'אנגלית', region: 'US / UK / CA / AU',
      source: SOURCES[e.s] || e.s,
      human: e.hl,
      machine: caught ? `זיהתה (ניקוד ${e.sc})` : `לא זיהתה (ניקוד ${e.sc})`,
      caught,
      redacted: e.r, tier: e.t || null, score: e.sc, threshold: s.threshold,
      ofMinute: Math.max(S.minute.length, 1),
      since: since == null ? null : fmtDuration(since),
      checkedBy: `${FILTER_VERSION} · סף ${s.threshold}`,
      total: S.printed, seen: S.seen,
    };
    emit('post', { platform: e.p, lang: 'EN', kind: 'red', receipt, shape: e.sh, keyword: e.k });
    emit('print', receipt);
  }
  async function startArchive(everySec) {
    if (!S.archive.length) {
      const res = await fetch('data/archive.json');
      S.archive = await res.json();
      emit('archive', `ארכיון: ${S.archive.length.toLocaleString()} פוסטים נטענו`);
    }
    // Realistic timing: arrivals of independent posts follow a Poisson process, so the gap to the
    // next hostile post is drawn from an exponential distribution with mean `everySec`.
    // That alone produces what real traffic looks like: clusters, ordinary gaps and long silences.
    const gap = () => -Math.log(1 - Math.random()) * everySec * 1000;
    const tick = () => {
      if (!S.running) return;
      const e = S.archive[S.archiveIdx++ % S.archive.length];
      handleArchive(e);
      const wait = e.h ? gap() : 300 + Math.random() * 900;
      S.archiveTimer = setTimeout(tick, wait);
    };
    tick();
  }

  function buildReceipt(p, a, L, modelScore, s, now) {
    S.printed++;
    S.perLang[L.code] = (S.perLang[L.code] || 0) + 1;
    S.perPlatform[p.platform]++;
    const d = new Date(p.time);
    const since = S.lastPrint ? now - S.lastPrint : null;
    S.lastPrint = now;
    const top = [...a.tiers].sort((x, y) => TIERS[y].weight - TIERS[x].weight)[0];
    return {
      n: ++S.lineNo,
      date: d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      time: d.toLocaleTimeString('he-IL', { hour12: false }),
      platform: p.platform,
      lang: L.code, langName: L.name, region: L.region,
      type: p.reply ? 'תגובה לפוסט אחר' : 'פוסט מקורי',
      media: p.media || null,
      redacted: redact(p.text, a.hits, { context: 2 }),
      searchKw: null,
      words: [...new Set(a.hits.map(h => (h.mask ? h.text[0] + '▒'.repeat(h.text.length - 1) : h.text).toLowerCase()))],
      tier: top, score: a.score, threshold: s.threshold,
      model: modelScore != null ? modelScore.toFixed(2) : null,
      ofMinute: Math.max(S.minute.length, 1),
      since: since == null ? null : fmtDuration(since),
      checkedBy: `${FILTER_VERSION} · סף ${s.threshold}`,
      total: S.printed, seen: S.seen,
      caught: true, human: 'LIVE', source: `${p.platform} live stream`,
    };
  }

  // ---------- Bluesky ----------
  const embedType = e => {
    const t = e?.$type || '';
    if (t.includes('images')) return 'תמונה';
    if (t.includes('video')) return 'וידאו';
    if (t.includes('external')) return 'קישור';
    if (t.includes('recordWithMedia')) return 'ציטוט + תמונה';
    if (t.includes('record')) return 'ציטוט פוסט';
    return null;
  };
  function connect() {
    const ws = new WebSocket(S.cursor ? `${JETSTREAM}&cursor=${S.cursor}` : JETSTREAM);
    S.ws = ws;
    emit('status', 'מתחבר...');
    ws.onopen = () => emit('status', 'מחובר');
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      S.cursor = m.time_us;
      const c = m.commit, r = c?.record;
      if (m.kind !== 'commit' || c.operation !== 'create' || !r?.text) return;
      handlePost({ platform: 'Bluesky', text: r.text, langs: r.langs || [], time: m.time_us / 1000,
                   reply: !!r.reply, media: embedType(r.embed) });
    };
    ws.onclose = () => { emit('status', 'מנותק'); if (S.running) setTimeout(connect, 2000); };
  }

  // ---------- Demo mode: simulated traffic, no network, no text ----------
  function simulate() {
    const langs = ['en', 'en', 'en', 'en', 'ja', 'pt', 'es', 'de', 'fr', 'ru', 'ar', 'he'];
    S.simTimer = setInterval(() => {
      for (let i = 0; i < 4; i++) {
        S.minute.push(Date.now());
        while (S.minute.length && Date.now() - S.minute[0] > 60_000) S.minute.shift();
        const lang = langs[Math.floor(Math.random() * langs.length)];
        const r = Math.random();
        const id = Math.random().toString(36).slice(2, 7);   // unique, so demo posts are not deduped
        const filler = Array.from({ length: 2 + Math.floor(Math.random() * 7) }, () => 'x'.repeat(1 + Math.floor(Math.random() * 8))).join(' ');
        const text = `demo ${id} ${filler}`;   // gray background only: hostile posts come from the archive
        handlePost({ platform: Math.random() < 0.15 ? 'Mastodon' : 'Bluesky', text, langs: [lang],
                     time: Date.now(), reply: Math.random() < 0.4,
                     media: Math.random() < 0.3 ? 'תמונה' : null });
      }
    }, 100);
    emit('status', 'הדגמה: תעבורה מדומה + ארכיון אמיתי');
  }

  // ---------- model ----------
  async function loadModel(onStatus) {
    if (S.model) return;
    onStatus?.('טוען מודל (בערך 100MB, פעם אחת)...');
    const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3');
    S.model = await pipeline('text-classification', 'Xenova/toxic-bert');
    onStatus?.('מודל פעיל (אנגלית בעיקר)');
  }
  async function toxicity(text) {
    const out = await S.model(text.slice(0, 512), { top_k: null });
    const pick = l => out.find(o => o.label === l)?.score ?? 0;
    return Math.max(pick('toxic'), pick('identity_hate'));
  }

  return {
    state: S,
    on(ev, fn) { (handlers[ev] ||= []).push(fn); },
    // sources: live (Bluesky + Mastodon), archive (research datasets), demo (simulated gray traffic)
    start({ demo = false, mastodon = true, archive = true, archiveEvery = 6 } = {}) {
      if (S.running) return;
      S.running = true;
      if (demo) simulate();
      else {
        connect();
        if (mastodon) startMastodon(handlePost, t => emit('mastodon', t));
      }
      if (archive) startArchive(archiveEvery).catch(err => emit('archive', 'הארכיון לא נטען: ' + err.message));
    },
    stop() {
      S.running = false;
      clearTimeout(S.archiveTimer);
      clearInterval(S.simTimer);
      S.ws?.close();
      stopMastodon();
    },
    loadModel,
    perMinute: () => S.minute.length,
  };
}

function fmtDuration(ms) {
  const s = Math.floor(ms / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(x => String(x).padStart(2, '0')).join(':');
}
