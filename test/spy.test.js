'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { parseTarget, newSpyCase, approveSpy, handleIncoming } = require('../src/spy/spy');
const { verifyWhatsAppWebhook, parseWhatsAppWebhook, parseTelegramUpdate,
  sendWhatsApp, connectorStatus } = require('../src/spy/connectors');

test('parseTarget: phone, wa.me, t.me, url, handle', () => {
  assert.equal(parseTarget('98765 43210').phone, '919876543210');
  assert.equal(parseTarget('+91 9876543210').kind, 'phone');
  assert.equal(parseTarget('https://wa.me/919876543210?text=hi').phone, '919876543210');
  assert.equal(parseTarget('t.me/fakejobs').handle, '@fakejobs');
  assert.equal(parseTarget('https://fake-intern.xyz/apply').domain, 'fake-intern.xyz');
  assert.equal(parseTarget('@scam_hr').kind, 'handle');
});

test('spy case: investigation + persona + approval gate (no reply before approve)', async () => {
  const c = newSpyCase({ target: '9876543210', channel: 'whatsapp',
    context: 'TCS internship selected, training fee pay pannunga' },
    { records: [{ domain: 'fake.xyz', phones: ['9876543210'], upis: [], telegram: [], fraudType: 'Fake internship', risk: { level: 'High' } }], cases: [] });
  assert.equal(c.status, 'pending_approval');
  assert.equal(c.victimPersona.id, 'arun'); // student for internship scam
  assert.ok(c.investigation.linked.length >= 1); // patrol cross-match
  assert.match(c.opening, /internship/i);
  const blocked = await handleIncoming(c, 'Pay fee to hr@okaxis', { env: {} });
  assert.equal(blocked.replied, false);
  assert.ok(c.extracted.some((e) => e.type === 'upi'));
});

test('approve sends opening (demo mode), incoming auto-replies + extracts intel', async () => {
  const c = newSpyCase({ target: '9876543210', channel: 'demo', context: 'investment guaranteed profit' }, {});
  await approveSpy(c, {});
  assert.equal(c.status, 'active');
  assert.equal(c.delivery.mode, 'demo');
  assert.equal(c.messages[0].from, 'honeypot_ai');
  const r = await handleIncoming(c,
    'I am Rajesh, deposit 5000 to wealth@okaxis, website wealth-pro.xyz, my number 8765432109',
    { env: {} });
  assert.equal(r.replied, true);
  assert.ok(r.reply.length > 5);
  for (const t of ['upi', 'url', 'phone']) assert.ok(c.extracted.some((e) => e.type === t), t);
  const otp = await handleIncoming(c, 'Share OTP now immediately', { env: {} });
  assert.ok(!/\b\d{4,8}\b/.test(otp.reply.replace(/\d{4,}/g, (m) => m))); // no code leaked check below
  assert.match(otp.reply, /OTP|code|bank|bayam/i);
});

test('WhatsApp webhook verify + parse; unknown sender payload shape', () => {
  const env = { WHATSAPP_VERIFY_TOKEN: 'secret123' };
  assert.deepEqual(verifyWhatsAppWebhook(
    { 'hub.mode': 'subscribe', 'hub.verify_token': 'secret123', 'hub.challenge': '42' }, env),
    { ok: true, challenge: '42' });
  assert.equal(verifyWhatsAppWebhook({ 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong' }, env).ok, false);
  const msgs = parseWhatsAppWebhook({ entry: [{ changes: [{ value: {
    contacts: [{ wa_id: '919876543210', profile: { name: 'HR' } }],
    messages: [{ from: '919876543210', id: 'w1', text: { body: 'Pay training fee' } }] } }] }] });
  assert.equal(msgs[0].from, '919876543210'); assert.equal(msgs[0].text, 'Pay training fee');
});

test('WhatsApp send uses Cloud API when configured, demo otherwise', async () => {
  assert.equal((await sendWhatsApp('919876543210', 'hi', {})).mode, 'demo');
  let seen;
  const fakeFetch = async (url, opts) => { seen = { url, opts };
    return { ok: true, json: async () => ({ messages: [{ id: 'm1' }] }) }; };
  const r = await sendWhatsApp('+91 98765 43210', 'hello',
    { WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_ID: '123' }, fakeFetch);
  assert.equal(r.sent, true);
  assert.match(seen.url, /graph\.facebook\.com\/v21\.0\/123\/messages/);
  assert.equal(JSON.parse(seen.opts.body).to, '919876543210');
});

test('Telegram parse + connector status demo/live', () => {
  const msgs = parseTelegramUpdate({ message: { message_id: 7, chat: { id: 555 },
    from: { first_name: 'Raj' }, text: 'invest now' } });
  assert.equal(msgs[0].from, '555'); assert.equal(msgs[0].channel, 'telegram');
  assert.match(connectorStatus({}).whatsapp.mode, /demo/);
  assert.equal(connectorStatus({ WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_ID: '1' }).whatsapp.mode, 'live');
});
