'use strict';
// Netra v4 — money-trail / mule-network mapper.
// TN cases (2026): victim money hops through mule accounts bought for 4-6%
// commission, then converts to USDT/cash. Netra aggregates every payment
// identifier the spy/incoming/patrol layers collected, ranks freeze
// priority (repeat sightings across cases = likely mule hub), and extracts
// amounts mentioned so officers see scale. Leads only — officer confirms.

const PAY_TYPES = ['upi', 'bank_account_claim', 'bank_account', 'crypto_wallet'];

function amountsIn(text) {
  const out = [];
  for (const m of String(text || '').matchAll(/(?:₹|rs\.?|inr)\s*([\d,]{3,})/gi))
    out.push(Number(m[1].replace(/,/g, '')));
  for (const m of String(text || '').matchAll(/\b([\d,]{4,})\s*(?:rupees|rs)\b/gi))
    out.push(Number(m[1].replace(/,/g, '')));
  return out.filter((n) => n > 0);
}

function moneyTrail({ cases = [], records = [] } = {}) {
  const nodes = new Map();
  const touch = (type, value, caseId, label) => {
    const key = type + ':' + String(value).toLowerCase();
    if (!nodes.has(key)) nodes.set(key, { type, value, sightings: 0, cases: [], labels: [] });
    const n = nodes.get(key);
    if (caseId && !n.cases.includes(caseId)) { n.cases.push(caseId); n.sightings++; }
    if (label && !n.labels.includes(label)) n.labels.push(label);
    return n;
  };
  let totalMentioned = 0;
  for (const c of cases) {
    const text = (c.messages || []).map((m) => m.text).join(' ') + ' ' + (c.context || '');
    totalMentioned += amountsIn(text).reduce((a, b) => a + b, 0);
    for (const e of c.extracted || [])
      if (PAY_TYPES.includes(e.type)) touch(e.type, e.value, c.id, c.label);
    // phones/handles in same case = likely controllers of the payment nodes
    for (const e of c.extracted || [])
      if (['phone', 'handle'].includes(e.type)) touch(e.type, e.value, c.id, c.label);
  }
  for (const r of records)
    for (const u of r.upis || []) touch('upi', u, 'patrol:' + r.domain, r.domain);

  const ranked = [...nodes.values()].map((n) => {
    let freezeScore = 0; const reasons = [];
    if (PAY_TYPES.includes(n.type)) { freezeScore += 40; reasons.push('Payment destination'); }
    if (n.sightings > 1) { freezeScore += Math.min(40, (n.sightings - 1) * 20);
      reasons.push(`Seen in ${n.sightings} cases — possible mule hub`); }
    if (n.type === 'crypto_wallet') { freezeScore += 15; reasons.push('Crypto/USDT exit point'); }
    if (n.type === 'upi' && /\d{10}/.test(String(n.value))) { freezeScore += 5; reasons.push('Phone-linked UPI'); }
    return { ...n, freezeScore: Math.min(100, freezeScore), reasons,
      action: PAY_TYPES.includes(n.type)
        ? 'Freeze request candidate — officer verifies with bank/NCRP first'
        : 'Controller lead — link to payment nodes in same case' };
  }).sort((a, b) => b.freezeScore - a.freezeScore || b.sightings - a.sightings);

  return {
    generatedAt: new Date().toISOString(),
    totalAmountMentionedInr: totalMentioned,
    freezeCandidates: ranked.filter((n) => PAY_TYPES.includes(n.type)),
    controllers: ranked.filter((n) => !PAY_TYPES.includes(n.type)),
    counts: { paymentNodes: ranked.filter((n) => PAY_TYPES.includes(n.type)).length,
      repeatHubs: ranked.filter((n) => n.sightings > 1).length, cases: cases.length },
    note: 'Amounts are as mentioned in messages (claims, not verified loss). Shared identifier = lead, not proof. Officer confirms before freeze.',
  };
}

module.exports = { moneyTrail, amountsIn, PAY_TYPES };
