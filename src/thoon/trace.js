'use strict';
// Network trace + behaviour profile + exposure actions.
// Everything here is built ONLY from identifiers the suspect volunteered in
// conversation, officer uploads and published threat feeds. A shared
// identifier is an investigative lead, not proof of identity — the officer
// verifies before any freeze/takedown/enforcement step.
const { intelCoverage, detectTactics } = require('./intel');

const MONEY_TYPES = ['upi', 'bank_account_claim', 'crypto_wallet'];
const ACTION_FOR = {
  upi: 'Freeze / dispute request to the UPI PSP and beneficiary bank via 1930 / NCRP golden-hour route',
  bank_account_claim: 'Freeze request to the named bank with IFSC; check for mule-account pattern',
  ifsc_claim: 'Pair with account number for bank freeze request; identify branch',
  crypto_wallet: 'Wallet watchlist + exchange KYC request through lawful channel',
  phone: 'Chakshu / DoT report + CDR request through lawful channel; check SIM-registration pattern',
  handle: 'Platform preservation + takedown request (handle, timestamps, message IDs)',
  email: 'Preservation request to provider; check look-alike domain registration',
  url: 'Section 79(3)(b) takedown notice to host/registrar; preserve DNS/RDAP evidence',
  alias: 'Verify claimed identity against the real organisation via its official domain',
  hr_identity_claim: 'Verify with the impersonated company HR via official domain',
  company_claim: 'Verify company registration / official website; impersonation complaint if fake',
  impersonated_company: 'Notify the impersonated company; collect their denial in writing',
  claimed_location: 'Verify office/branch existence; local unit enquiry if corroborated',
  branch_claim: 'Verify branch with the bank/company through official channels',
  network_contact: 'Open linked case; officer-approved engagement to confirm role in network',
};

function normId(e) {
  let v = String(e.value || '').trim();
  if (e.type === 'url') { try { v = new URL(v.startsWith('http') ? v : 'https://' + v).hostname; } catch { /* keep */ } }
  if (e.type === 'phone') v = v.replace(/\D/g, '').slice(-10);
  return e.type + ':' + v.toLowerCase();
}

// Behaviour profile of one case: tactics, pressure, targeting, tempo.
// Behaviour/infrastructure only — never protected traits.
function behaviourProfile(c) {
  const suspectMsgs = (c.messages || []).filter((m) => m.from === 'scammer_sim');
  const text = suspectMsgs.map((m) => m.text).join('\n');
  const tactics = detectTactics(text);
  const tacticKeys = new Set(tactics.map((t) => t.key));
  let pressure = 0;
  if (tacticKeys.has('urgency')) pressure += 25;
  if (tacticKeys.has('secrecy')) pressure += 25;
  if (tacticKeys.has('authority_fear')) pressure += 20;
  if (tacticKeys.has('credential_ask')) pressure += 20;
  if (tacticKeys.has('fee_ladder')) pressure += 10;
  const hours = suspectMsgs.map((m) => new Date(m.t)).filter((d) => !isNaN(d))
    .map((d) => d.getUTCHours());
  const channels = [...new Set([c.platform, ...(c.extracted || [])
    .filter((e) => e.type === 'channel').map((e) => e.value)].filter(Boolean))];
  const coverage = intelCoverage(c.extracted || []);
  return {
    caseId: c.id, classification: c.classification || null, intent: c.intent || null,
    tactics, pressureScore: Math.min(100, pressure),
    suspectTurns: suspectMsgs.length,
    channelMigration: channels.length > 1 ? channels : null,
    activeHoursUtc: hours.length ? [...new Set(hours)].sort((a, b) => a - b) : [],
    intelCoverage: coverage.score, missingIntel: coverage.missing.map((m) => m.key),
    moneyNodes: (c.extracted || []).filter((e) => MONEY_TYPES.includes(e.type))
      .map((e) => ({ type: e.type, value: e.value })),
  };
}

// Full network trace across cases + patrol records: who/what connects to
// whom, which nodes are hubs (freeze/takedown priority), and the evidence
// behind every identifier.
function buildTrace(cases = [], records = []) {
  const nodes = new Map(); const edges = [];
  const node = (id, kind, label) => {
    if (!nodes.has(id)) nodes.set(id, { id, kind, label, cases: new Set(), sources: new Set(),
      evidence: [], firstSeen: null, lastSeen: null });
    return nodes.get(id);
  };
  const edge = (a, b, why) => { if (a && b && a !== b) edges.push({ a, b, why }); };

  for (const c of cases) {
    node('case:' + c.id, 'case', c.label || c.id).cases.add(c.id);
    const msgTime = Object.fromEntries((c.messages || []).map((m) => [m.id, m.t]));
    for (const e of c.extracted || []) {
      const id = normId(e); const n = node(id, e.type, String(e.value));
      n.cases.add(c.id); n.sources.add('conversation');
      const t = msgTime[e.sourceMessageId] || c.created || null;
      if (t && (!n.firstSeen || t < n.firstSeen)) n.firstSeen = t;
      if (t && (!n.lastSeen || t > n.lastSeen)) n.lastSeen = t;
      if (e.evidence && n.evidence.length < 3)
        n.evidence.push({ caseId: c.id, sourceMessageId: e.sourceMessageId || null,
          quote: String(e.evidence).slice(0, 200), classification: e.classification || 'observed' });
      edge('case:' + c.id, id, 'volunteered in conversation');
    }
    // Co-occurrence inside one case links identifiers into one operation.
    const ids = [...new Set((c.extracted || []).map(normId))];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++)
      edge(ids[i], ids[j], 'same operation (case ' + c.id + ')');
  }
  for (const r of records) {
    const dId = 'url:' + String(r.domain || '').toLowerCase();
    if (!r.domain) continue;
    const n = node(dId, 'url', r.domain); n.sources.add('threat-feed');
    (r.upis || []).forEach((u) => { const id = 'upi:' + String(u).toLowerCase();
      node(id, 'upi', u).sources.add('threat-feed'); edge(dId, id, 'patrol complaint'); });
    (r.phones || []).forEach((p) => { const id = 'phone:' + String(p).replace(/\D/g, '').slice(-10);
      node(id, 'phone', p).sources.add('threat-feed'); edge(dId, id, 'patrol complaint'); });
    (r.enrichment?.ips || []).forEach((ip) => { const id = 'ip:' + ip;
      node(id, 'ip', ip).sources.add('dns'); edge(dId, id, 'resolves to'); });
  }

  const degree = {};
  edges.forEach((e) => { degree[e.a] = (degree[e.a] || 0) + 1; degree[e.b] = (degree[e.b] || 0) + 1; });
  const nodeList = [...nodes.values()].map((n) => ({
    id: n.id, kind: n.kind, label: n.label, cases: [...n.cases], caseCount: n.cases.size,
    sources: [...n.sources], degree: degree[n.id] || 0,
    firstSeen: n.firstSeen, lastSeen: n.lastSeen, evidence: n.evidence,
    crossSource: n.sources.has('conversation') && (n.sources.has('threat-feed') || n.sources.has('dns')),
  })).sort((a, b) => b.caseCount - a.caseCount || b.degree - a.degree);

  const hubs = nodeList.filter((n) => n.kind !== 'case' && (n.caseCount > 1 || n.crossSource))
    .map((n) => ({ ...n, priority: n.caseCount > 1 && MONEY_TYPES.includes(n.kind) ? 'P1-freeze-hub'
      : n.crossSource ? 'P2-cross-source' : 'P3-repeat' }));

  const exposure = nodeList.filter((n) => ACTION_FOR[n.kind]).map((n) => ({
    identifier: n.label, type: n.kind, cases: n.caseCount, crossSource: n.crossSource,
    action: ACTION_FOR[n.kind],
    evidenceQuotes: n.evidence.map((e) => e.quote),
    note: 'Lead from volunteered/feed data — officer verification required before action',
  }));

  return {
    generatedAt: new Date().toISOString(),
    counts: { cases: cases.length, patrolRecords: records.length,
      nodes: nodeList.length, edges: edges.length, hubs: hubs.length,
      moneyNodes: nodeList.filter((n) => MONEY_TYPES.includes(n.kind)).length },
    nodes: nodeList.slice(0, 200), edges: edges.slice(0, 500), hubs, exposure,
    behaviour: cases.map(behaviourProfile),
    note: 'Trace built only from suspect-volunteered identifiers, officer uploads and published feeds. Shared identifier = lead, not proof of identity. Officer confirms before enforcement.',
  };
}

module.exports = { buildTrace, behaviourProfile, ACTION_FOR, MONEY_TYPES };
