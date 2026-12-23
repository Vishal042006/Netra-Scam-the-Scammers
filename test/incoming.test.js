'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { classifyScamScript, incomingRisk, routeIncoming, publicForward } = require('../src/incoming/incoming');
const { newVoiceCase, approveVoice, voiceTurn, endVoiceCall, spokenText } = require('../src/incoming/voice');
const { approveSpy } = require('../src/spy/spy');

test('scam script classification: digital arrest / KYC / internship + markers', () => {
  const da = classifyScamScript('I am CBI inspector, digital arrest, do not disconnect, transfer security amount immediately');
  assert.equal(da.intent, 'digital_arrest');
  assert.ok(da.markers.some((m) => m.key === 'authority_impersonation'));
  assert.ok(da.markers.some((m) => m.key === 'secrecy_pressure'));
  assert.ok(da.confidence > 0.7);
  assert.equal(classifyScamScript('Your KYC pending, account will block, share OTP to verify').intent, 'kyc_bank');
  assert.equal(classifyScamScript('TCS internship selected, training fee pay pannunga, offer letter varum').intent, 'fake_internship');
});

test('incoming risk verdict: fee+UPI+urgency = danger, plain text = likely-safe', () => {
  const bad = incomingRisk('Urgent! Pay training fee 3500 to hr.tcs@okaxis immediately, internship offer cancel aagum');
  assert.equal(bad.verdict, 'danger'); assert.ok(bad.score >= 45);
  assert.match(bad.verdictTanglish, /SAFE ILLA/);
  assert.equal(incomingRisk('Hi, tomorrow meeting 10am, please bring notebook').verdict, 'likely-safe');
});

test('incoming WhatsApp: auto-case pending, no reply; approve auto-engages replying to incoming', async () => {
  const store = {};
  const msg = { channel: 'whatsapp', from: '919876543210', name: 'HR',
    text: 'TCS internship selected sir, training fee 3500 pay to hr.tcs@okaxis, offer letter anupuren',
    messageId: 'wamid.1', source: 'webhook' };
  const r1 = await routeIncoming(store, msg, {}, { env: {} });
  assert.equal(r1.created, true); assert.equal(r1.replied, false);
  assert.equal(r1.case.status, 'pending_approval');
  assert.equal(r1.case.origin, 'webhook');
  assert.ok(r1.case.extracted.some((e) => e.type === 'upi'));
  assert.equal(r1.case.script.intent, 'fake_internship');
  // duplicate webhook delivery ignored
  const dup = await routeIncoming(store, msg, {}, { env: {} });
  assert.equal(dup.duplicate, true);
  assert.equal(r1.case.messages.filter((m) => m.from === 'scammer_sim').length, 1);
  // officer approve -> replies to the incoming message (not generic opening)
  await approveSpy(r1.case, {});
  assert.equal(r1.case.status, 'active'); assert.equal(r1.case.autoEngage, true);
  const reply = r1.case.messages.find((m) => m.from === 'honeypot_ai');
  assert.ok(reply && reply.text.length > 5);
  // next incoming auto-replies without further approval
  const r2 = await routeIncoming(store, { ...msg, messageId: 'wamid.2',
    text: 'I am Karthik HR, website tcs-jobs-apply.xyz, my number 8765432109' }, {}, { env: {} });
  assert.equal(r2.created, false); assert.equal(r2.replied, true);
  assert.ok(r2.case.extracted.some((e) => e.type === 'url'));
});

test('pre-authorised auto-engage (test numbers) replies immediately', async () => {
  const store = {};
  const r = await routeIncoming(store,
    { channel: 'telegram', from: '555', text: 'Guaranteed 30% profit investment, deposit 5000 to wealth@okaxis', source: 'webhook' },
    {}, { env: {}, autoEngage: true });
  assert.equal(r.replied, true); assert.equal(r.autoEngaged, true);
  assert.equal(r.case.status, 'active');
});

test('public forward: no number needed, reporter is not target, verdict + pending case', async () => {
  const store = {};
  const r = await publicForward(store, {
    text: 'Dear candidate, Zoho internship selected. Pay laptop deposit Rs 4999 to zoho.hr@ybl urgently. Call 9988776655',
    reporter: 'public-user', channel: 'whatsapp' }, {}, { env: {} });
  assert.equal(r.verdict, 'danger');
  assert.equal(r.case.status, 'pending_approval'); // officer decides before engaging
  assert.equal(r.replied, false);
  assert.equal(r.case.reporter, 'public-user');
  assert.notEqual(r.case.target.phone, 'public-user');
  assert.ok(r.case.extracted.some((e) => e.type === 'upi'));
  assert.match(r.nextStep, /1930/);
  await assert.rejects(() => publicForward(store, { text: '' }, {}, { env: {} }));
});

test('voice call: transcript recorded+classified before approve, then spoken replies + intel', async () => {
  const c = newVoiceCase({ from: '919123456780' }, {});
  assert.equal(c.origin, 'voice_call'); assert.equal(c.status, 'pending_approval');
  const t1 = await voiceTurn(c, 'I am Inspector Verma CBI, your Aadhaar used in money laundering, digital arrest, do not disconnect');
  assert.equal(t1.replied, false);
  assert.equal(t1.script.intent, 'digital_arrest');
  assert.equal(c.call.transcript[0].speaker, 'caller');
  const ap = await approveVoice(c, {});
  assert.ok(ap.spokenReply.length > 5);
  const t2 = await voiceTurn(c, 'Transfer security deposit 50000 to cbi.verify@paytm, share OTP now');
  assert.equal(t2.replied, true);
  assert.ok(c.extracted.some((e) => e.type === 'upi'));
  assert.match(t2.spokenReply, /OTP|bayam|bank/i); // refuses credential
  assert.ok(!/\b\d{6}\b/.test(t2.spokenReply));
  assert.ok(c.call.transcript.some((t) => t.speaker === 'netra'));
  endVoiceCall(c);
  assert.equal(c.status, 'completed');
  assert.ok(c.call.summary.freezeCandidates.length >= 1);
  assert.equal(spokenText('see https://evil.xyz/x **now**'), 'see now');
});
