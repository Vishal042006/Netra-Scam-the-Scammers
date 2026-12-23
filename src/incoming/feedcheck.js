'use strict';
// Netra v4 — live threat-feed cross-check for incoming/spy messages.
// Organic data only: OpenPhish community feed fetched live (300 URLs),
// cached in memory 30 min; offline fallback = dated snapshot in
// data/feeds-cache.json, clearly labelled cached. Feed URLs are NEVER
// visited — string/domain matching only (passive intelligence).
const { extractIndicators, domainOf } = require('../valai/extract');
const { lookalike } = require('../valai/score');
const { loadCache } = require('../valai/feeds');

let memo = null; // {at, domains:Set, urls:Set, source, fetchedAt, cached, count}
const TTL_MS = 30 * 60 * 1000;

async function feedIndex({ fetchFn, now = Date.now(), live = true } = {}) {
  if (memo && now - memo.at < TTL_MS && !fetchFn) return memo;
  let urls = [], source = 'OpenPhish community feed (live)', cached = false;
  let fetchedAt = new Date(now).toISOString();
  if (live) {
    try {
      const doFetch = fetchFn || fetch;
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 8000);
      const r = await doFetch('https://openphish.com/feed.txt',
        { headers: { 'User-Agent': 'Netra-TNPolice-Hackathon/4.0 (passive research)' }, signal: ctl.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      urls = (await r.text()).split('\n').map((s) => s.trim()).filter((s) => /^https?:\/\//.test(s));
      if (!urls.length) throw new Error('empty feed');
    } catch { urls = []; }
  }
  if (!urls.length) {
    const cache = loadCache();
    if (cache?.indicators?.length) {
      urls = cache.indicators.map((i) => i.url);
      source = 'OpenPhish community feed (cached snapshot)';
      fetchedAt = cache.fetchedAt; cached = true;
    }
  }
  memo = { at: now, urls: new Set(urls.map((u) => u.toLowerCase())),
    domains: new Set(urls.map(domainOf)), source, fetchedAt, cached, count: urls.length };
  return memo;
}

// Check a message's links/domains against the feed + brand look-alike rules.
async function checkText(text, opts = {}) {
  const ind = extractIndicators(text || '');
  const idx = await feedIndex(opts);
  const matched = [];
  for (const u of ind.urls) {
    if (idx.urls.has(u.toLowerCase()) || idx.domains.has(domainOf(u)))
      matched.push({ value: u, domain: domainOf(u), why: 'Domain/URL listed in ' + idx.source });
  }
  for (const d of ind.domains) {
    if (idx.domains.has(d) && !matched.some((m) => m.domain === d))
      matched.push({ value: d, domain: d, why: 'Domain listed in ' + idx.source });
  }
  const lookalikes = ind.domains.map((d) => ({ domain: d, brand: lookalike(d) }))
    .filter((x) => x.brand)
    .map((x) => ({ ...x, why: `Brand look-alike domain (${x.brand}) — not the official site` }));
  return {
    feedListed: matched.length > 0, matched, lookalikes,
    domainsChecked: ind.domains,
    feed: { source: idx.source, fetchedAt: idx.fetchedAt, cached: idx.cached, indicatorCount: idx.count },
    note: 'Passive string match only — feed URLs never visited. Officer verifies before action.',
  };
}

module.exports = { feedIndex, checkText, _resetMemo: () => { memo = null; } };
