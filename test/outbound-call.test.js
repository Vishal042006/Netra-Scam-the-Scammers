'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { normalizePhone, telephonyStatus, newOutboundCall, approveOutboundCall,
  demoStep, endOutboundCall, twiml } = require('../src/call/outbound');

test('outbound: number validation, masking, emergency numbers blocked', () => {
  assert.equal(normalizePhone('98765 43210').e164, '+919876543210');
  assert.match(normalizePhone('+91 98765 43210').masked, /3210$/);
  assert.throws(() => normalizePhone('1930'), /cannot be called/);
  assert.throws(() => normalizePhone('112'), /cannot be called/);
  assert.throws(() => normalizePhone('12345'), /cannot be called/);
  assert.throws(() => normalizePhone('+91 12345 67890'), /valid Indian mobile/);
});

test('outbound: reported-scam attestation + officer approval required, demo places no real call', async () => {
  assert.throws(() => newOutboundCall({ number: '9876543210' }), /Confirm this number/);
  const c = newOutboundCall({ number: '9876543210', reportedScam: true,
    context: 'TCS internship selected, pay training fee' });
  assert.equal(c.status, 'pending_approval');
  assert.equal(c.call.state, 'pending_approval');
  assert.equal(c.call.transcript.length, 0);
  const r = await approveOutboundCall(c, { mode: 'demo', env: {} });
  assert.equal(r.mode, 'demo');
  assert.equal(c.call.state, 'connected');
  assert.equal(c.delivery.sent, false);
  assert.match(r.spokenReply, /internship/i);
  assert.ok(c.call.events.some((e) => e.state === 'ringing'));
});

test('outbound demo: simulated scammer answers, Netra extracts details, report summary', async () => {
  const c = newOutboundCall({ number: '9876543210', reportedScam: true, context: 'internship fee' });
  await approveOutboundCall(c, { mode: 'demo', env: {} });
  const r1 = await demoStep(c);
  assert.equal(r1.simulated, true); assert.equal(r1.replied, true);
  assert.ok(c.extracted.some((e) => e.type === 'upi'));
  await demoStep(c); await demoStep(c);
  endOutboundCall(c);
  assert.equal(c.status, 'completed');
  assert.ok(c.call.summary.identifiersCollected.length >= 2);
  assert.ok(c.call.transcript.filter((t) => t.speaker === 'netra').length >= 3);
});

test('outbound live: refused without provider, enablement and lawful authorisation', async () => {
  const c = newOutboundCall({ number: '9876543210', reportedScam: true });
  await assert.rejects(() => approveOutboundCall(c, { mode: 'live', env: {}, lawfulAuthorization: true }),
    /no Twilio\/Exotel provider/);
  const env = { TWILIO_ACCOUNT_SID: 'ACx', TWILIO_AUTH_TOKEN: 'x', TWILIO_FROM_NUMBER: '+10000000000' };
  await assert.rejects(() => approveOutboundCall(c, { mode: 'live', env, lawfulAuthorization: true }),
    /NETRA_ALLOW_REAL_CALLS/);
  await assert.rejects(() => approveOutboundCall(c,
    { mode: 'live', env: { ...env, NETRA_ALLOW_REAL_CALLS: '1' } }), /lawful authorisation/);
  assert.equal(telephonyStatus({}).mode.includes('demo simulation'), true);
});

test('outbound live: Twilio placement + TwiML gather when all gates pass (mocked provider)', async () => {
  const c = newOutboundCall({ number: '9876543210', reportedScam: true, context: 'loan offer' });
  let seen = null;
  const fetchFn = async (url, opts) => { seen = { url, opts };
    return { ok: true, json: async () => ({ sid: 'CA123', status: 'queued' }) }; };
  const env = { TWILIO_ACCOUNT_SID: 'ACx', TWILIO_AUTH_TOKEN: 'secret', TWILIO_FROM_NUMBER: '+10000000000',
    NETRA_ALLOW_REAL_CALLS: '1', PUBLIC_BASE_URL: 'https://netra.example' };
  const r = await approveOutboundCall(c, { mode: 'live', env, fetchFn, lawfulAuthorization: true });
  assert.equal(r.mode, 'live'); assert.equal(c.call.provider, 'twilio');
  assert.equal(c.call.providerCallId, 'CA123');
  assert.match(seen.opts.body, /To=%2B919876543210/);
  assert.match(twiml(c, 'Hello <sir>', 'https://netra.example'), /Gather input="speech"/);
  assert.match(twiml(c, 'Hello <sir>', 'https://netra.example'), /&lt;sir&gt;/);
});
