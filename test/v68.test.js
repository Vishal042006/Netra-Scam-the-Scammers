'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { detectTrends, trendCatalogue } = require('../src/incoming/trends');
const { verifyBeforePay } = require('../src/incoming/verify');
const { recoveryPlan } = require('../src/incoming/recovery');
const { verifyOfficialChannel, isOfficialDomain } = require('../src/incoming/govcheck');

test('v6.8 detectors: recovery agent, RBI compensation claim, SIM binding', () => {
  assert.ok(detectTrends('Cyber cell officer: your money is recovered and frozen, pay Rs3,500 processing fee to release it today').some(t => t.key === 'fake_recovery_agent'));
  assert.ok(detectTrends('We recover your lost money, only 15% upfront fee, DM our fund recovery team').some(t => t.key === 'fake_recovery_agent'));
  assert.ok(detectTrends('RBI compensation Rs 25,000 for fraud victims, claim here and pay processing fee to our agent').some(t => t.key === 'fake_rbi_compensation_claim'));
  assert.ok(detectTrends('WhatsApp will stop from Jan 1, re-verify your SIM now, click the link and share the code').some(t => t.key === 'sim_binding_verification'));
  assert.ok(detectTrends('SIM binding verification pending, verify your SIM through this link').some(t => t.key === 'sim_binding_verification'));
  // Benign mentions must not fire the high-risk detectors
  assert.ok(!detectTrends('I read about SIM binding rules in the newspaper today').some(t => t.key === 'sim_binding_verification'));
  assert.ok(!detectTrends('Please recover the file from backup and send it to me').some(t => t.key === 'fake_recovery_agent'));
});

test('v6.8 verify-before-pay: free-route, own-bank 5-day, in-app-only protocols', () => {
  const a = verifyBeforePay('Recovery agent says pay fee to release my frozen money');
  assert.ok(a.protocols.some(p => p.key === 'fake_recovery_agent'));
  assert.match(JSON.stringify(a.protocols), /cms\.rbi\.org\.in/);
  const b = verifyBeforePay('Claim your RBI compensation through this link, agent will apply for you');
  assert.ok(b.protocols.some(p => p.key === 'fake_rbi_compensation_claim'));
  assert.match(JSON.stringify(b.protocols), /5 calendar days/);
  const c = verifyBeforePay('WhatsApp SIM verification: verify your SIM, click link and share OTP code');
  assert.ok(c.protocols.some(p => p.key === 'sim_binding_verification'));
  assert.match(JSON.stringify(c.protocols), /inside the official app/);
});

test('v6.8 recovery + govcheck wiring', () => {
  const plan = recoveryPlan({ text: 'Recovery agent demanding fee to release frozen money, also RBI compensation Rs25000 claim link', amountInr: 40000, hoursSinceLoss: 10 });
  assert.ok(plan.steps.some(s => /second fraud/.test(s.action)));
  assert.ok(plan.steps.some(s => /only through your own bank/.test(s.action)));
  const g = verifyOfficialChannel('RBI compensation claim at https://rbi-compensation-claim.example.com pay agent fee');
  assert.ok(g.claims.some(c => c.key === 'fake_rbi_compensation'));
  assert.equal(g.verdict, 'impersonation-likely');
  assert.equal(isOfficialDomain('cms.rbi.org.in').official, true);
  assert.equal(isOfficialDomain('cert-in.org.in').official, true);
  assert.ok(trendCatalogue().length >= 30);
});

test('v6.8 wiring: version bumped', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.ok(['6.8.0','7.0.0','7.1.0'].includes(pkg.version));
  const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.match(server, /fake-recovery-agent\+rbi-compensation-claim\+sim-binding-check/);
});
