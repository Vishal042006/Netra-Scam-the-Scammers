'use strict';
// Intel checklist + tactic detection + language mirroring for the Netra spy.
// The agent's job is not "chat" — it is to fill this checklist, in priority
// order, while sounding like an ordinary person. Coverage is shown to the
// officer and drives the goal planner, so Netra always knows what it still
// needs and never re-asks for what it already has.

// Priority = enforcement value. Payment nodes can be frozen; identity and
// network expose the gang; script/timeline become evidence.
const INTEL_CHECKLIST = [
  { key: 'payment', label: 'Payment destination (UPI / bank / wallet)', weight: 25,
    types: ['upi', 'bank_account_claim', 'crypto_wallet'],
    ask: 'exactly where the money should go — UPI id or bank account, written in the message, and in whose name' },
  { key: 'identity', label: 'Claimed identity (name / company / designation)', weight: 15,
    types: ['alias', 'hr_identity_claim', 'company_claim', 'impersonated_company', 'designation_claim'],
    ask: 'their full name, company and designation — who exactly is speaking' },
  { key: 'contact', label: 'Callback contact (phone / handle / email)', weight: 15,
    types: ['phone', 'handle', 'email'],
    ask: 'a number or handle to call back on if the chat disconnects' },
  { key: 'link', label: 'Website / app / link used', weight: 12,
    types: ['url', 'app_claim'],
    ask: 'the official website or app link so it can be checked before deciding' },
  { key: 'network', label: 'Network (senior / manager / team member)', weight: 12,
    types: ['network_contact'],
    ask: 'who their senior or manager is, and whether that person can confirm on a call' },
  { key: 'amount', label: 'Amount demanded / promised', weight: 8,
    types: ['amount_demand', 'fee_demand', 'promised_stipend'],
    ask: 'the exact amount, what it is for, and whether it is refundable — in writing' },
  { key: 'location', label: 'Claimed location / branch / office', weight: 7,
    types: ['claimed_location', 'branch_claim'],
    ask: 'where their office or branch is, and whether it can be visited in person' },
  { key: 'script', label: 'Exact process / steps in writing', weight: 6,
    types: ['process_claim', 'deadline_claim', 'case_number_claim', 'employee_id_claim'],
    ask: 'the full step-by-step process in writing, so family can read and decide' },
];

function intelCoverage(extracted = []) {
  const types = new Set(extracted.map((e) => e.type));
  const items = INTEL_CHECKLIST.map((item) => ({
    key: item.key, label: item.label, weight: item.weight,
    captured: item.types.some((t) => types.has(t)),
    values: extracted.filter((e) => item.types.includes(e.type))
      .map((e) => ({ type: e.type, value: e.value })),
  }));
  const score = items.filter((i) => i.captured).reduce((s, i) => s + i.weight, 0);
  return {
    score, // 0-100
    captured: items.filter((i) => i.captured).map((i) => i.key),
    missing: items.filter((i) => !i.captured)
      .map((i) => ({ key: i.key, label: i.label, ask: INTEL_CHECKLIST.find((x) => x.key === i.key).ask })),
    items,
    identifierCount: extracted.length,
  };
}

// ---------- Tactic detection: what pressure is being applied right now ----------
const TACTICS = [
  ['credential_ask', /\botp\b|password|\bpin\b|cvv|screen share|anydesk|teamviewer|remote access/i,
    'Asks for OTP / password / screen-share'],
  ['apk_install', /\.apk\b|install (this|the|that) (app|file)|app (install|download) pann|download (this|the) app/i,
    'Pushes an app/APK install'],
  ['document_ask', /aadhaar|aadhar|pan card|photo (anup|send)|selfie|bank statement|passbook|document(s)? (anup|send|upload)/i,
    'Asks for identity documents / photo'],
  ['secrecy', /do ?n[o']t tell|dont tell|yaarukum solla|secret|confidential|family (kitta|ku) solla|disconnect pannaadha|do not disconnect/i,
    'Secrecy pressure — isolate from family'],
  ['urgency', /urgent|immediately|right now|last chance|today only|within \d+ ?(min|hour)|seekiram|ipove|account.*(block|freeze)|disconnect.*tonight/i,
    'Urgency / deadline pressure'],
  ['authority_fear', /cbi|police|arrest|court|jail|legal action|enforcement|customs officer|warrant/i,
    'Authority impersonation / fear'],
  ['greed_hook', /guaranteed|double|profit|prize|won|salary|stipend|free money|earn daily/i,
    'Greed hook — easy money promise'],
  ['mule_recruit', /rent.*account|account.*commission|unga account.*use|account kudunga|sim.*rent|rent.*sim/i,
    'Mule recruitment — renting bank account / SIM'],
  ['collect_qr', /collect request|scan.*qr|qr.*scan|approve.*request|upi.*request.*accept/i,
    'UPI collect-request / QR-scan trap'],
  ['video_call', /video call|camera on|face.*show|skype|zoom call/i,
    'Pushes a video call'],
  ['channel_migration', /telegram|whatsapp.*(vara|come|shift)|signal app| vera number/i,
    'Moves victim to another channel/number'],
  ['blackmail_threat', /blackmail|leak|viral|share your (photo|video)|upload.*video|expose you/i,
    'Blackmail / sextortion threat'],
  ['family_impersonation', /appa|amma|your son|your daughter|accident.*hospital|emergency.*send money/i,
    'Family-emergency impersonation (incl. voice-clone style)'],
  ['impersonated_brand', /customer care|helpline|official.*support|bank.*officer|government.*officer/i,
    'Impersonates bank / brand / government'],
  ['fee_ladder', /fee|deposit|charge|processing|security amount|refundable/i,
    'Fee ladder — small payment first'],
];
function detectTactics(text) {
  const t = String(text || '');
  return TACTICS.filter(([, re]) => re.test(t)).map(([key, , label]) => ({ key, label }));
}

// ---------- Language mirroring: reply in the register they use ----------
const TANGLISH = /\b(sir|anna|akka|konjam|seri|illa|iruku|pannunga|anupunga|kudunga|sollunga|enaku|unga|naan|neenga|aagum|varum|mudiyum|bayam|dhaan|romba|seekiram|aprom|paathu|ketutu|veetla|paiyan)\b/i;
const HINDI_MIX = /\b(bhai|karo|bhej|dunga|aapka|hai|nahi|jaldi|paisa|theek)\b/i;
function languageOf(text) {
  const t = String(text || '');
  if (/[\u0B80-\u0BFF]/.test(t)) return 'tamil-script';
  const tg = (t.match(new RegExp(TANGLISH.source, 'gi')) || []).length;
  const hi = (t.match(new RegExp(HINDI_MIX.source, 'gi')) || []).length;
  if (tg >= 2) return 'tanglish';
  if (hi >= 2) return 'hindi-mix';
  if (tg === 1) return 'tanglish-light';
  return 'english';
}

// Conversation phase: trust first, probe second, stall when pressured,
// close (collect written evidence) once the checklist is nearly full.
function phaseFor(state, coverage) {
  const turn = state.turn || 0;
  if (coverage.score >= 75) return 'close_collect_evidence';
  if (turn === 0) return 'hook_react';
  if (turn <= 2) return 'build_trust';
  if (coverage.score >= 45) return 'probe_network';
  return 'probe_core';
}

module.exports = { INTEL_CHECKLIST, intelCoverage, detectTactics, languageOf, phaseFor, TACTICS };
