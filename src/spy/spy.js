'use strict';
// Netra AI Spy — officer gives suspect phone/link, Netra investigates,
// then (after officer approval) auto-converses as an innocent victim and
// collects identity / payment / network intel for police.
const { extractAll } = require('../shared');
const { classify, safetyCheck } = require('../thoon/core');
const { agentReply, classifyIntent, VICTIM_PERSONAS } = require('../thoon/agent');
const { sendWhatsApp, sendTelegram } = require('./connectors');

// ---------- Target intake: phone / wa.me / t.me / url / @handle / free text ----------
function parseTarget(input) {
  const raw = String(input || '').trim();
  const out = { raw, kind: 'text', address: '', phone: '', handle: '', domain: '' };
  const wa = raw.match(/wa\.me\/(\d{10,15})/i) || raw.match(/api\.whatsapp\.com\/send\?phone=(\d{10,15})/i);
  const tg = raw.match(/t\.me\/([A-Za-z0-9_]{4,})/i);
  const url = raw.match(/https?:\/\/([^\s/]+)/i);
  const digits = raw.replace(/[^\d]/g, '');
  if (wa) { out.kind = 'whatsapp_link'; out.phone = wa[1]; out.address = wa[1]; }
  else if (tg) { out.kind = 'telegram_link'; out.handle = '@' + tg[1]; out.address = tg[1]; }
  else if (/^@?[A-Za-z0-9_]{4,}$/.test(raw) && !/^\d+$/.test(raw)) {
    out.kind = 'handle'; out.handle = raw.startsWith('@') ? raw : '@' + raw; out.address = out.handle.slice(1);
  } else if (url) { out.kind = 'url'; out.domain = url[1].toLowerCase().replace(/^www\./, ''); out.address = out.domain; }
  else if (digits.length >= 10 && digits.length <= 15 && /^\+?[\d\s-]+$/.test(raw)) {
    out.kind = 'phone';
    out.phone = digits.length === 10 ? '91' + digits : digits; // default India
    out.address = out.phone;
  } else if (url === null && /^[a-z0-9-]+\.[a-z]{2,}(\/\S*)?$/i.test(raw)) {
    out.kind = 'url'; out.domain = raw.split('/')[0].toLowerCase().replace(/^www\./, ''); out.address = out.domain;
  }
  return out;
}

// Investigation: extract identifiers from target+context, cross-match patrol
// records and earlier cases -> linked identifiers (lead, not proof).
function investigate(target, context, { records = [], cases = [] } = {}) {
  const text = [target.raw, context || ''].join(' ');
  // A 12-digit phone must not double-count as a bank account claim.
  const identifiers = extractAll(text, 'target-intake').identifiers
    .filter((i) => !(i.type === 'bank_account_claim' && target.phone &&
      String(i.value).replace(/\D/g, '') === target.phone));
  const seed = new Set(identifiers.map((i) => String(i.value).toLowerCase()));
  if (target.phone) { seed.add(target.phone); seed.add(target.phone.slice(-10)); }
  if (target.domain) seed.add(target.domain);
  if (target.handle) seed.add(target.handle.toLowerCase());
  const linked = [];
  for (const r of records) {
    const fields = [r.domain, ...(r.upis || []), ...(r.phones || []), ...(r.telegram || [])]
      .map((x) => String(x).toLowerCase());
    const hit = fields.filter((f) => seed.has(f) || seed.has(f.replace(/\D/g, '').slice(-10)));
    if (hit.length) linked.push({ source: 'patrol', domain: r.domain, fraudType: r.fraudType,
      risk: r.risk?.level, matched: hit, note: 'Seen in patrol/feed data — officer verification required' });
  }
  for (const c of cases) {
    const hit = (c.extracted || []).filter((e) => seed.has(String(e.value).toLowerCase()));
    if (hit.length) linked.push({ source: 'earlier-case', caseId: c.id, label: c.label,
      matched: hit.map((e) => e.type + ':' + e.value), note: 'Same identifier in earlier case — lead only' });
  }
  return { identifiers, linked, classification: classify(text), intent: classifyIntent(text),
    investigatedAt: new Date().toISOString() };
}

// Pick victim persona that fits the scam (student for internship, elder for KYC…)
function pickPersona(intent, personaId) {
  if (personaId) { const p = VICTIM_PERSONAS.find((x) => x.id === personaId); if (p) return p; }
  const map = { fake_internship: 'arun', job_task: 'arun', kyc_bank: 'lakshmi',
    digital_arrest: 'lakshmi', electricity: 'murugan', investment: 'murugan',
    crypto: 'priya', loan: 'ramesh', olx_army: 'ramesh', lottery_prize: 'murugan' };
  return VICTIM_PERSONAS.find((x) => x.id === map[intent]) || VICTIM_PERSONAS[0];
}

// First message the spy sends — innocent, context-aware, never accusatory.
function openingMessage(persona, intent, context) {
  const c = String(context || '').toLowerCase();
  if (intent === 'fake_internship' || /intern/.test(c))
    return `Sir, internship pathi message vandhuchu. Naan ${persona.city} la irundhu ${persona.name}, final year student. Details konjam sollunga sir, stipend evlo, work eppadi?`;
  if (intent === 'investment' || /invest|trading|profit/.test(c))
    return `Sir, investment pathi unga message paathen. Enaku indha trading laam puriyadhu, aana konjam savings iruku. Eppadi start pannanum nu slow va sollunga sir`;
  if (intent === 'job_task' || /job|part.?time|earn/.test(c))
    return `Hi sir, part time job pathi message vandhuchu. Daily evlo varum, enna work nu details sollunga pls`;
  if (intent === 'loan' || /loan/.test(c))
    return `Sir, loan pathi message vandhuchu. Enaku konjam urgent ah thevai. Interest evlo, eppadi apply pannanum nu sollunga sir`;
  return `Sir, unga message vandhuchu, enakku sariya puriyala. Konjam details sollunga sir, naan ${persona.city} la irundhu ${persona.name} pesuren`;
}

function newSpyCase({ target: targetInput, channel = 'whatsapp', context = '', personaId, origin = 'target' } = {}, ctx = {}) {
  const target = parseTarget(targetInput);
  if (!target.raw) throw new Error('Target phone/link required');
  if (channel === 'whatsapp' && !target.phone && target.kind !== 'text')
    throw new Error('WhatsApp spy needs a phone number or wa.me link');
  const investigation = investigate(target, context, ctx);
  const persona = pickPersona(investigation.intent, personaId);
  const id = 'spy-' + Date.now().toString(36) + Math.floor(Math.random() * 999);
  return {
    id, kind: 'spy', channel, target, context, origin,
    label: `Spy · ${channel} · ${target.phone || target.handle || target.domain || target.raw.slice(0, 30)}`,
    platform: channel === 'whatsapp' ? 'WhatsApp' : channel === 'telegram' ? 'Telegram' : channel === 'voice' ? 'Voice call' : 'Demo chat',
    handle: target.handle || target.phone || '',
    status: 'pending_approval', // officer MUST approve before any message is sent
    turn: 0, messages: [], extracted: [...investigation.identifiers],
    classification: investigation.classification, intent: investigation.intent,
    investigation, victimPersona: persona, askedGoals: [], emotion: null,
    opening: openingMessage(persona, investigation.intent, context),
    delivery: { mode: 'not_sent' }, created: new Date().toISOString(),
  };
}

async function deliver(spyCase, text, env = process.env, fetchFn) {
  if (spyCase.channel === 'whatsapp' && spyCase.target.phone)
    return sendWhatsApp(spyCase.target.phone, text, env, fetchFn);
  if (spyCase.channel === 'telegram' && spyCase.target.address)
    return sendTelegram(spyCase.target.address, text, env, fetchFn);
  return { sent: false, mode: 'demo', reason: 'Demo channel — message shown in spy console only' };
}

// Officer approves -> auto-engage. Incoming-first: if the scammer already
// messaged/called, Netra replies to THAT message; else it sends the opening.
async function approveSpy(spyCase, env = process.env, fetchFn) {
  spyCase.status = 'active';
  spyCase.autoEngage = true;
  spyCase.approvedAt = new Date().toISOString();
  if (!spyCase.messages.some((m) => m.from === 'honeypot_ai')) {
    const lastIncoming = [...spyCase.messages].reverse().find((m) => m.from === 'scammer_sim');
    if (lastIncoming) {
      const hp = await agentReply(spyCase, lastIncoming.text);
      spyCase.turn++; spyCase.intent = hp.intent; spyCase.engine = hp.engine; spyCase.coverage = hp.coverage; spyCase.tactics = hp.tactics; spyCase.phase = hp.phase;
      spyCase.delivery = await deliver(spyCase, hp.reply, env, fetchFn);
      spyCase.messages.push({ id: 'm' + Date.now(), from: 'honeypot_ai', text: hp.reply,
        goal: hp.goal, intent: hp.intent, engine: hp.engine, emotion: hp.emotion,
        delivery: spyCase.delivery.mode, t: new Date().toISOString() });
    } else {
      const s = safetyCheck(spyCase.opening);
      if (!s.safe) throw new Error('Opening blocked by safety guardrail');
      spyCase.delivery = await deliver(spyCase, spyCase.opening, env, fetchFn);
      spyCase.messages.push({ id: 'm' + Date.now(), from: 'honeypot_ai', text: spyCase.opening,
        goal: 'opening: build trust, invite details', delivery: spyCase.delivery.mode,
        t: new Date().toISOString() });
    }
  }
  return spyCase;
}

// Incoming scammer message -> extract intel -> autonomous Gemini-persona reply.
// Only when officer-approved & active; otherwise stored, NO reply sent.
async function handleIncoming(spyCase, text, { from = '', env = process.env, fetchFn } = {}) {
  const mid = 'm' + Date.now() + '-' + spyCase.turn;
  spyCase.messages.push({ id: mid, from: 'scammer_sim', text, via: spyCase.channel,
    sender: from, t: new Date().toISOString() });
  const ex = extractAll(text, mid).identifiers;
  ex.forEach((e) => { if (!spyCase.extracted.some((x) => x.type === e.type && x.value === e.value)) spyCase.extracted.push(e); });
  spyCase.classification = classify(spyCase.messages.map((x) => x.text).join(' '));
  if (spyCase.status !== 'active')
    return { replied: false, reason: 'Case ' + spyCase.status + ' — officer approval required, no reply sent', extracted: ex };
  const hp = await agentReply(spyCase, text);
  spyCase.turn++; spyCase.intent = hp.intent; spyCase.engine = hp.engine; spyCase.coverage = hp.coverage; spyCase.tactics = hp.tactics; spyCase.phase = hp.phase;
  const delivery = await deliver(spyCase, hp.reply, env, fetchFn);
  spyCase.messages.push({ id: mid + '-r', from: 'honeypot_ai', text: hp.reply, goal: hp.goal,
    intent: hp.intent, engine: hp.engine, emotion: hp.emotion, typingDelayMs: hp.typingDelayMs,
    delivery: delivery.mode, t: new Date().toISOString() });
  return { replied: true, reply: hp.reply, goal: hp.goal, intent: hp.intent,
    engine: hp.engine, delivery, extracted: ex };
}

module.exports = { parseTarget, investigate, pickPersona, openingMessage,
  newSpyCase, approveSpy, handleIncoming, deliver };
