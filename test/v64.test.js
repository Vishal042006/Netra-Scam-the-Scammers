'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { detectTrends } = require('../src/incoming/trends');
const { recoveryPlan } = require('../src/incoming/recovery');
const { verifyBeforePay } = require('../src/incoming/verify');

test('v6.4 trends: SEBI institutional, temple booking, gift parcel, prepaid task', () => {
  assert.ok(detectTrends('Join our private WhatsApp group for free stock tips, open an institutional trading account and transfer to this third-party bank account').some(t => t.key === 'sebi_institutional_impersonation'));
  assert.ok(detectTrends('Tirumala room booking confirmed, pay on this link and use the refund link if cancelled').some(t => t.key === 'fake_temple_booking'));
  assert.ok(detectTrends('I am sending you a gift parcel from London, customs officer will call for clearance fee').some(t => t.key === 'romance_gift_parcel'));
  assert.ok(detectTrends('Earn by like videos, then complete the prepaid task deposit to unlock bigger commission').some(t => t.key === 'prepaid_task_escalation'));
  assert.equal(detectTrends('Booked darshan on the official temple website, see you at the station.').length, 0);
});

test('v6.4 recovery + verify: pattern steps and protocols', () => {
  const r = recoveryPlan({ text: 'prepaid task deposit to unlock commission, part-time job', hoursSinceLoss: 5, amountInr: 10000 });
  assert.ok(r.steps.some(s => /next prepaid task/.test(s.action)));
  const v = verifyBeforePay('Open institutional account, free stock tips in closed group, transfer to third-party account');
  assert.ok(v.protocols.some(p => p.key === 'sebi_institutional_impersonation'));
  const t = verifyBeforePay('Tirupati darshan booking pay on link, refund link will come');
  assert.ok(t.protocols.some(p => p.key === 'fake_temple_booking'));
  assert.match(v.safety, /no OTP\/PIN requested/);
});

test('v6.4 wiring: version bumped', () => {
  const root = path.join(__dirname, '..');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(['6.4.0','6.5.0','6.6.0','6.7.0','6.8.0','7.0.0','7.1.0'].includes(pkg.version));
  assert.ok((server.includes('6.4.0') || server.includes('6.5.0')||server.includes('6.6.0')||(server.includes('6.7.0')||(server.includes('6.8.0')||(server.includes('7.0.0')||server.includes('7.1.0'))))) && server.includes('sebi-institutional'));
});
