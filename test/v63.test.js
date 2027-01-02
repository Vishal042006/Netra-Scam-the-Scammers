'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { detectTrends } = require('../src/incoming/trends');
const { recoveryPlan, rbiCompensation } = require('../src/incoming/recovery');
const { verifyBeforePay } = require('../src/incoming/verify');

test('v6.3 trends: senior digital arrest, merchant collect refund, fake QR sticker', () => {
  assert.ok(detectTrends('This is digital arrest, install Signal app for police investigation, do not tell your family about the case').some(t => t.key === 'digital_arrest_senior'));
  assert.ok(detectTrends('Officer showed arrest warrant on video call, stay on the video call for surveillance, do not disconnect').some(t => t.key === 'digital_arrest_senior'));
  assert.ok(detectTrends('Your refund is ready, approve the payment request and enter PIN to claim cashback').some(t => t.key === 'merchant_collect_refund'));
  assert.ok(detectTrends('Someone pasted a sticker over our shop QR code, payment went to a different name').some(t => t.key === 'fake_qr_sticker'));
  assert.equal(detectTrends('Please come to the police station tomorrow with your documents.').length, 0);
});

test('v6.3 rbi compensation: 85% cap, date gate, 5-day window, no promise', () => {
  const a = rbiCompensation({ amountInr: 20000, hoursSinceLoss: 24, transactionDate: '2027-01-05' });
  assert.equal(a.rulesApply, true); assert.equal(a.estimateInr, 17000); assert.equal(a.within5Days, true);
  const b = rbiCompensation({ amountInr: 50000, hoursSinceLoss: 200, transactionDate: '2027-02-01' });
  assert.equal(b.estimateInr, 25000); assert.equal(b.within5Days, false);
  const c = rbiCompensation({ amountInr: 20000, hoursSinceLoss: 24, transactionDate: '2026-12-20' });
  assert.equal(c.rulesApply, false); assert.equal(c.estimateInr, null);
  const d = rbiCompensation({ amountInr: 200000, transactionDate: '2027-01-05' });
  assert.equal(d.estimateInr, null);
});

test('v6.3 recovery + verify: pattern steps and protocols', () => {
  const r = recoveryPlan({ text: 'digital arrest, move to Signal app, do not tell your family', hoursSinceLoss: 10, amountInr: 30000, transactionDate: '2027-01-03' });
  assert.ok(r.steps.some(s => /secrecy is the weapon/.test(s.action)));
  assert.ok(r.steps.some(s => /RBI liability/.test(s.action)));
  assert.equal(r.rbiCompensation.estimateInr, 25000);
  const v = verifyBeforePay('Digital arrest, install Signal, do not tell your family, transfer to verification account');
  assert.ok(v.protocols.some(p => p.key === 'digital_arrest_senior'));
  const m = verifyBeforePay('Approve the refund request and enter PIN to receive cashback');
  assert.ok(m.protocols.some(p => p.key === 'merchant_collect_refund'));
  assert.match(v.safety, /no OTP\/PIN requested/);
});

test('v6.3 wiring: version + transactionDate passthrough', () => {
  const root = path.join(__dirname, '..');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(['6.3.0','6.4.0','6.5.0','6.6.0','6.7.0','6.8.0','7.0.0','7.1.0'].includes(pkg.version));
  assert.ok((server.includes('6.3.0')||server.includes('6.4.0')||server.includes('6.5.0')||server.includes('6.6.0')||(server.includes('6.7.0')||(server.includes('6.8.0')||(server.includes('7.0.0')||server.includes('7.1.0'))))) && server.includes('transactionDate'));
});
