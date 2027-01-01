'use strict';
// Netra v7.0 — Evidence Vault: one paste -> a complaint-ready packet.
// Victims lose the golden hour writing the same facts three times (1930,
// bank dispute, cybercrime.gov.in). Evidence Vault extracts identifiers
// passively, defangs links, builds a timeline from citizen-stated facts,
// and drafts all three texts plus a SHA-256 evidence hash so the packet
// can be shown unchanged later. Nothing is submitted anywhere by Netra;
// the citizen/officer sends it. Citizen-stated figures stay labelled.
const crypto = require('crypto');
const { extractAll } = require('../shared');
const { detectTrends } = require('./trends');
const { defang } = require('./daily');

function evidencePacket(input = {}) {
  const text = String(input.text || '');
  const amount = Number(input.amountInr) > 0 ? Number(input.amountInr) : null;
  const when = input.transactionTime ? new Date(input.transactionTime) : null;
  const validWhen = when && !Number.isNaN(when.getTime()) ? when : null;
  const now = new Date();
  const hoursSince = validWhen ? Math.max(0, (now - validWhen) / 36e5) : null;
  const shared = extractAll(text, 'evidence-vault');
  const trends = detectTrends(text);
  const ids = shared.identifiers.map((i) => ({ type: i.type, value: i.value }));
  const goldenHour = hoursSince === null ? 'unknown — add the transaction time'
    : hoursSince <= 1 ? `INSIDE the golden hour (${Math.round(hoursSince * 60)} min ago) — call 1930 now`
    : hoursSince <= 24 ? `${hoursSince.toFixed(1)} hours ago — same-day freeze still possible, call 1930 and the bank now`
    : `${hoursSince.toFixed(1)} hours ago — still report; RBI 5-day reporting window matters for compensation`;
  const pattern = trends[0]?.label || 'Suspected payment fraud (pattern not auto-matched)';
  const idLines = ids.length ? ids.map((i) => `- ${i.type}: ${i.value}`).join('\n') : '- (no identifiers extracted — add UPI ID / number / link manually)';
  const facts = [
    amount ? `Amount: Rs ${amount.toLocaleString('en-IN')} (citizen-stated, unverified)` : 'Amount: not stated',
    validWhen ? `Transaction time: ${validWhen.toISOString()} (citizen-stated)` : 'Transaction time: not stated',
    `Pattern: ${pattern}`,
    `Golden-hour status: ${goldenHour}`,
  ];
  const bankDraft = [
    'To: The Branch Manager / Fraud Desk, [your bank]',
    'Subject: Request to freeze / recall fraudulent transaction and register dispute',
    '',
    'Respected Sir/Madam,',
    `I was induced by fraud to make a payment${amount ? ` of Rs ${amount.toLocaleString('en-IN')}` : ''}${validWhen ? ` on ${validWhen.toLocaleString('en-IN')}` : ''}. This was not a genuine purchase/service. I request you to (1) immediately attempt recall/freeze with the beneficiary bank, (2) register my dispute, and (3) share the dispute/reference number.`,
    'Suspect identifiers from the message I received:',
    idLines,
    'I have also reported / will report on 1930 and cybercrime.gov.in. Please confirm the action taken in writing.',
    'Regards, [Your name, account last 4 digits, registered mobile]',
  ].join('\n');
  const ncrpDraft = [
    `Category: Financial fraud — ${pattern}`,
    ...facts,
    'Suspect identifiers:',
    idLines,
    'Message received (links defanged for safety):',
    defang(text.slice(0, 1500)) || '(paste the original message here)',
    'Evidence attached by citizen: screenshots, transaction reference/UTR, bank statement entry, call log.',
  ].join('\n');
  const call1930Script = `I lost${amount ? ` Rs ${amount.toLocaleString('en-IN')}` : ' money'} to fraud${validWhen ? ` at ${validWhen.toLocaleString('en-IN')}` : ''}. Please freeze the beneficiary account. Suspect details: ${ids.map((i) => `${i.type} ${i.value}`).join(', ') || 'in my message screenshots'}. My bank is [bank], transaction reference is [UTR].`;
  const packet = {
    generatedAt: now.toISOString(), pattern, facts, identifiers: ids,
    goldenHour, hoursSinceLoss: hoursSince === null ? null : Math.round(hoursSince * 10) / 10,
    drafts: { call1930Script, bankDispute: bankDraft, ncrpComplaint: ncrpDraft },
    checklist: [
      'Call 1930 with the script above; note the acknowledgement number.',
      'Send the bank dispute draft through the bank app/email/branch; keep the reference number.',
      'File on cybercrime.gov.in with the NCRP draft; upload screenshots + UTR.',
      'Do not pay any "recovery agent" — official routes are free.',
      'Keep this packet unchanged; its hash below proves what you recorded and when.',
    ],
    note: 'Drafts only — Netra submits nothing. Citizen-stated amount/time are unverified; bank/officer verifies.',
  };
  packet.sha256 = crypto.createHash('sha256').update(JSON.stringify({ ...packet, sha256: undefined })).digest('hex');
  return packet;
}

module.exports = { evidencePacket };
