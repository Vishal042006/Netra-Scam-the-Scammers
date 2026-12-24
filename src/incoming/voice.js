'use strict';
// Netra v3 voice-call demo: scammer CALLS Netra. Browser speech recognition
// (ta-IN) transcribes the caller, Netra classifies the scam script, extracts
// intel from the transcript, and answers by voice (browser TTS, Tamil) as an
// innocent victim — collecting identity/payment/network details on the call.
// Demo/test callers only; real telephony needs lawful authorisation + a
// telephony provider (documented in README), this module is provider-ready:
// feed it transcript turns from any STT source.
const { extractAll } = require('../shared');
const { classify, safetyCheck } = require('../thoon/core');
const { agentReply } = require('../thoon/agent');
const { newSpyCase, approveSpy } = require('../spy/spy');
const { classifyScamScript, incomingRisk } = require('./incoming');

function spokenText(text) {
  // Short, speakable Tanglish: strip links/markdown, cap length for TTS.
  return String(text || '').replace(/https?:\/\/\S+/g, '').replace(/[*_#`]/g, '')
    .replace(/\s+/g, ' ').trim().slice(0, 320);
}

function newVoiceCase({ from = '', personaId, context = '' } = {}, ctx = {}) {
  const c = newSpyCase({ target: from || 'unknown-caller', channel: 'voice',
    context, personaId, origin: 'voice_call' }, ctx);
  c.origin = 'voice_call';
  c.seenMessageIds = [];
  c.label = `📞 Voice call · ${c.target.phone || from || 'unknown caller'}`;
  c.call = { startedAt: new Date().toISOString(), endedAt: null, durationSec: 0,
    transcript: [], // {speaker: caller|netra|officer, text, tSec, at}
    recording: { mode: 'browser-local', note: 'Mic recording stays in officer browser (playback/download); transcript + intel saved server-side. Demo/test callers only.' },
    script: classifyScamScript(context), summary: null };
  c.script = c.call.script;
  c.incomingRisk = incomingRisk(context, c.extracted);
  return c;
}

function pushTranscript(c, speaker, text, extra = {}) {
  const tSec = Math.max(0, Math.round((Date.now() - Date.parse(c.call.startedAt)) / 1000));
  const entry = { speaker, text, tSec, at: new Date().toISOString(), ...extra };
  c.call.transcript.push(entry);
  c.call.durationSec = tSec;
  return entry;
}

// Officer answers/approves the call. If caller already spoke, Netra replies
// to that; otherwise Netra greets as the victim persona.
async function approveVoice(c, env = process.env, fetchFn) {
  const hadCaller = c.messages.some((m) => m.from === 'scammer_sim');
  await approveSpy(c, env, fetchFn);
  const last = [...c.messages].reverse().find((m) => m.from === 'honeypot_ai');
  const greeting = spokenText(last ? last.text :
    `Hello, naan ${c.victimPersona.name} pesuren. Yaar pesuringa, enna vishayam sir?`);
  if (!c.call.transcript.some((t) => t.speaker === 'netra'))
    pushTranscript(c, 'netra', greeting, { goal: hadCaller ? 'reply to caller' : 'greeting' });
  return { case: c, spokenReply: greeting };
}

// One caller utterance (STT transcript) -> intel + script + spoken reply.
// Before officer approval the transcript is recorded/classified, NO reply.
async function voiceTurn(c, transcript, opts = {}) {
  const text = String(transcript || '').trim();
  if (!text) throw new Error('Caller transcript empty');
  const mid = 'call-' + Date.now() + '-' + c.turn;
  c.messages.push({ id: mid, from: 'scammer_sim', text, via: 'voice', t: new Date().toISOString() });
  pushTranscript(c, 'caller', text);
  const ex = extractAll(text, mid).identifiers;
  ex.forEach((e) => { if (!c.extracted.some((x) => x.type === e.type && x.value === e.value)) c.extracted.push(e); });
  const full = c.call.transcript.filter((t) => t.speaker === 'caller').map((t) => t.text).join(' ');
  c.call.script = classifyScamScript(full);
  c.script = c.call.script;
  c.classification = classify(full);
  c.incomingRisk = incomingRisk(full, c.extracted);
  if (c.status !== 'active') {
    return { case: c, replied: false, extracted: ex, script: c.call.script,
      reason: 'Call recorded + classified. Officer Approve/Answer panna dhaan Netra pesum.' };
  }
  const hp = await agentReply(c, text);
  c.turn++; c.intent = hp.intent; c.engine = hp.engine; c.coverage = hp.coverage; c.tactics = hp.tactics; c.phase = hp.phase;
  let spoken = spokenText(hp.reply);
  if (!safetyCheck(spoken).safe) spoken = 'Sir, enakku bayama iruku. Konjam slow va sollunga, neenga yaar nu first sollunga.';
  c.messages.push({ id: mid + '-r', from: 'honeypot_ai', text: spoken, goal: hp.goal,
    intent: hp.intent, engine: hp.engine, delivery: 'voice-tts', t: new Date().toISOString() });
  pushTranscript(c, 'netra', spoken, { goal: hp.goal, intent: hp.intent });
  return { case: c, replied: true, spokenReply: spoken, goal: hp.goal,
    intent: hp.intent, engine: hp.engine, extracted: ex, script: c.call.script };
}

function endVoiceCall(c) {
  c.status = 'completed';
  c.call.endedAt = new Date().toISOString();
  c.call.durationSec = Math.max(c.call.durationSec,
    Math.round((Date.parse(c.call.endedAt) - Date.parse(c.call.startedAt)) / 1000));
  c.call.summary = {
    script: c.call.script.script, classification: c.classification,
    riskScore: c.incomingRisk?.score ?? 0,
    identifiersCollected: c.extracted.map((e) => `${e.type}: ${e.value}`),
    freezeCandidates: c.extracted.filter((e) => ['upi', 'bank_account_claim'].includes(e.type)).map((e) => e.value),
    callerTurns: c.call.transcript.filter((t) => t.speaker === 'caller').length,
    note: 'Transcript = call recording record (demo). Leads require officer verification.',
  };
  return c;
}

module.exports = { spokenText, newVoiceCase, approveVoice, voiceTurn, endVoiceCall };
