'use strict';
// Netra outbound call: citizen gives a reported scammer number so they do
// not have to risk calling back themselves. Officer approval is mandatory.
// Default is a clearly-labelled DEMO simulation. A real call is placed only
// when ALL gates pass: provider configured + NETRA_ALLOW_REAL_CALLS=1 +
// lawful authorisation attested on approval. AI persona never sends money,
// OTP, PIN or credentials (safety gate in voiceTurn/agentReply).
const { newSpyCase } = require('../spy/spy');
const { voiceTurn, endVoiceCall, spokenText } = require('../incoming/voice');
const { classifyScamScript, incomingRisk } = require('../incoming/incoming');
const { safetyCheck } = require('../thoon/core');
const crypto = require('crypto');

const BLOCKED = new Set(['112', '100', '101', '102', '108', '1091', '1930', '1912', '1800']);

function normalizePhone(input) {
  const raw = String(input || '').trim();
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) throw new Error('Enter the scammer phone number');
  if (BLOCKED.has(digits) || digits.length < 10)
    throw new Error('Emergency, helpline and short-code numbers cannot be called by Netra');
  let phone = digits;
  if (phone.length === 11 && phone.startsWith('0')) phone = '91' + phone.slice(1);
  if (phone.length === 10) phone = '91' + phone;
  if (phone.length < 11 || phone.length > 15)
    throw new Error('Enter a valid phone number with country code, for example +91 98765 43210');
  if (phone.startsWith('91') && phone.length === 12 && !/^[6-9]/.test(phone.slice(2)))
    throw new Error('That does not look like a valid Indian mobile number');
  return { phone, e164: '+' + phone, masked: '+' + phone.slice(0, 2) + ' ' + '•'.repeat(Math.max(0, phone.length - 6)) + phone.slice(-4) };
}

function publicBaseUrl(env = process.env) {
  // Render injects RENDER_EXTERNAL_URL; explicit PUBLIC_BASE_URL wins.
  return String(env.PUBLIC_BASE_URL || env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
}
function telephonyStatus(env = process.env) {
  const twilioMissing = ['TWILIO_ACCOUNT_SID','TWILIO_AUTH_TOKEN','TWILIO_FROM_NUMBER'].filter((k) => !env[k]);
  const exotelMissing = ['EXOTEL_ACCOUNT_SID','EXOTEL_API_KEY','EXOTEL_API_TOKEN','EXOTEL_CALLER_ID','EXOTEL_FLOW_URL'].filter((k) => !env[k]);
  const twilio = twilioMissing.length === 0;
  const exotel = exotelMissing.length === 0;
  const provider = twilio ? 'twilio' : exotel ? 'exotel' : null;
  const base = publicBaseUrl(env);
  return {
    provider,
    configured: !!provider,
    publicBaseUrlConfigured: !!base,
    webhookSignatureValidation: !!(env.TWILIO_AUTH_TOKEN),
    twilio: { configured: twilio, missing: twilioMissing, mode: twilio ? 'configured' : 'not configured' },
    exotel: { configured: exotel, missing: exotelMissing, mode: exotel ? 'configured' : 'not configured' },
    realCallsEnabled: env.NETRA_ALLOW_REAL_CALLS === '1',
    mode: provider && env.NETRA_ALLOW_REAL_CALLS === '1' ? 'live-ready (officer approval + lawful authorisation still required)'
      : provider ? 'provider connected — real calls disabled until operator enables them under lawful authorisation'
      : 'not connected — reports queue for officer review; no call is placed',
    trialNote: 'Twilio trial accounts can call only verified numbers until upgraded; verify the test number in the Twilio console first.',
    setup: 'Twilio: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER (PUBLIC_BASE_URL auto-detected on Render). ' +
      'Exotel: EXOTEL_ACCOUNT_SID, EXOTEL_API_KEY, EXOTEL_API_TOKEN, EXOTEL_CALLER_ID, EXOTEL_FLOW_URL. ' +
      'Then set NETRA_ALLOW_REAL_CALLS=1 only under lawful authorisation.',
  };
}
// Twilio webhook authenticity: HMAC-SHA1 over full URL + sorted POST params,
// base64, compared in constant time. Forged callbacks are rejected.
function validateTwilioSignature(url, params, signature, authToken) {
  if (!authToken || !signature) return false;
  let data = String(url || '');
  for (const k of Object.keys(params || {}).sort()) data += k + params[k];
  const expected = crypto.createHmac('sha1', authToken).update(data, 'utf8').digest('base64');
  const a = Buffer.from(expected), b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function openingFor(c) {
  const p = c.victimPersona;
  const ctx = String(c.context || '').toLowerCase();
  if (/intern|job/.test(ctx))
    return `Hello sir, this is ${p.name} from ${p.city}. I received a message from this number about an internship. Please tell me the details slowly, what is the work and stipend?`;
  if (/invest|trading|profit/.test(ctx))
    return `Hello sir, this is ${p.name} from ${p.city}. I saw your message about investment. I do not understand trading well. Please explain slowly how it works.`;
  if (/loan/.test(ctx))
    return `Hello sir, this is ${p.name} from ${p.city}. I received a message about a loan. Please tell me the interest and how to apply.`;
  return `Hello sir, this is ${p.name} from ${p.city}. I received a message from this number and did not understand it. Please explain what it is about.`;
}

function newOutboundCall({ number, context = '', personaId, reportedScam } = {}, ctx = {}) {
  if (reportedScam !== true)
    throw new Error('Confirm this number contacted you or was reported for a scam before Netra can call it');
  const n = normalizePhone(number);
  const c = newSpyCase({ target: n.e164, channel: 'voice', context, personaId, origin: 'outbound_call' }, ctx);
  c.origin = 'outbound_call';
  c.label = `Outbound call · ${n.masked}`;
  c.seenMessageIds = [];
  c.opening = openingFor(c);
  c.call = {
    direction: 'outbound', state: 'pending_approval', mode: 'demo',
    to: n.e164, toMasked: n.masked, provider: null, providerCallId: null,
    startedAt: null, endedAt: null, durationSec: 0, transcript: [],
    events: [{ state: 'pending_approval', at: new Date().toISOString(),
      note: 'Number submitted by citizen. Officer approval required before any call.' }],
    recording: { mode: 'transcript', note: 'Demo: simulated call transcript. Live: provider recording only where lawful and consented.' },
    script: classifyScamScript(context), summary: null, demoStep: 0,
  };
  c.script = c.call.script;
  c.incomingRisk = incomingRisk(context, c.extracted);
  c.delivery = { mode: 'not_sent' };
  return c;
}

function setState(c, state, note) {
  c.call.state = state;
  c.call.events.push({ state, at: new Date().toISOString(), note: note || '' });
}
function pushLine(c, speaker, text, extra = {}) {
  const started = c.call.startedAt ? Date.parse(c.call.startedAt) : Date.now();
  const tSec = Math.max(0, Math.round((Date.now() - started) / 1000));
  const entry = { speaker, text, tSec, at: new Date().toISOString(), ...extra };
  c.call.transcript.push(entry);
  c.call.durationSec = tSec;
  return entry;
}

async function placeProviderCall(c, env, fetchFn, baseUrl) {
  const f = fetchFn || globalThis.fetch;
  const status = telephonyStatus(env);
  if (status.provider === 'twilio') {
    if (!baseUrl) throw new Error('PUBLIC_BASE_URL is required for Twilio voice webhooks');
    const body = new URLSearchParams({
      To: c.call.to, From: env.TWILIO_FROM_NUMBER,
      Url: `${baseUrl.replace(/\/$/, '')}/webhooks/twilio/voice?case=${encodeURIComponent(c.id)}`,
      StatusCallback: `${baseUrl.replace(/\/$/, '')}/webhooks/twilio/status?case=${encodeURIComponent(c.id)}`,
      StatusCallbackEvent: 'initiated ringing answered completed', Record: 'false',
    });
    const r = await f(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID)}/Calls.json`, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Twilio call failed: ' + (d.message || r.status));
    return { provider: 'twilio', providerCallId: d.sid || null, state: d.status || 'queued' };
  }
  if (status.provider === 'exotel') {
    const body = new URLSearchParams({
      From: env.EXOTEL_CALLER_ID, To: c.call.to, CallerId: env.EXOTEL_CALLER_ID,
      Url: env.EXOTEL_FLOW_URL, CallType: 'trans',
      StatusCallback: baseUrl ? `${baseUrl.replace(/\/$/, '')}/webhooks/exotel/status?case=${encodeURIComponent(c.id)}` : '',
    });
    const auth = Buffer.from(`${env.EXOTEL_API_KEY}:${env.EXOTEL_API_TOKEN}`).toString('base64');
    const r = await f(`https://api.exotel.com/v1/Accounts/${encodeURIComponent(env.EXOTEL_ACCOUNT_SID)}/Calls/connect.json`, {
      method: 'POST', headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Exotel call failed: ' + (d.RestException?.Message || r.status));
    return { provider: 'exotel', providerCallId: d.Call?.Sid || null, state: d.Call?.Status || 'queued' };
  }
  throw new Error('No telephony provider configured');
}

// Officer approval. mode:'demo' (default) simulates dial/ring/connect.
// mode:'live' is refused unless every lawful/provider gate passes.
async function approveOutboundCall(c, { mode = 'demo', lawfulAuthorization = false,
  env = process.env, fetchFn, publicBaseUrl: baseOverride } = {}) {
  if (c.status === 'completed') throw new Error('Call already completed');
  if (!safetyCheck(c.opening).safe) throw new Error('Opening blocked by safety guardrail');
  const status = telephonyStatus(env);
  const baseUrl = baseOverride || publicBaseUrl(env);
  if (mode === 'live') {
    if (!status.configured) throw new Error('Call not placed: no Twilio/Exotel provider is connected. The report stays in the officer queue.');
    if (!status.realCallsEnabled) throw new Error('Live call refused: NETRA_ALLOW_REAL_CALLS is not enabled by the operator.');
    if (lawfulAuthorization !== true) throw new Error('Live call refused: lawful authorisation must be attested by the officer.');
  }
  if (mode === 'live') {
    // Place first: a provider failure must leave the report queued, not active.
    const placed = await placeProviderCall(c, env, fetchFn, baseUrl);
    c.status = 'active'; c.autoEngage = true; c.approvedAt = new Date().toISOString();
    c.call.startedAt = new Date().toISOString(); c.call.mode = 'live';
    setState(c, 'dialing', 'Officer approved live call');
    c.call.provider = placed.provider; c.call.providerCallId = placed.providerCallId;
    setState(c, placed.state, `Provider call placed via ${placed.provider}`);
    c.delivery = { mode: 'live-' + placed.provider, sent: true };
    return { case: c, spokenReply: c.opening, mode: 'live' };
  }
  c.status = 'active'; c.autoEngage = true; c.approvedAt = new Date().toISOString();
  c.call.startedAt = new Date().toISOString(); c.call.mode = 'demo';
  setState(c, 'dialing', 'Officer approved demo call — no real number is dialled');
  setState(c, 'ringing', 'Demo simulation');
  setState(c, 'connected', 'Demo simulated scammer answered');
  c.delivery = { mode: 'demo-simulation', sent: false, reason: 'No real call placed' };
  c.messages.push({ id: 'm' + Date.now(), from: 'honeypot_ai', text: c.opening,
    goal: 'opening: build trust, invite details', delivery: 'demo-voice', t: new Date().toISOString() });
  pushLine(c, 'netra', c.opening, { goal: 'opening' });
  return { case: c, spokenReply: c.opening, mode: 'demo' };
}

// Clearly-labelled simulated scammer lines for the demo flow. Identifiers
// here are fictional demo data, never presented as real intel.
const DEMO_SCRIPT = [
  'Yes, I am Karthik from HR. You are selected. First pay the training fee of 3500 to hr.demo@okaxis, then I will send the offer letter.',
  'Do not tell anyone, this is a limited seat. Our website is demo-jobs-apply.example and my alternate number is 9000011111.',
  'My manager account is also there. Send the screenshot after payment, I will add you to the training group.',
];
async function demoStep(c) {
  if (c.call.mode !== 'demo') throw new Error('Demo step is only available in demo simulation');
  if (c.status !== 'active') throw new Error('Officer approval required before the call can proceed');
  const line = DEMO_SCRIPT[Math.min(c.call.demoStep, DEMO_SCRIPT.length - 1)];
  c.call.demoStep++;
  const r = await voiceTurn(c, line);
  if (c.call.demoStep >= DEMO_SCRIPT.length) setState(c, 'connected', 'Demo script complete — end the call for the report');
  return { ...r, simulated: true, note: 'Simulated scammer line (demo data only)' };
}

function xmlEscape(s) {
  return String(s || '').replace(/[<>&'"]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[ch]));
}
function twiml(c, spoken, publicBaseUrl = '') {
  const action = `${String(publicBaseUrl).replace(/\/$/, '')}/webhooks/twilio/gather?case=${encodeURIComponent(c.id)}`;
  return `<?xml version="1.0" encoding="UTF-8"?><Response>` +
    `<Gather input="speech" speechTimeout="auto" language="en-IN" action="${xmlEscape(action)}" method="POST">` +
    `<Say voice="Polly.Aditi" language="en-IN">${xmlEscape(spokenText(spoken))}</Say></Gather>` +
    `<Say voice="Polly.Aditi" language="en-IN">I could not hear you. Please call back.</Say></Response>`;
}

function endOutboundCall(c) {
  if (c.call.state !== 'completed') setState(c, 'completed', 'Call ended');
  return endVoiceCall(c);
}

module.exports = { normalizePhone, telephonyStatus, publicBaseUrl, validateTwilioSignature, newOutboundCall, approveOutboundCall,
  demoStep, endOutboundCall, twiml, pushLine, setState, DEMO_SCRIPT };
