'use strict';
// Graph Agent + Suspect Pattern Profile.
// Clusters domains sharing infrastructure: IP, nameserver, hosting suffix,
// UPI ID, phone, Telegram handle, design fingerprint. Profiles link clusters
// by behaviour (script similarity, active hours, channel, money pattern) —
// never by face or any protected trait. Output is an investigative lead.
const HOSTING_SUFFIXES = ['pages.dev', 'vercel.app', 'netlify.app', 'github.io', 'godaddysites.com', 'amazonaws.com', 'web.app', 'firebaseapp.com', 'blogspot.com', 'weebly.com', 'wixsite.com', 'herokuapp.com', 'onrender.com', 'workers.dev', 'r2.dev', 'surge.sh', 'gitlab.io'];
function hostingSuffix(domain) {
  return HOSTING_SUFFIXES.find((s) => domain === s || domain.endsWith('.' + s)) || null;
}
function linkKeys(rec) {
  const keys = [];
  const e = rec.enrichment || {};
  (e.ips || []).forEach((ip) => keys.push({ k: 'ip:' + ip, why: 'shared IP ' + ip }));
  (e.nameservers || []).forEach((ns) => keys.push({ k: 'ns:' + ns, why: 'shared nameserver ' + ns }));
  const hs = hostingSuffix(rec.domain);
  if (hs) keys.push({ k: 'host:' + hs, why: 'same free-hosting platform ' + hs });
  (rec.upis || []).forEach((u) => keys.push({ k: 'upi:' + u, why: 'shared UPI ' + u }));
  (rec.phones || []).forEach((p) => keys.push({ k: 'phone:' + p, why: 'shared phone ' + p }));
  (rec.telegram || []).forEach((t) => keys.push({ k: 'tg:' + t, why: 'shared Telegram ' + t }));
  if (e.designFingerprint) keys.push({ k: 'design:' + e.designFingerprint, why: 'identical page design fingerprint' });
  return keys;
}
function clusterDomains(records) {
  const parent = new Map(records.map((r) => [r.domain, r.domain]));
  const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const edges = [];
  const byKey = new Map();
  for (const rec of records) for (const { k, why } of linkKeys(rec)) {
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(rec.domain);
  }
  for (const [k, domains] of byKey) {
    const uniq = [...new Set(domains)];
    // A shared free-hosting platform alone is weak evidence: only link via it
    // when the group is small (<=8) so we don't merge half the internet.
    if (k.startsWith('host:') && uniq.length > 8) continue;
    for (let i = 1; i < uniq.length; i++) {
      parent.set(find(uniq[0]), find(uniq[i]));
      edges.push({ a: uniq[0], b: uniq[i], why: linkKeys(records.find((r) => r.domain === uniq[0])).find((x) => x.k === k).why });
    }
  }
  const groups = new Map();
  for (const rec of records) {
    const root = find(rec.domain);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(rec);
  }
  const clusters = [...groups.values()]
    .filter((g) => g.length > 1)
    .map((g, i) => ({
      id: 'CL-' + (i + 1),
      domains: g.map((r) => r.domain),
      size: g.length,
      maxRisk: Math.max(...g.map((r) => r.risk.score)),
      totalComplaints: g.reduce((a, r) => a + (r.complaintCount || 0), 0),
      sharedUpi: [...new Set(g.flatMap((r) => r.upis || []))],
      sharedTelegram: [...new Set(g.flatMap((r) => r.telegram || []))],
      fraudTypes: [...new Set(g.map((r) => r.fraudType))],
      edges: edges.filter((e) => g.some((r) => r.domain === e.a) && g.some((r) => r.domain === e.b)),
    }))
    .sort((a, b) => b.maxRisk - a.maxRisk || b.size - a.size);
  clusters.forEach((c, i) => { c.id = 'CL-' + (i + 1); });
  const clusterOf = {};
  clusters.forEach((c) => c.domains.forEach((d) => { clusterOf[d] = c.id; }));
  return { clusters, clusterOf, edges };
}
// --- Suspect pattern profile ---
function scriptTokens(text) {
  return new Set(String(text || '').toLowerCase().replace(/https?:\/\/\S+/g, '').replace(/[^a-z0-9\u0b80-\u0bff ]/g, ' ')
    .split(/\s+/).filter((w) => w.length > 3));
}
function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0; for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}
function profileCluster(cluster, recordsByDomain) {
  const recs = cluster.domains.map((d) => recordsByDomain[d]).filter(Boolean);
  const hours = recs.flatMap((r) => r.hours || []);
  const channels = {};
  recs.forEach((r) => { if (r.channel) channels[r.channel] = (channels[r.channel] || 0) + 1; });
  const money = [...new Set(recs.flatMap((r) => (r.risk.paymentFlags || []).map((f) => f.label)))];
  const scripts = recs.map((r) => scriptTokens(r.text));
  let sim = 0, pairs = 0;
  for (let i = 0; i < scripts.length; i++) for (let j = i + 1; j < scripts.length; j++) { sim += jaccard(scripts[i], scripts[j]); pairs++; }
  return {
    clusterId: cluster.id,
    activeHours: hours.length ? `${Math.min(...hours)}:00–${Math.max(...hours)}:00` : 'unknown',
    mainChannel: Object.entries(channels).sort((a, b) => b[1] - a[1])[0]?.[0] || 'unknown',
    moneyPattern: money.slice(0, 4),
    scriptSimilarity: pairs ? Math.round(sim / pairs * 100) : 0,
    sharedUpi: cluster.sharedUpi, sharedTelegram: cluster.sharedTelegram,
    note: 'Behavioural lead only — officer confirmation required. No face/identity inference.',
  };
}
// --- Predictive patrol: likely next domains (typosquat / rotation forecast) ---
function predictDomains(domain, limit = 24) {
  const parts = domain.split('.');
  const tld = parts.slice(-1)[0];
  const sld = parts.length > 1 ? parts[parts.length - 2] : domain;
  const out = new Set();
  const swapTlds = ['in', 'com', 'online', 'site', 'xyz', 'top', 'live', 'click', 'pro', 'co'];
  swapTlds.forEach((t) => { if (t !== tld) out.add(`${sld}.${t}`); });
  ['-login', '-secure', '-verify', '-support', '-official', '-app', 'login-', 'secure-', 'my', 'get', 'try']
    .forEach((p) => out.add(p.startsWith('-') || p.endsWith('-') ? `${sld}${p}.${tld}`.replace('--', '-') : `${p}${sld}.${tld}`));
  // digit rotation: growwealth1 -> growwealth2 ... ; append year/number
  const m = sld.match(/^(.*?)(\d+)$/);
  if (m) for (let i = 1; i <= 5; i++) out.add(`${m[1]}${Number(m[2]) + i}.${tld}`);
  [1, 2, 24, 25, 26, 365].forEach((n) => out.add(`${sld}${n}.${tld}`));
  // common typos: drop a letter, double a letter, swap neighbours
  for (let i = 0; i < sld.length && out.size < limit + 10; i++) {
    out.add(sld.slice(0, i) + sld.slice(i + 1) + '.' + tld);
    out.add(sld.slice(0, i) + sld[i] + sld.slice(i) + '.' + tld);
    if (i < sld.length - 1) out.add(sld.slice(0, i) + sld[i + 1] + sld[i] + sld.slice(i + 2) + '.' + tld);
  }
  out.delete(domain);
  return [...out].filter((d) => /^[a-z0-9-]+\.[a-z]{2,}$/.test(d)).slice(0, limit);
}
module.exports = { clusterDomains, profileCluster, predictDomains, hostingSuffix, jaccard, scriptTokens };
