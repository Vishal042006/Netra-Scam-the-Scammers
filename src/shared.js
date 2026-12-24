'use strict';
// Shared extraction + suspect profile layer used by BOTH Valai (patrol) and
// Thoon (honeypot). One identifier graph: what the public forwards, what the
// patrol maps, and what the honeypot extracts all land in the same profile.
const { extractIndicators } = require('./valai/extract');
const { extract } = require('./thoon/core');
const { extractInternship } = require('./thoon/internship');

// Unified extraction: Valai indicators (domains/upi/phone/telegram) +
// Thoon evidence-linked identifiers (bank/ifsc/handle/alias/location/...) +
// fake-internship fields (company/hr/fee/stipend).
function extractAll(text, sourceId = 'msg') {
  const ind = extractIndicators(text || '');
  const evidence = [...extract(text || '', sourceId), ...extractInternship(text || '', sourceId)];
  const seen = new Set(); const identifiers = [];
  for (const e of evidence) {
    const k = e.type + ':' + String(e.value).toLowerCase();
    if (!seen.has(k)) { seen.add(k); identifiers.push(e); }
  }
  return { indicators: ind, identifiers };
}

// Build one suspect/gang profile from Valai records+clusters and Thoon cases.
// Behaviour + infrastructure only — never face/caste/religion/protected traits.
// Shared indicator = investigative lead, not proof of same person.
function buildProfile({ records = [], clusters = [], cases = [] } = {}) {
  const nodes = new Map(); const edges = [];
  const add = (id, kind, label, source) => {
    if (!id) return;
    if (!nodes.has(id)) nodes.set(id, { id, kind, label: label || id, sources: new Set() });
    if (source) nodes.get(id).sources.add(source);
  };
  const link = (a, b, why) => { if (a && b && a !== b) edges.push({ a, b, why }); };

  for (const r of records) {
    add('domain:' + r.domain, 'domain', r.domain, 'valai');
    (r.upis || []).forEach((u) => { add('upi:' + u, 'upi', u, 'valai'); link('domain:' + r.domain, 'upi:' + u, 'complaint'); });
    (r.phones || []).forEach((p) => { add('phone:' + p, 'phone', p, 'valai'); link('domain:' + r.domain, 'phone:' + p, 'complaint'); });
    (r.telegram || []).forEach((t) => { add('handle:' + t, 'handle', t, 'valai'); link('domain:' + r.domain, 'handle:' + t, 'complaint'); });
    (r.enrichment?.ips || []).forEach((ip) => { add('ip:' + ip, 'ip', ip, 'valai'); link('domain:' + r.domain, 'ip:' + ip, 'dns'); });
  }
  for (const c of clusters) (c.domains || []).forEach((d) => add('domain:' + d, 'domain', d, 'valai-cluster'));

  const freezeList = new Set(); const scripts = new Set();
  for (const cs of cases) {
    add('case:' + cs.id, 'case', cs.label || cs.id, 'thoon');
    if (cs.classification) scripts.add(cs.classification);
    for (const e of cs.extracted || []) {
      const kind = e.type === 'url' ? 'domain' : e.type;
      let val = String(e.value);
      if (e.type === 'url') { try { val = new URL(val.startsWith('http') ? val : 'https://' + val).hostname; } catch { /* keep raw */ } }
      const id = kind + ':' + val.toLowerCase();
      add(id, kind, val, 'thoon');
      link('case:' + cs.id, id, 'honeypot-extracted');
      if (['upi', 'bank_account_claim', 'crypto_wallet'].includes(e.type)) freezeList.add(val);
    }
  }
  // Cross-links: same identifier seen by patrol AND honeypot = strong lead.
  const crossLinks = [...nodes.values()].filter((n) => n.sources.has('valai') && n.sources.has('thoon'))
    .map((n) => ({ id: n.id, kind: n.kind, label: n.label, note: 'Seen in patrol data AND honeypot extraction — officer verification required' }));

  return {
    generatedAt: new Date().toISOString(),
    nodes: [...nodes.values()].map((n) => ({ ...n, sources: [...n.sources] })),
    edges, crossLinks,
    freezeList: [...freezeList],
    scripts: [...scripts],
    counts: { nodes: nodes.size, edges: edges.length, crossLinks: crossLinks.length,
      domains: records.length, clusters: clusters.length, cases: cases.length },
    note: 'Behaviour/infrastructure profile only. Shared indicator is a lead, not proof. Officer confirms before any action.',
  };
}
module.exports = { extractAll, buildProfile };
