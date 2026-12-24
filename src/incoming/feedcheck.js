'use strict';
// Netra v5 — live threat-feed cross-check for incoming/spy messages.
// Organic data only: TWO live feeds merged — OpenPhish community feed +
// URLhaus (abuse.ch) recent URLs — cached in memory 30 min; offline
// fallback = dated OpenPhish snapshot in data/feeds-cache.json, clearly
// labelled cached. Each match names its feed. Feed URLs are NEVER
// visited — string/domain matching only (passive intelligence).
const { extractIndicators, domainOf } = require('../valai/extract');
const { lookalike } = require('../valai/score');
const { loadCache } = require('../valai/feeds');

let memo = null; // {at, domains:Set, urls:Set, source, fetchedAt, cached, count}
const TTL_MS = 30 * 60 * 1000;

const FEEDS = [
  { name: 'OpenPhish community feed', url: 'https://openphish.com/feed.txt' },
  { name: 'URLhaus (abuse.ch) recent', url: 'https://urlhaus.abuse.ch/downloads/text_recent/' },
];

async function fetchFeed(feed, doFetch) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await doFetch(feed.url,
      { headers: { 'User-Agent': 'Netra-TNPolice-Hackathon/5.0 (passive research)' }, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const urls = (await r.text()).split('\n').map((x) => x.trim())
      .filter((x) => /^https?:\/\//.test(x));
    if (!urls.length) throw new Error('empty feed');
    return { name: feed.name, urls, ok: true };
  } catch { return { name: feed.name, urls: [], ok: false }; }
  finally { clearTimeout(t); }
}

async function feedIndex({ fetchFn, now = Date.now(), live = true } = {}) {
  if (memo && now - memo.at < TTL_MS && !fetchFn) return memo;
  let perFeed = [], cached = false;
  let fetchedAt = new Date(now).toISOString();
  if (live) {
    const doFetch = fetchFn || fetch;
    perFeed = await Promise.all(FEEDS.map((f) => fetchFeed(f, doFetch)));
    perFeed = perFeed.filter((f) => f.ok);
  }
  if (!perFeed.length) {
    const cache = loadCache();
    if (cache?.indicators?.length) {
      perFeed = [{ name: 'OpenPhish community feed (cached snapshot)',
        urls: cache.indicators.map((i) => i.url), ok: true }];
      fetchedAt = cache.fetchedAt; cached = true;
    }
  }
  const urlFeed = new Map(), domainFeed = new Map();
  for (const f of perFeed) for (const u of f.urls) {
    if (!urlFeed.has(u.toLowerCase())) urlFeed.set(u.toLowerCase(), f.name);
    const d = domainOf(u);
    if (d && !domainFeed.has(d)) domainFeed.set(d, f.name);
  }
  const names = perFeed.map((f) => f.name);
  memo = { at: now, urls: new Set(urlFeed.keys()), domains: new Set(domainFeed.keys()),
    urlFeed, domainFeed, feeds: names,
    source: names.join(' + ') + (cached ? '' : ' (live)'),
    fetchedAt, cached, count: urlFeed.size };
  return memo;
}

// Check a message's links/domains against the feed + brand look-alike rules.
async function checkText(text, opts = {}) {
  const ind = extractIndicators(text || '');
  const idx = await feedIndex(opts);
  const matched = [];
  for (const u of ind.urls) {
    if (idx.urls.has(u.toLowerCase()) || idx.domains.has(domainOf(u)))
      matched.push({ value: u, domain: domainOf(u),
        feed: idx.urlFeed?.get(u.toLowerCase()) || idx.domainFeed?.get(domainOf(u)) || idx.source,
        why: 'Domain/URL listed in ' + (idx.urlFeed?.get(u.toLowerCase()) || idx.domainFeed?.get(domainOf(u)) || idx.source) });
  }
  for (const d of ind.domains) {
    if (idx.domains.has(d) && !matched.some((m) => m.domain === d))
      matched.push({ value: d, domain: d, feed: idx.domainFeed?.get(d) || idx.source,
        why: 'Domain listed in ' + (idx.domainFeed?.get(d) || idx.source) });
  }
  const lookalikes = ind.domains.map((d) => ({ domain: d, brand: lookalike(d) }))
    .filter((x) => x.brand)
    .map((x) => ({ ...x, why: `Brand look-alike domain (${x.brand}) — not the official site` }));
  return {
    feedListed: matched.length > 0, matched, lookalikes,
    domainsChecked: ind.domains,
    feed: { source: idx.source, feeds: idx.feeds, fetchedAt: idx.fetchedAt, cached: idx.cached, indicatorCount: idx.count },
    note: 'Passive string match only — feed URLs never visited. Officer verifies before action.',
  };
}

module.exports = { feedIndex, checkText, FEEDS, _resetMemo: () => { memo = null; } };
