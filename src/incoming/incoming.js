'use strict';
// Netra v3 — incoming-first. No number input needed: a scammer message/call
// comes TO Netra (WhatsApp/Telegram webhook, public forward, voice demo),
// Netra auto-creates a case, extracts intel, and — once an officer approves
// (or pre-authorises auto-engage for test numbers) — replies by itself as an
// innocent victim and keeps collecting details.
const { extractAll } = require('../shared');
const { classify } = require('../thoon/core');
const { classifyIntent } = require('../thoon/agent');
const { spamScore } = require('../thoon/spam');
const { newSpyCase, approveSpy, handleIncoming } = require('../spy/spy');
const { detectTrends } = require('./trends');

// ---------- Scam-script classification (message + call transcripts) ----------
const SCRIPT_MARKERS = [
  ['authority_impersonation', /cbi|police|inspector|enforcement directorate|customs officer|court|arrest/i, 'Claims to be police / CBI / court'],
  ['secrecy_pressure', /do not (tell|disconnect)|dont tell|yaarukum sollaadha|secret|confidential/i, 'Tells victim not to tell anyone / not to disconnect'],
  ['urgency_pressure', /urgent|immediately|right now|today only|last chance|within \d+ (minutes|hours)|account.*block/i, 'Urgency / fear pressure'],
  ['credential_ask', /\botp\b|password|\bpin\b|cvv|screen share|anydesk|teamviewer/i, 'Asks OTP / password / screen-share'],
  ['money_ask', /pay|deposit|fee|transfer|security amount|processing charge/i, 'Asks for money / fee / deposit'],
  ['guaranteed_return', /guaranteed|double|30%|daily (salary|income|3000)|profit/i, 'Guaranteed profit / easy income promise'],
  ['identity_claim', /i am|myself|name is|from (tcs|infosys|zoho|bank|hr)/i, 'Claims a name / company identity'],
  ['link_push', /https?:\/\/|www\.|\.xyz|\.top|\.online|click/i, 'Pushes a link'],
];
const SCRIPT_LABELS = {
  digital_arrest: 'Digital arrest script', kyc_bank: 'KYC / bank-block script',
  fake_internship: 'Fake internship / HR fee script', job_task: 'Fake job / task script',
  investment: 'Investment / guaranteed-profit script', crypto: 'Crypto doubling script',
  loan: 'Instant-loan fee script', lottery_prize: 'Lottery / prize-fee script',
  courier: 'Courier / parcel-held script', electricity: 'Electricity disconnect script',
  olx_army: 'OLX / QR-code script', romance: 'Romance / gift-customs script',
  refund_support: 'Refund / customer-care script', charity: 'Charity donation script',
  exam_admission: 'Admission / exam-leak script', unknown: 'Unknown script — collect more',
};
function classifyScamScript(text) {
  const t = String(text || '');
  const intent = classifyIntent(t);
  const markers = SCRIPT_MARKERS.filter(([, re]) => re.test(t))
    .map(([key, , label]) => ({ key, label }));
  const confidence = Math.min(0.97,
    (intent === 'unknown' ? 0.25 : 0.55) + markers.length * 0.09);
  const trends = detectTrends(t);
  return { intent, classification: classify(t),
    script: trends.length && intent === 'unknown' ? trends[0].label : (SCRIPT_LABELS[intent] || SCRIPT_LABELS.unknown),
    confidence: Math.round(Math.min(0.97, confidence + trends.length * 0.05) * 100) / 100, markers, trends };
}

// ---------- Incoming risk verdict (public forward + queue triage) ----------
function incomingRisk(text, identifiers) {
  const t = String(text || '');
  const ids = identifiers || extractAll(t, 'incoming-risk').identifiers;
  const types = new Set(ids.map((i) => i.type));
  const script = classifyScamScript(t);
  let score = 0; const reasons = [];
  const add = (n, why) => { score += n; reasons.push(why); };
  if (script.intent !== 'unknown') add(25, 'Known scam script: ' + script.script);
  if (types.has('upi') || types.has('bank_account_claim')) add(25, 'Payment account (UPI/bank) in message');
  if (types.has('url')) add(15, 'External link in message');
  if (/otp|password|pin|cvv|screen share/i.test(t)) add(25, 'Asks OTP/password/screen-share');
  if (/urgent|immediately|block|arrest|last chance|today only/i.test(t)) add(15, 'Urgency/fear pressure');
  if (/fee|deposit|pay|transfer/i.test(t) && (types.has('upi') || types.has('url'))) add(15, 'Fee/payment demand with link or UPI');
  for (const tr of script.trends || []) add(tr.points, '2026 trend: ' + tr.label);
  // Real ML signal (NB trained on organic UCI SMS Spam, CC BY 4.0): capped
  // contribution, English-SMS only, never the sole reason for a verdict.
  const spam = spamScore(t);
  if (spam.spamProbability >= 0.9) add(15, 'Spam model (trained on public labelled SMS): ' + Math.round(spam.spamProbability * 100) + '% spam-like');
  else if (spam.spamProbability >= 0.7) add(8, 'Spam model: ' + Math.round(spam.spamProbability * 100) + '% spam-like');
  score = Math.min(100, score);
  const verdict = score >= 45 ? 'danger' : score >= 20 ? 'suspicious' : 'likely-safe';
  const verdictText = verdict === 'danger'
    ? '🔴 NOT SAFE — this looks like a scam. Do not click or pay. An officer can deploy Netra to collect the gang’s details.'
    : verdict === 'suspicious'
      ? '🟠 Suspicious — be careful. Do not send money or an OTP; an officer will check it.'
      : '🟢 No major danger detected — but never send an OTP or money to anyone.';
  return { score, verdict, verdictText, reasons, script, spam, trends: script.trends || [],
    trendAdvice: (script.trends || []).map((x) => x.advice) };
}

function autoEngageEnabled(env = process.env) {
  return env.NETRA_AUTO_ENGAGE === '1';
}

// ---------- Case creation from an incoming message ----------
function targetFromForward(text) {
  const ids = extractAll(text, 'forward-target').identifiers;
  const phone = ids.find((i) => i.type === 'phone');
  const handle = ids.find((i) => i.type === 'handle');
  const url = ids.find((i) => i.type === 'url');
  return (phone && phone.value) || (handle && handle.value) || (url && url.value) || '';
}

function createIncomingCase(msg, ctx = {}) {
  const source = msg.source || 'webhook'; // webhook | public_forward | simulate | voice_call
  let channel = msg.channel || 'demo';
  let target = msg.from || '';
  if (source === 'public_forward') {
    // Reporter is NOT the suspect: engage target comes from the forwarded
    // message itself (scammer phone/handle/link), never the reporter.
    target = targetFromForward(msg.text || '');
    if (channel === 'whatsapp' && !/^\d{10,15}$/.test(String(target).replace(/\D/g, ''))) channel = 'demo';
    if (!target) target = 'forwarded-message';
  }
  if (!target) target = 'unknown-sender';
  if (channel === 'whatsapp' && !/\d{10,}/.test(String(target).replace(/\D/g, ''))) channel = 'demo';
  const c = newSpyCase({ target: String(target), channel, context: msg.text || '',
    personaId: msg.personaId, origin: source }, ctx);
  c.origin = source;
  c.senderName = msg.name || '';
  c.reporter = source === 'public_forward' ? (msg.reporter || 'public') : '';
  c.seenMessageIds = [];
  c.incomingRisk = incomingRisk(msg.text || '', c.extracted);
  c.script = c.incomingRisk.script;
  c.label = `${source === 'public_forward' ? '📥 Forward' : '📥 Incoming'} · ${channel} · ` +
    `${c.target.phone || c.target.handle || c.target.domain || String(target).slice(0, 30)}`;
  return c;
}

function findCase(store, msg) {
  return Object.values(store).find((x) => x.channel === (msg.channel || x.channel) &&
    msg.from && (x.target.phone === msg.from || x.target.address === msg.from));
}

// Route one incoming message: auto-case -> store+extract -> reply only if
// active (officer approved) or auto-engage pre-authorised. Duplicate webhook
// deliveries (Meta retries) are ignored by messageId.
async function routeIncoming(store, msg, ctx = {}, opts = {}) {
  let c = findCase(store, msg);
  let created = false;
  if (!c) { c = createIncomingCase(msg, ctx); store[c.id] = c; created = true; }
  if (msg.messageId && (c.seenMessageIds || []).includes(msg.messageId)) {
    return { case: c, created, duplicate: true, replied: false, reason: 'Duplicate webhook delivery ignored' };
  }
  if (msg.messageId) (c.seenMessageIds = c.seenMessageIds || []).push(msg.messageId);
  const r = await handleIncoming(c, msg.text || '', { from: msg.from || '', env: opts.env, fetchFn: opts.fetchFn });
  c.incomingRisk = incomingRisk(c.messages.map((m) => m.text).join(' '), c.extracted);
  c.script = c.incomingRisk.script;
  const preAuthorised = opts.autoEngage ?? autoEngageEnabled(opts.env || process.env);
  if (!r.replied && preAuthorised && c.status === 'pending_approval') {
    await approveSpy(c, opts.env, opts.fetchFn); // replies to the incoming message
    const last = [...c.messages].reverse().find((m) => m.from === 'honeypot_ai');
    return { case: c, created, duplicate: false, replied: true, autoEngaged: true,
      reply: last && last.text, extracted: r.extracted };
  }
  return { case: c, created, duplicate: false, replied: r.replied, reply: r.reply,
    reason: r.reason, extracted: r.extracted };
}

// Public forward intake: a citizen forwards a message; Netra returns a verdict and prepares a case.
async function publicForward(store, body = {}, ctx = {}, opts = {}) {
  const text = String(body.text || '').trim();
  if (!text) throw new Error('Forwarded message text is required');
  const msg = { channel: body.channel || 'whatsapp', from: '', text,
    source: 'public_forward', reporter: body.reporter || 'public', personaId: body.personaId };
  // Reuse an existing case for the same scammer identifier if present.
  const target = targetFromForward(text);
  const existing = target && Object.values(store).find((x) =>
    x.target.phone === String(target).replace(/\D/g, '') || x.target.address === target);
  let result;
  if (existing) {
    const r = await handleIncoming(existing, text, { from: 'public-forward', env: opts.env, fetchFn: opts.fetchFn });
    existing.incomingRisk = incomingRisk(existing.messages.map((m) => m.text).join(' '), existing.extracted);
    existing.script = existing.incomingRisk.script;
    result = { case: existing, created: false, replied: r.replied, extracted: r.extracted };
  } else {
    result = await routeIncoming(store, msg, ctx, { ...opts, autoEngage: false }); // officer decides
  }
  const risk = result.case.incomingRisk;
  return { ...result, verdict: risk.verdict, score: risk.score,
    verdictText: risk.verdictText, reasons: risk.reasons, script: risk.script,
    trends: risk.trends || [], trendAdvice: risk.trendAdvice || [],
    nextStep: 'After officer approval, Netra will engage the scammer and collect full details. If you sent money, call 1930 immediately.' };
}

module.exports = { classifyScamScript, incomingRisk, autoEngageEnabled,
  targetFromForward, createIncomingCase, routeIncoming, publicForward, SCRIPT_LABELS };
