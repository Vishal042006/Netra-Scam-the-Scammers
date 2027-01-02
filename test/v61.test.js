'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { detectTrends } = require('../src/incoming/trends');
const { verifyOfficialChannel, dangerousAttachments } = require('../src/incoming/govcheck');
const { recoveryPlan, urgency } = require('../src/incoming/recovery');

test('v6.1 trends: GhostPairing, Boss-Scam ZIP, investment withdrawal trap', () => {
  assert.ok(detectTrends('Hi, view the photo here, enter your mobile number to verify and share the pairing code').some(t => t.key === 'ghost_pairing'));
  assert.ok(detectTrends('RBI bank statement attached statement.zip please open. Boss: transfer to vendor account urgently, confidential').some(t => t.key === 'boss_scam_zip'));
  assert.ok(detectTrends('Trading group profit ready. Pay withdrawal tax first to release your profit. Guaranteed double money').some(t => t.key === 'investment_withdrawal_trap'));
  // no false fire on plain official text
  assert.equal(detectTrends('Your salary was credited. Check the official bank app.').length, 0);
});

test('v6.1 govcheck: RBI ZIP attachment + SEBI claim = impersonation, official SEBI ok', () => {
  const r = verifyOfficialChannel('RBI notice: download bank statement.zip and open it');
  assert.deepEqual(r.dangerousAttachments, ['statement.zip']);
  assert.equal(r.verdict, 'impersonation-likely');
  assert.ok(r.impersonationRisk >= 90);
  const ok = verifyOfficialChannel('Verify the adviser on https://sebi.gov.in before investing');
  assert.ok(ok.domains[0].official);
  assert.notEqual(ok.verdict, 'impersonation-likely');
  assert.deepEqual(dangerousAttachments('a.exe b.pdf c.rar'), ['a.exe', 'c.rar']);
});

test('v6.1 recovery: golden-hour ordering, pattern-specific P0, hash, no OTP ask', () => {
  const plan = recoveryPlan({ text: 'Pay withdrawal tax to release profit from trading app', hoursSinceLoss: 1, amountInr: 50000 });
  assert.equal(plan.urgency.tier, 'golden-hour');
  assert.match(plan.steps[0].detail, /withdrawal fee\/tax/);
  assert.ok(plan.steps.some(s => /Call 1930/.test(s.action)));
  assert.ok(plan.steps.some(s => /cybercrime\.gov\.in/.test(s.action)));
  assert.ok(plan.neverDo.some(x => /OTP/.test(x)));
  assert.match(plan.sha256, /^[a-f0-9]{64}$/);
  assert.match(plan.citizenStated.note, /not verified/);
  assert.equal(urgency(30).tier, 'within-5-days');
  assert.equal(urgency(null).tier, 'unknown-time');
  const ghost = recoveryPlan({ text: 'enter your number to view photo, pairing code', hoursSinceLoss: 3 });
  assert.ok(ghost.steps.some(s => /linked devices/i.test(s.action)));
});

test('v6.1 wiring: server endpoints + UI recovery + version', () => {
  const root = path.join(__dirname, '..');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(server.includes('/api/recovery') && server.includes('recoveryPlan'));
  assert.ok(app.includes('recovery plan'));
  assert.ok(['6.2.0','6.3.0','6.4.0','6.5.0','6.6.0','6.7.0','6.8.0','7.0.0','7.1.0'].includes(pkg.version));
});
