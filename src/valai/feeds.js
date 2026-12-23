'use strict';
// Real public threat feeds — passive consumption only. Valai never visits
// feed-listed (malicious) URLs; enrichment is DNS/metadata only.
//  - OpenPhish community feed: free, no key. https://openphish.com/feed.txt
//  - URLhaus (abuse.ch): file exports need a free Auth-Key since Oct 2026.
//    Set URLHAUS_AUTH_KEY to enable. https://auth.abuse.ch/
//  - PhishTank: verified-online CSV; set PHISHTANK_KEY (free) to enable,
//    anonymous access is rate-limited. https://www.phishtank.com/developer_info.php
// Fallback: data/feeds-cache.json — a dated snapshot of the real OpenPhish
// feed captured at build time, clearly labelled "cached".
const fs = require('fs');
const path = require('path');
const CACHE = path.join(__dirname, '..', '..', 'data', 'feeds-cache.json');

async function fetchText(url, headers = {}, timeoutMs = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Valai-TNPolice-Hackathon/1.0 (passive research)', ...headers }, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.text();
  } finally { clearTimeout(t); }
}
function parseOpenPhish(txt, limit) {
  return txt.split('\n').map((s) => s.trim()).filter((s) => /^https?:\/\//.test(s)).slice(0, limit)
    .map((url) => ({ url, source: 'OpenPhish community feed' }));
}
function parseUrlhaus(json, limit) {
  const urls = (json && json.urls) || [];
  return urls.slice(0, limit).map((u) => ({ url: u.url, source: 'URLhaus (abuse.ch)', threat: u.threat || '', tags: u.tags || [] }));
}
function parsePhishTank(csv, limit) {
  const lines = csv.split('\n').slice(1).filter(Boolean);
  return lines.slice(0, limit).map((l) => {
    const m = l.match(/,(https?:\/\/[^,]+),/);
    return m ? { url: m[1], source: 'PhishTank verified online' } : null;
  }).filter(Boolean);
}
function loadCache() {
  try { return JSON.parse(fs.readFileSync(CACHE, 'utf8')); } catch { return null; }
}
// Returns { indicators:[{url,source,fetchedAt}], feedStatus:[{name,status,detail}] }
async function getFeedIndicators({ limit = 60, live = true } = {}) {
  const fetchedAt = new Date().toISOString();
  const indicators = []; const feedStatus = [];
  if (live) {
    try {
      const txt = await fetchText('https://openphish.com/feed.txt');
      const items = parseOpenPhish(txt, limit);
      indicators.push(...items.map((i) => ({ ...i, fetchedAt })));
      feedStatus.push({ name: 'OpenPhish', status: 'live', detail: `${items.length} URLs fetched ${fetchedAt.slice(0, 10)}` });
    } catch (e) { feedStatus.push({ name: 'OpenPhish', status: 'unavailable', detail: String(e.message || e) }); }

    if (process.env.URLHAUS_AUTH_KEY) {
      try {
        const txt = await fetchText('https://urlhaus-api.abuse.ch/v1/urls/recent/', { 'Auth-Key': process.env.URLHAUS_AUTH_KEY });
        const items = parseUrlhaus(JSON.parse(txt), limit);
        indicators.push(...items.map((i) => ({ ...i, fetchedAt })));
        feedStatus.push({ name: 'URLhaus', status: 'live', detail: `${items.length} URLs` });
      } catch (e) { feedStatus.push({ name: 'URLhaus', status: 'unavailable', detail: String(e.message || e) }); }
    } else feedStatus.push({ name: 'URLhaus', status: 'needs-key', detail: 'Set URLHAUS_AUTH_KEY (free at auth.abuse.ch)' });

    if (process.env.PHISHTANK_KEY) {
      try {
        const txt = await fetchText(`https://data.phishtank.com/data/${process.env.PHISHTANK_KEY}/online-valid.csv`);
        const items = parsePhishTank(txt, limit);
        indicators.push(...items.map((i) => ({ ...i, fetchedAt })));
        feedStatus.push({ name: 'PhishTank', status: 'live', detail: `${items.length} URLs` });
      } catch (e) { feedStatus.push({ name: 'PhishTank', status: 'unavailable', detail: String(e.message || e) }); }
    } else feedStatus.push({ name: 'PhishTank', status: 'needs-key', detail: 'Set PHISHTANK_KEY (free); anonymous access rate-limited' });
  }
  if (!indicators.length) {
    const cache = loadCache();
    if (cache && cache.indicators && cache.indicators.length) {
      indicators.push(...cache.indicators.slice(0, limit).map((i) => ({ ...i, fetchedAt: cache.fetchedAt, cached: true })));
      feedStatus.push({ name: 'Cached snapshot', status: 'cached', detail: `Real OpenPhish snapshot captured ${String(cache.fetchedAt).slice(0, 10)} (feeds unreachable/no key)` });
    }
  }
  // dedupe by URL
  const seen = new Set();
  return { indicators: indicators.filter((i) => !seen.has(i.url) && seen.add(i.url)), feedStatus };
}
module.exports = { getFeedIndicators, parseOpenPhish, parseUrlhaus, parsePhishTank, loadCache };
