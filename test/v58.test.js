'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const { telephonyStatus, publicBaseUrl, validateTwilioSignature } = require('../src/call/outbound');
const { classifyIntent } = require('../src/thoon/agent');
const { extractAll } = require('../src/shared');

test('v5.8 Twilio status lists missing env names only, no values', () => {
  const s = telephonyStatus({ TWILIO_ACCOUNT_SID: 'ACsecretvalue' });
  assert.deepStrictEqual(s.twilio.missing, ['TWILIO_AUTH_TOKEN', 'TWILIO_FROM_NUMBER']);
  assert.ok(!JSON.stringify(s).includes('ACsecretvalue'));
  assert.strictEqual(s.configured, false);
});

test('v5.8 public base URL auto-detects Render, explicit wins', () => {
  assert.strictEqual(publicBaseUrl({ RENDER_EXTERNAL_URL: 'https://netra.example/' }), 'https://netra.example');
  assert.strictEqual(publicBaseUrl({ PUBLIC_BASE_URL: 'https://custom.example/', RENDER_EXTERNAL_URL: 'https://r.example' }), 'https://custom.example');
  const s = telephonyStatus({ TWILIO_ACCOUNT_SID: 'a', TWILIO_AUTH_TOKEN: 'b', TWILIO_FROM_NUMBER: '+1', RENDER_EXTERNAL_URL: 'https://netra.example' });
  assert.strictEqual(s.configured, true);
  assert.strictEqual(s.publicBaseUrlConfigured, true);
  assert.match(s.mode, /provider connected/);
});

test('v5.8 Twilio webhook signature validates and rejects forgery', () => {
  const url = 'https://netra.example/webhooks/twilio/gather?case=abc';
  const params = { SpeechResult: 'hello', CallSid: 'CA123' };
  const token = 'test-token';
  const data = url + 'CallSidCA123SpeechResulthello';
  const sig = crypto.createHmac('sha1', token).update(data, 'utf8').digest('base64');
  assert.strictEqual(validateTwilioSignature(url, params, sig, token), true);
  assert.strictEqual(validateTwilioSignature(url, params, 'forged', token), false);
  assert.strictEqual(validateTwilioSignature(url, { ...params, SpeechResult: 'tampered' }, sig, token), false);
  assert.strictEqual(validateTwilioSignature(url, params, sig, ''), false);
});

test('v5.8 rental intent + owner alias extraction', () => {
  assert.strictEqual(classifyIntent('2BHK available low rent, pay advance token to block house'), 'rental_advance');
  const ids = extractAll('Madam 2BHK available, I am owner Prakash', 'x').identifiers;
  assert.ok(ids.some((i) => i.type === 'alias' && i.value === 'Prakash'));
});
