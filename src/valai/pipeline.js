'use strict';
// Supervisor pipeline: Ingest -> Extract -> Correlate -> Enrich (DNS/metadata
// ONLY; feed-listed/malicious URLs are never visited) -> Score -> Cluster ->
// Profile. Append-only audit log. Human officer decides enforcement.
const crypto = require('crypto');
const dns = require('dns').promises;
const { extractIndicators, domainOf } = require('./extract');
const { riskScore, classify } = require('./score');
const { clusterDomains, profileCluster, predictDomains } = require('./cluster');
const { WHITELIST, BLACKLIST } = require('./data');

const auditLog = [];
function audit(action, detail) {
  auditLog.push({ at: new Date().toISOString(), action, detail });
  if (auditLog.length > 500) auditLog.shift();
}
async function withTimeout(p, ms, fallback) {
  return Promise.race([p.catch(() => fallback), new Promise((r) => setTimeout(() => r(fallback), ms))]);
}
async function enrich(domain, urls, { liveDns = true } = {}) {
  const capturedAt = new Date().toISOString();
  const evidenceHash = crypto.createHash('sha256')
    .update(JSON.stringify({ domain, urls, capturedAt: capturedAt.slice(0, 10) })).digest('hex');
  const base = { capturedAt, evidenceHash, screenshot: 'placeholder — passive mode, URL not visited',
    dnsStatus: 'not-checked', ips: [], nameservers: [], registrar: null, domainAgeDays: null, hosting: null, designFingerprint: null };
  if (!liveDns) return base;
  const [ips, ns] = await Promise.all([
    withTimeout(dns.resolve4(domain), 2500, null),
    withTimeout(dns.resolveNs(domain), 2500, null),
  ]);
  if (ips && ips.length) { base.ips = ips.slice(0, 4); base.dnsStatus = 'resolves'; }
  else base.dnsStatus = 'nxdomain';
  if (ns && ns.length) base.nameservers = ns.map((s) => s.toLowerCase()).slice(0, 4);
  try { // Free RDAP (rdap.org bootstrap) — real registration date/registrar
    const r = await withTimeout(fetch('https://rdap.org/domain/'+encodeURIComponent(domain),{signal:AbortSignal.timeout(3500)}).then(x=>x.ok?x.json():null),4000,null);
    if(r){ const ev=(r.events||[]).find(e=>e.eventAction==='registration'); if(ev&&ev.eventDate) base.domainAgeDays=Math.max(0,Math.floor((Date.now()-Date.parse(ev.eventDate))/86400000));
      const reg=(r.entities||[]).find(e=>(e.roles||[]).includes('registrar')); base.registrar=reg&&reg.vcardArray&&reg.vcardArray[1]&&((reg.vcardArray[1].find(v=>v[0]==='fn')||[])[3])||null; base.rdap='live'; }
  } catch {}
  return base;
}

async function runPipeline(complaints, { liveDns = true, feedStatus = [] } = {}) {
  audit('ingest', `${complaints.length} complaints received`);
  const byDomain = new Map();
  const allIndicators = { upis: new Set(), phones: new Set(), telegram: new Set() };
  for (const c of complaints) {
    const ind = extractIndicators(c.text);
    ind.upis.forEach((u) => allIndicators.upis.add(u));
    ind.phones.forEach((p) => allIndicators.phones.add(p));
    ind.telegram.forEach((t) => allIndicators.telegram.add(t));
    for (const domain of ind.domains) {
      if (!byDomain.has(domain)) byDomain.set(domain, {
        domain, urls: [], texts: [], complaintIds: [], upis: new Set(), phones: new Set(),
        telegram: new Set(), hours: [], channels: [], sources: new Set(), fetchedAt: c.fetchedAt || null,
        cached: !!c.cached, wrapper: c.wrapper || 'officer-upload', amountTotal: 0, district: c.district || null, sightings: 0,
      });
      const r = byDomain.get(domain);
      ind.urls.filter((u) => domainOf(u) === domain).forEach((u) => { if (!r.urls.includes(u)) r.urls.push(u); });
      r.texts.push(c.text); r.sightings++; if (c.complaint_id) r.complaintIds.push(c.complaint_id);
      ind.upis.forEach((u) => r.upis.add(u)); ind.phones.forEach((p) => r.phones.add(p));
      ind.telegram.forEach((t) => r.telegram.add(t));
      if (c.hour != null) r.hours.push(c.hour);
      if (c.channel) r.channels.push(c.channel);
      if (c.source) r.sources.add(c.source);
      r.amountTotal += Number(c.amount) || 0;
    }
  }
  audit('extract', `${byDomain.size} unique domains, ${allIndicators.upis.size} UPI IDs, ${allIndicators.telegram.size} Telegram handles`);
  const records = [];
  // Enrich in small parallel batches (DNS only — safe metadata).
  const list = [...byDomain.values()];
  for (let i = 0; i < list.length; i += 12) {
    await Promise.all(list.slice(i, i + 12).map(async (r) => {
      r.enrichment = await enrich(r.domain, r.urls, { liveDns });
    }));
  }
  for (const r of list) {
    const text = r.texts.join(' ');
    const rec = {
      domain: r.domain, urls: r.urls, text: r.texts[0] || '', complaintIds: r.complaintIds,
      complaintCount: r.complaintIds.length, sightings: r.sightings, upis: [...r.upis], phones: [...r.phones], telegram: [...r.telegram],
      hours: r.hours, channel: r.channels[0] || null, amountTotal: r.amountTotal,
      source: [...r.sources].join('; ') || 'Officer-uploaded NCRP export',
      fetchedAt: r.fetchedAt, cached: r.cached, wrapper: r.wrapper,
      whitelisted: WHITELIST.has(r.domain), blacklisted: BLACKLIST.has(r.domain),
      feedListed: [...r.sources].find((s) => /openphish|urlhaus|phishtank/i.test(s)) || null,
      enrichment: r.enrichment, district: r.district || null, decision: null, remarks: '',
    };
    rec.fraudType = classify(text, r.domain);
    rec.risk = riskScore({ ...rec, text });
    records.push(rec);
  }
  records.sort((a, b) => b.risk.score - a.risk.score);
  audit('score', `${records.filter((r) => r.risk.score >= 45).length} high/critical domains`);
  const { clusters, clusterOf, edges } = clusterDomains(records);
  const byDom = Object.fromEntries(records.map((r) => [r.domain, r]));
  records.forEach((r) => { r.clusterId = clusterOf[r.domain] || null; });
  const profiles = clusters.map((c) => profileCluster(c, byDom));
  audit('cluster', `${clusters.length} infrastructure clusters found`);
  // District heat only from a district field actually supplied by an officer
  // upload. Threat-feed records have no district and are never assigned one.
  const heat = {};
  records.filter((r) => r.district && r.risk.score >= 25).forEach((r) => {
    heat[r.district] = heat[r.district] || { district: r.district, domains: 0, complaints: 0, maxRisk: 0 };
    heat[r.district].domains++; heat[r.district].complaints += r.complaintCount;
    heat[r.district].maxRisk = Math.max(heat[r.district].maxRisk, r.risk.score);
  });
  const predictive = records.filter((r) => r.risk.score >= 45).slice(0, 6)
    .map((r) => ({ from: r.domain, watchlist: predictDomains(r.domain, 18) }));
  return {
    generatedAt: new Date().toISOString(), feedStatus,
    stats: {
      inputs: complaints.length,
      complaints: complaints.filter((c) => c.complaint_id).length,
      indicators: records.reduce((a, r) => a + r.urls.length, 0),
      domains: records.length,
      critical: records.filter((r) => r.risk.level === 'Critical').length,
      high: records.filter((r) => r.risk.level === 'High').length,
      clusters: clusters.length, upis: allIndicators.upis.size,
      amountAtRisk: records.reduce((a, r) => a + r.amountTotal, 0),
    },
    records, clusters, profiles, edges, heat: Object.values(heat).sort((a, b) => b.complaints - a.complaints),
    predictive, audit: auditLog.slice(-60),
  };
}
// Victim Rescue verdict for a pasted message/link (Tamil + English).
function rescueVerdict(text, knownDomains = {}) {
  const ind = extractIndicators(text);
  const flagsText = text;
  const { paymentFlags } = require('./score');
  const flags = paymentFlags(flagsText);
  let score = Math.min(60, flags.reduce((a, f) => a + f.points, 0));
  const hits = ind.domains.map((d) => ({ domain: d, known: knownDomains[d] || null,
    whitelisted: WHITELIST.has(d), blacklisted: BLACKLIST.has(d) }));
  if (hits.some((h) => h.blacklisted)) score += 40;
  if (hits.some((h) => h.known && h.known.risk.score >= 45)) score += 35;
  if (hits.length && hits.every((h) => h.whitelisted)) score = Math.min(score, 5);
  score = Math.min(100, score);
  const verdict = score >= 45 ? 'danger' : score >= 20 ? 'suspicious' : 'likely-safe';
  return { verdict, score, indicators: ind, hits, flags };
}
module.exports = { runPipeline, rescueVerdict, audit, auditLog, enrich };
