// mastodon.js - polls public hashtag timelines on several Mastodon servers.
// Hashtag timelines are readable without login or token (the public timeline is not, on many servers).
export const MASTODON_SERVERS = ['mastodon.social', 'mastodon.online', 'mas.to'];
export const MASTODON_TAGS = [
  'antisemitism', 'antisemitic', 'antisemitismus', 'antisemitisme', 'antisemitismo',
  'jewish', 'jews', 'holocaust', 'holocaustdenial', 'zionism',
];

const POLL_MS = 60_000;
const sinceIds = {};
const seen = new Set();
let timer = null;

const stripHtml = html => {
  const d = document.createElement('div');
  d.innerHTML = html.replace(/<br\s*\/?>/gi, ' ').replace(/<\/p>/gi, ' ');
  return d.textContent.trim();
};

async function pollOnce(onPost, onStatus) {
  let ok = 0, fail = 0;
  for (const server of MASTODON_SERVERS) {
    for (const tag of MASTODON_TAGS) {
      const key = `${server}#${tag}`;
      const url = `https://${server}/api/v1/timelines/tag/${tag}?limit=40` +
        (sinceIds[key] ? `&since_id=${sinceIds[key]}` : '');
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(res.status);
        const statuses = await res.json();
        ok++;
        if (statuses.length) sinceIds[key] = statuses[0].id;
        for (const s of statuses.reverse()) {
          if (seen.has(s.uri)) continue; // same post federated to several servers
          seen.add(s.uri);
          // First poll returns older posts too: only keep the last 30 minutes.
          if (Date.now() - Date.parse(s.created_at) > 30 * 60_000) continue;
          onPost({
            platform: 'Mastodon',
            text: stripHtml(s.content),
            langs: s.language ? [s.language] : [],
            time: Date.parse(s.created_at),
            reply: !!s.in_reply_to_id,
            media: s.media_attachments?.length ? 'תמונה' : s.card ? 'קישור' : null,
          });
        }
      } catch {
        fail++;
      }
    }
  }
  onStatus?.(`Mastodon: ${ok} בקשות הצליחו${fail ? `, ${fail} נכשלו` : ''}`);
}

export function startMastodon(onPost, onStatus) {
  if (timer) return;
  pollOnce(onPost, onStatus);
  timer = setInterval(() => pollOnce(onPost, onStatus), POLL_MS);
}
export function stopMastodon() {
  clearInterval(timer);
  timer = null;
}
