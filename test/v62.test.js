'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { detectTrends } = require('../src/incoming/trends');
const { verifyOfficialChannel, isOfficialDomain } = require('../src/incoming/govcheck');
const { recoveryPlan } = require('../src/incoming/recovery');
const { verifyBeforePay } = require('../src/incoming/verify');

test('v6.2 trends: BGMI ID sale, beneficiary change, voice-clone secrecy', () => {
  assert.ok(detectTrends('BGMI ID for sale cheap, rare skins, pay on UPI and get account').some(t => t.key === 'gaming_id_sale'));
  assert.ok(detectTrends('Vendor bank account details have changed, please update beneficiary account and pay the invoice to this new account').some(t => t.key === 'beneficiary_change'));
  assert.ok(detectTrends('Amma, son calling from unknown number, urgent money help, do not tell anyone, transfer now').some(t => t.key === 'deepfake_family'));
  assert.equal(detectTrends('Your salary was credited. Check the official bank app.').length, 0);
});

test('v6.2 govcheck: .bank.in official, reward-points look-alike flagged', () => {
  assert.ok(isOfficialDomain('sbi.bank.in').official);
  assert.ok(isOfficialDomain('hdfcbank.bank.in').official);
  assert.equal(isOfficialDomain('sbi-rewards.example.com').official, false);
  const r = verifyOfficialChannel('Bank reward points expire today, redeem at https://bank-rewards-claim.example.xyz now');
  assert.equal(r.verdict, 'impersonation-likely');
  assert.ok(r.officialChannels.some(c => /bank\.in/.test(c.useInstead)));
});

test('v6.2 verify-before-pay: matched protocols, generic pressure, hash, no OTP ask', () => {
  const fam = verifyBeforePay('Amma son in hospital urgent money, new number save pannu, do not tell anyone transfer');
  assert.ok(fam.protocols.some(p => p.key === 'deepfake_family'));
  assert.ok(fam.protocols[0].steps.some(s => /saved in your phone/.test(s)));
  const vend = verifyBeforePay('Update beneficiary account details, vendor account changed, pay invoice');
  assert.ok(vend.protocols.some(p => p.key === 'beneficiary_change'));
  assert.match(vend.decision, /Do not pay/);
  const gen = verifyBeforePay('Please pay urgently via UPI');
  assert.ok(gen.protocols.some(p => p.key === 'generic_payment_pressure'));
  const none = verifyBeforePay('Team lunch tomorrow at 1 pm');
  assert.equal(none.protocols.length, 0);
  assert.match(fam.sha256, /^[a-f0-9]{64}$/);
  assert.match(fam.safety, /no OTP\/PIN requested/);
});

test('v6.2 recovery: pattern-specific steps for gaming / beneficiary / voice clone', () => {
  const g = recoveryPlan({ text: 'BGMI ID for sale, paid UPI, seller disappeared', hoursSinceLoss: 1 });
  assert.ok(g.steps.some(s => /gaming-ID seller/.test(s.action)));
  const b = recoveryPlan({ text: 'beneficiary account changed, vendor payment sent to new account', hoursSinceLoss: 1 });
  assert.ok(b.steps.some(s => /audit payee changes/.test(s.action)));
  const f = recoveryPlan({ text: 'amma son accident hospital urgent money new number', hoursSinceLoss: 1 });
  assert.ok(f.steps.some(s => /saved number/.test(s.action)));
});

test('v6.2 wiring: endpoint + check/rescue + UI + version', () => {
  const root = path.join(__dirname, '..');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(server.includes('/api/verify-before-pay') && server.includes('verifyBeforePay'));
  assert.ok(app.includes('Verify before you pay'));
  assert.ok(['6.2.0','6.3.0','6.4.0','6.5.0','6.6.0','6.7.0','6.8.0','7.0.0','7.1.0'].includes(pkg.version));
});
