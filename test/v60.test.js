'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { verifyOfficialChannel, isOfficialDomain } = require('../src/incoming/govcheck');
const { muleSignals, freezePacket, freezePacketText } = require('../src/incoming/freeze');
const { detectTrends } = require('../src/incoming/trends');

test('v6.0 govcheck: e-challan APK from unofficial channel = impersonation', () => {
  const r = verifyOfficialChannel('Your vehicle e-challan is pending. Pay now at echallan-pay.example.xyz or install RTO Challan.apk to avoid licence suspension');
  assert.equal(r.verdict, 'impersonation-likely');
  assert.ok(r.impersonationRisk >= 80);
  assert.ok(r.apkFiles.some((f) => /challan/i.test(f)));
  assert.ok(r.officialChannels.some((c) => c.useInstead === 'echallan.parivahan.gov.in'));
});

test('v6.0 govcheck: official gov.in link is recognised, no false impersonation', () => {
  assert.equal(isOfficialDomain('echallan.parivahan.gov.in').official, true);
  assert.equal(isOfficialDomain('cybercrime.gov.in').official, true);
  assert.equal(isOfficialDomain('echallan-pay.xyz').official, false);
  const r = verifyOfficialChannel('Check your e-challan at https://echallan.parivahan.gov.in');
  assert.ok(r.impersonationRisk < 30);
  assert.ok(r.findings.join(' ').includes('official'));
});

test('v6.0 govcheck: digital-arrest claim without official channel is unverified', () => {
  const r = verifyOfficialChannel('CBI officer here. You are under digital arrest for money laundering. Join video call now.');
  assert.equal(r.verdict, 'unverified-claim');
  assert.ok(r.officialChannels[0].advice.includes('1930'));
});

test('v6.0 mule signals: commission + kit + layering = TN mule pattern', () => {
  const s = muleSignals('Give your account kit with SIM card, passbook and net banking login. You get 6% commission. Split into smaller amounts, move through multiple accounts, then convert to USDT.');
  assert.deepEqual(s.commissionsPct, [6]);
  assert.ok(s.kitItems.length >= 3);
  assert.ok(s.layering.length >= 3);
  assert.equal(s.isMuleNetwork, true);
  const clean = muleSignals('Hello, your order has been delivered. Thank you.');
  assert.equal(clean.isMuleNetwork, false);
});

test('v6.0 trends: account-kit and layering detectors fire', () => {
  const keys = detectTrends('Full account kit venum: SIM, passbook, ATM card. Split into small amounts and convert to USDT, 4% commission.').map((t) => t.key);
  assert.ok(keys.includes('account_kit'));
  assert.ok(keys.includes('layering_instruction'));
});

test('v6.0 freeze packet: ranked queue, 1930 script, hash, officer gate', () => {
  const cases = [
    { id: 'c1', label: 'Investment', messages: [{ text: 'Send Rs 50,000 to hub@okaxis, 6% commission, account kit with SIM' }], extracted: [{ type: 'upi', value: 'hub@okaxis' }, { type: 'phone', value: '9876543210' }] },
    { id: 'c2', label: 'Job', messages: [{ text: 'Pay Rs 20,000 to hub@okaxis' }], extracted: [{ type: 'upi', value: 'hub@okaxis' }] },
  ];
  const packet = freezePacket({ cases, records: [] });
  assert.equal(packet.freezeQueue[0].value, 'hub@okaxis');
  assert.match(packet.freezeQueue[0].tier, /^P0/);
  assert.equal(packet.controllers[0].value, '9876543210');
  assert.ok(packet.callScript1930.join(' ').includes('1930') || packet.goldenHourNote.includes('1930'));
  assert.match(packet.sha256, /^[0-9a-f]{64}$/);
  assert.ok(packet.safety.includes('Officer verifies'));
  const text = freezePacketText(packet);
  assert.ok(text.includes('FREEZE QUEUE') && text.includes('hub@okaxis') && text.includes(packet.sha256));
  // Deterministic hash for same content (generatedAt excluded)
  assert.equal(freezePacket({ cases, records: [] }).sha256, packet.sha256);
});

test('v6.0 wiring: server endpoints + UI + version', () => {
  const root = path.join(__dirname, '..');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(server.includes('/api/freeze-packet') && server.includes('verifyOfficialChannel'));
  assert.ok(app.includes('govCheck') && app.includes('freeze-packet'));
  assert.ok(html.includes('id="freeze-packet"'));
  assert.ok(pkg.version >= '6.0.0', pkg.version);
});
