'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { detectTrends } = require('../src/incoming/trends');
const { recoveryPlan } = require('../src/incoming/recovery');
const { verifyBeforePay } = require('../src/incoming/verify');
const { verifyOfficialChannel } = require('../src/incoming/govcheck');

test('v6.5 trends: deepfake celebrity, AI phishing, New Year event, pension', () => {
  assert.ok(detectTrends('Watch the Finance Minister video announcing a government-backed investment platform, free money for everyone').some(t => t.key === 'deepfake_celebrity_investment'));
  assert.ok(detectTrends('Based on your recent activity, verify your account immediately using this link').some(t => t.key === 'ai_personalised_phishing'));
  assert.ok(detectTrends('New Year party VIP couple entry pass half price, pay UPI now only 3 left').some(t => t.key === 'fake_new_year_event'));
  assert.ok(detectTrends('Your pension will stop, update life certificate now and share OTP, our helper will record your face').some(t => t.key === 'pension_life_certificate'));
  assert.equal(detectTrends('New year party at home, bring snacks. Submitted life certificate at the bank branch.').length, 0);
});

test('v6.5 recovery + verify + govcheck', () => {
  const r = recoveryPlan({ text: 'pension will stop, life certificate OTP helper record your face', hoursSinceLoss: 3, amountInr: 20000 });
  assert.ok(r.steps.some(s => /Money Restoration/.test(s.action)));
  assert.ok(r.steps.some(s => /impersonation/.test(s.action)));
  const v = verifyBeforePay('New Year party VIP pass half price pay UPI');
  assert.ok(v.protocols.some(p => p.key === 'fake_new_year_event'));
  const g = verifyOfficialChannel('Jeevan Pramaan life certificate pension will stop, pay fee at jeevanpramaan-verify.example.com');
  assert.ok(g.claims.some(c => c.key === 'pension_life_certificate'));
  assert.equal(g.verdict, 'impersonation-likely');
  assert.match(v.safety, /no OTP\/PIN requested/);
});

test('v6.5 wiring: version bumped', () => {
  const root = path.join(__dirname, '..');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(['6.5.0','6.6.0','6.7.0','6.8.0','7.0.0','7.1.0'].includes(pkg.version));
  assert.ok((server.includes('6.5.0')||server.includes('6.6.0')||(server.includes('6.7.0')||(server.includes('6.8.0')||(server.includes('7.0.0')||server.includes('7.1.0'))))) && server.includes('deepfake-celebrity'));
});
