'use strict';
// Netra v6.0 — golden-hour freeze packet + mule-network signals.
// Why: TN Dec-2026 cases (ED Rs400cr crypto network; Krishnagiri mule
// arrests) show victim money split across mule accounts bought for 4-6%
// commission, then layered to USDT/cash. Recovery depends on speed: the
// first hours ("golden hour") decide whether a 1930/NCRP freeze lands
// before the money hops. Netra therefore turns collected identifiers into
// an officer-ready, ranked freeze packet — script, fields, evidence hash.
// Netra never contacts a bank or suspect; the officer approves and calls.
const crypto = require('crypto');
const { moneyTrail, amountsIn } = require('./moneytrail');

// Structured mule-network signals from message text (Dec-2026 TN pattern:
// commission %, account kits with SIM/net-banking/passbook, split-and-layer
// instructions, USDT exit). Evidence quotes kept short for the officer.
function muleSignals(text) {
  const t = String(text || '');
  const commissions = [...t.matchAll(/(\d+(?:\.\d+)?)\s*%\s*(commission|cut|share)?/gi)]
    .map((m) => Number(m[1])).filter((n) => n > 0 && n <= 50);
  const kitItems = [
    ['SIM card', /\bsim( card)?\b/i], ['net-banking credentials', /net ?banking|internet banking|login (id|password|credentials)/i],
    ['passbook', /passbook/i], ['ATM/debit card', /atm card|debit card/i],
    ['cheque book', /cheque ?book|signed cheque/i], ['account kit', /account kit/i],
    ['email ID', /email id.*(give|share|kit)|kit.*email/i],
  ].filter(([, re]) => re.test(t)).map(([label]) => label);
  const layering = [
    ['split into smaller amounts', /split.*(small|amount|account)|small(er)? amounts/i],
    ['move through multiple accounts', /multiple accounts|account to account|hop|layer/i],
    ['convert to USDT/crypto', /usdt|convert.*crypto|binance/i],
    ['cash withdrawal', /withdraw.*cash|cash.*withdraw/i],
    ['proprietorship/current account', /proprietorship|current account|firm account/i],
  ].filter(([, re]) => re.test(t)).map(([label]) => label);
  const score = Math.min(100,
    (commissions.length ? 30 : 0) + Math.min(30, kitItems.length * 10) +
    Math.min(40, layering.length * 15));
  return {
    commissionsPct: [...new Set(commissions)], kitItems, layering, score,
    isMuleNetwork: score >= 40,
    note: score >= 40
      ? 'Matches the TN mule-network pattern (commission + account kit / layering). Treat linked payment nodes as freeze-priority leads; officer verifies.'
      : 'No strong mule-network pattern in this text.',
  };
}

function urgencyTier(node, signals) {
  if (node.sightings > 1 || node.freezeScore >= 85) return { tier: 'P0 — freeze first', why: 'Repeat hub across cases: likely mule account still receiving victim money.' };
  if (node.type === 'crypto_wallet') return { tier: 'P1 — exit point', why: 'Crypto/USDT exit: freeze request must race conversion; preserve wallet + exchange details.' };
  if (signals?.isMuleNetwork) return { tier: 'P1 — mule pattern', why: 'Case text shows commission/kit/layering signals: account may be rented, act before it is emptied.' };
  return { tier: 'P2 — verify and queue', why: 'Single sighting: officer verifies with bank/NCRP before freeze request.' };
}

// Build the packet from the same cases/records the money trail uses.
function freezePacket({ cases = [], records = [], now = new Date() } = {}) {
  const trail = moneyTrail({ cases, records });
  const caseText = cases.map((c) => (c.messages || []).map((m) => m.text).join(' ') + ' ' + (c.context || '')).join('\n');
  const signals = muleSignals(caseText);
  const queue = trail.freezeCandidates.map((n, i) => ({
    order: i + 1, type: n.type, value: n.value, freezeScore: n.freezeScore,
    sightings: n.sightings, cases: n.cases, reasons: n.reasons,
    ...urgencyTier(n, signals),
  }));
  const packet = {
    title: 'Netra golden-hour freeze packet (officer approval required)',
    generatedAt: now.toISOString(),
    goldenHourNote: 'Call 1930 immediately if money moved recently — freeze chances fall sharply after the first hours as funds hop between mule accounts. Also file at cybercrime.gov.in and report the number on Chakshu (sancharsaathi.gov.in).',
    totalAmountMentionedInr: trail.totalAmountMentionedInr,
    amountsMentionedInr: amountsIn(caseText).slice(0, 20),
    muleSignals: signals,
    freezeQueue: queue,
    controllers: trail.controllers.map((n) => ({ type: n.type, value: n.value, sightings: n.sightings, cases: n.cases })),
    callScript1930: [
      'State: cyber financial fraud, money transferred to suspect account(s) listed below, requesting immediate freeze / hold under NCRP.',
      'Give: victim account, transaction date-time, amount, UTR/reference, beneficiary UPI/account exactly as listed in the freeze queue (P0 first).',
      'Ask for: acknowledgement/complaint number, freeze status per account, and the nodal officer contact for follow-up.',
      'Record the acknowledgement number back into the case file before closing.',
    ],
    ncrpFieldsChecklist: [
      'Victim name, mobile, bank + account (last 4 only in packet), transaction UTRs',
      'Beneficiary UPI/account/wallet per freeze-queue order, with sighting case IDs',
      'Screenshots + message exports with timestamps; SHA-256 of this packet attached',
      'Suspect phone/handle (controller leads) and claimed identity from intel checklist',
    ],
    safety: 'Leads only — shared identifier is not proof. Officer verifies ownership and lawful authority before any freeze request. Netra does not contact banks, suspects or victims, and never moves money or OTPs.',
  };
  packet.sha256 = crypto.createHash('sha256')
    .update(JSON.stringify({ ...packet, generatedAt: undefined })).digest('hex');
  return packet;
}

function freezePacketText(packet) {
  const lines = [
    packet.title, `Generated: ${packet.generatedAt}`, `SHA-256: ${packet.sha256}`, '',
    packet.goldenHourNote, '',
    `Amounts mentioned in messages (claims, not verified loss): Rs ${packet.totalAmountMentionedInr.toLocaleString('en-IN')}`,
    `Mule-network signals: score ${packet.muleSignals.score}/100; commissions ${packet.muleSignals.commissionsPct.join(', ') || 'none'}%; kit: ${packet.muleSignals.kitItems.join(', ') || 'none'}; layering: ${packet.muleSignals.layering.join(', ') || 'none'}`, '',
    'FREEZE QUEUE (officer verifies before request):',
    ...(packet.freezeQueue.length
      ? packet.freezeQueue.map((q) => `${q.order}. [${q.tier}] ${q.type}: ${q.value} — priority ${q.freezeScore}, seen in ${q.sightings} case(s). ${q.why} Reasons: ${q.reasons.join('; ')}`)
      : ['(No payment identifiers collected yet — engage/report first, then regenerate.)']),
    '', 'CONTROLLER LEADS:',
    ...(packet.controllers.length
      ? packet.controllers.map((c) => `- ${c.type}: ${c.value} (${c.sightings} case(s))`)
      : ['(none yet)']),
    '', '1930 CALL SCRIPT:', ...packet.callScript1930.map((s, i) => `${i + 1}. ${s}`),
    '', 'NCRP FIELDS CHECKLIST:', ...packet.ncrpFieldsChecklist.map((s) => `- [ ] ${s}`),
    '', packet.safety,
  ];
  return lines.join('\n');
}

module.exports = { muleSignals, freezePacket, freezePacketText, urgencyTier };
