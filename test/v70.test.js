'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { moneyGuard } = require('../src/incoming/moneyguard');
const { evidencePacket } = require('../src/incoming/evidencevault');

test('v7 money guard: trap payment = STOP with explained factors', () => {
  const g = moneyGuard({ text: 'URGENT account blocked, pay processing fee to release refund, share OTP', amountInr: 45000, usualAmountInr: 500, firstTimePayee: true });
  assert.match(g.decision, /STOP/);
  assert.ok(g.score >= 55);
  assert.equal(g.amountRatio, 90);
  assert.ok(g.factors.every((f) => f.points > 0 && f.detail));
  assert.ok(g.factors.some((f) => f.key === 'amount_anomaly'));
  assert.ok(g.factors.some((f) => f.key === 'secret_ask'));
});

test('v7 money guard: normal small payment = proceed with checks', () => {
  const g = moneyGuard({ text: 'Lunch money, thanks!', amountInr: 200, usualAmountInr: 500 });
  assert.match(g.decision, /PROCEED/);
  assert.ok(g.score < 30);
  assert.ok(g.checks.length >= 3);
});

test('v7 money guard: crypto rail + first-time payee raises risk honestly', () => {
  const a = moneyGuard({ text: 'send now', amountInr: 2000, method: 'card' });
  const b = moneyGuard({ text: 'send now', amountInr: 2000, method: 'crypto', firstTimePayee: true });
  assert.ok(b.score > a.score);
  assert.match(b.reversibility, /irreversible/);
});

test('v7 evidence vault: packet with drafts, defanged link, hash, golden hour', () => {
  const p = evidencePacket({ text: 'Pay fraud@okaxis via http://evil.example/pay or call 9876543210', amountInr: 45000, transactionTime: new Date(Date.now() - 30 * 60e3).toISOString() });
  assert.match(p.goldenHour, /golden hour/i);
  assert.ok(p.identifiers.some((i) => i.type === 'upi'));
  assert.match(p.drafts.bankDispute, /freeze \/ recall/);
  assert.match(p.drafts.ncrpComplaint, /evil\[.\]example/);
  assert.match(p.drafts.call1930Script, /1930|freeze/);
  assert.match(p.sha256, /^[a-f0-9]{64}$/);
  assert.match(p.note, /submits nothing/);
});

test('v7 wiring: version, endpoints, UI panel', () => {
  const root = path.join(__dirname, '..');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(['7.0.0','7.1.0'].includes(pkg.version));
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  for (const r of ['/api/money-guard', '/api/evidence-vault', '/api/impact']) assert.ok(server.includes(r), r);
  const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  assert.match(html, /Money Guard — before you pay/);
  assert.match(html, /Run live proof/);
  const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
  assert.match(app, /labelled test cases/);
});
