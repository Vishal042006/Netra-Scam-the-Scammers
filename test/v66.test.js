'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { detectTrends } = require('../src/incoming/trends');
const { recoveryPlan } = require('../src/incoming/recovery');
const { verifyBeforePay } = require('../src/incoming/verify');
const { verifyOfficialChannel } = require('../src/incoming/govcheck');

test('v6.6 trends: greeting APK, fake PM payout, bank incident', () => {
  assert.ok(detectTrends('Happy New Year greeting, install Happy New Year.apk to see your card').some(t => t.key === 'new_year_greeting_apk'));
  assert.ok(detectTrends('PM Narendra Modi giving Rs 2,500 New Year gift to every citizen, claim here').some(t => t.key === 'fake_government_payout'));
  assert.ok(detectTrends('Axis Bank hacked in cyber incident, your account is affected, share OTP and move money to safe account').some(t => t.key === 'bank_incident_impersonation'));
  assert.equal(detectTrends('Happy New Year! Photo attached. Checked my bank app myself, all fine.').length, 0);
});

test('v6.6 recovery + verify + govcheck', () => {
  const r = recoveryPlan({ text: 'bank hacked cyber incident move money to safe account share OTP', hoursSinceLoss: 2, amountInr: 50000 });
  assert.ok(r.steps.some(s => /official app/i.test(s.action)));
  const v = verifyBeforePay('Happy New Year gift claim link install app');
  assert.ok(v.protocols.some(p => p.key === 'new_year_greeting_apk'));
  const g = verifyOfficialChannel('PM Modi giving 2500 rupees New Year payout claim at pm-payout.example.com');
  assert.ok(g.claims.some(c => c.key === 'fake_government_payout'));
  assert.equal(g.verdict, 'impersonation-likely');
  assert.match(v.safety, /no OTP\/PIN requested/);
});

test('v6.6 wiring: version bumped', () => {
  const root = path.join(__dirname, '..');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(['6.8.0','7.0.0','7.1.0'].includes(pkg.version));
  assert.ok((server.includes('6.7.0')||(server.includes('6.8.0')||(server.includes('7.0.0')||server.includes('7.1.0')))) && server.includes('new-year-greeting-apk'));
});
