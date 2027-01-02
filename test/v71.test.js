'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { detectTrends } = require('../src/incoming/trends');
const { verifyBeforePay } = require('../src/incoming/verify');
const { recoveryPlan } = require('../src/incoming/recovery');
const { verifyOfficialChannel } = require('../src/incoming/govcheck');

const USSD = 'Delivery agent here, parcel confirm panna dial *21*9876543210# code, then your delivery will be confirmed';
const SIMBOX = 'Earn Rs 15000 per month commission, just keep this SIM box device at home and give 20 SIM cards in your name';
const HOUSING = 'Slum Clearance Board housing allotment confirm panna agent ku Rs 2 lakh advance cash pay pannunga, government quota house ready';

test('v7.1 ussd call-forwarding detector + verify + recovery', () => {
  const hits = detectTrends(USSD);
  assert.ok(hits.some((h) => h.key === 'ussd_call_forwarding'));
  assert.match(hits.find((h) => h.key === 'ussd_call_forwarding').advice, /##002#/);
  const v = verifyBeforePay(USSD);
  assert.ok(v.protocols.some((p) => p.key === 'ussd_call_forwarding'));
  const r = recoveryPlan({ text: USSD, hoursSinceLoss: 1 });
  assert.ok(r.steps.some((s) => /Cancel call forwarding/.test(s.action)));
});

test('v7.1 sim-box recruitment detector + verify + recovery', () => {
  const hits = detectTrends(SIMBOX);
  assert.ok(hits.some((h) => h.key === 'sim_box_recruitment'));
  assert.match(hits.find((h) => h.key === 'sim_box_recruitment').advice, /44 SIM boxes/);
  assert.ok(verifyBeforePay(SIMBOX).protocols.some((p) => p.key === 'sim_box_recruitment'));
  assert.ok(recoveryPlan({ text: SIMBOX }).steps.some((s) => /SIMs\/accounts/.test(s.action)));
});

test('v7.1 fake housing allotment detector + govcheck + verify + recovery', () => {
  const hits = detectTrends(HOUSING);
  assert.ok(hits.some((h) => h.key === 'fake_housing_allotment'));
  const gov = verifyOfficialChannel(HOUSING);
  assert.ok(gov.claims.some((c) => c.key === 'housing_allotment'));
  assert.ok(verifyBeforePay(HOUSING).protocols.some((p) => p.key === 'fake_housing_allotment'));
  assert.ok(recoveryPlan({ text: HOUSING }).steps.some((s) => /allotment promise/.test(s.action)));
});

test('v7.1 benign messages do not trip the new detectors', () => {
  const keys = detectTrends('Your parcel will arrive tomorrow between 10am and 1pm. Track in the app.').map((h) => h.key);
  assert.ok(!keys.includes('ussd_call_forwarding'));
  assert.ok(!detectTrends('SIM card recharge successful, balance Rs 239').some((h) => h.key === 'sim_box_recruitment'));
});

test('v7.1 wiring: version 7.1.0 in package and server mode', () => {
  const root = path.join(__dirname, '..');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '7.1.0');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  assert.ok(server.includes('7.1.0') && server.includes('ussd-call-forwarding') && server.includes('sim-box-recruitment') && server.includes('fake-housing-allotment'));
});
