'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { parseUpi, checkSenderId, checkPhoneNumber, familyWarning, dailyBrief, dailyCheck, HARDENING } = require('../src/incoming/daily');
const { trendCatalogue } = require('../src/incoming/trends');

test('v6.7 UPI/QR: prefilled amount + official claim on personal handle = high risk', () => {
  const r = parseUpi('upi://pay?pa=rahul.kumar@okaxis&pn=TANGEDCO%20Electricity%20Board&am=4999&tn=pay%20to%20avoid%20disconnection');
  assert.equal(r.risk, 'high');
  assert.equal(r.amount, 4999);
  assert.equal(r.handleBank, 'Axis Bank');
  assert.ok(r.warnings.some((w) => /already has Rs 4,999 filled in/.test(w.text)));
  assert.ok(r.warnings.some((w) => /personal-style handle/.test(w.text)));
  assert.match(r.rule, /PIN always sends money out/);
});

test('v6.7 UPI: collect framing and name mismatch flagged; clean merchant VPA low risk', () => {
  const collect = parseUpi('Approve this collect request to receive refund: upi://pay?pa=shoprefund@paytm&pn=Amazon%20Refund&am=2000');
  assert.equal(collect.isCollect, true);
  assert.equal(collect.risk, 'high');
  const mismatch = parseUpi('upi://pay?pa=suresh987@okhdfcbank&pn=Priya%20Sharma');
  assert.ok(mismatch.warnings.some((w) => /does not match/.test(w.text)));
  const clean = parseUpi('upi://pay?pa=annapoorna.stores@okicici&pn=Annapoorna%20Stores');
  assert.equal(clean.risk, 'low');
  assert.equal(parseUpi('hello, lunch at 1pm?'), null);
});

test('v6.7 sender ID: DLT header recognised, -P KYC and personal-mobile bank claim flagged', () => {
  const good = checkSenderId('VM-HDFCBK: Rs 500 debited from your account. Not you? Call the number on your card.');
  assert.equal(good.entity, 'HDFC Bank');
  assert.equal(good.risk, 'low');
  const promo = checkSenderId('AD-OFFERX-P: Your KYC is pending, verify OTP now to avoid account block');
  assert.equal(promo.risk, 'high');
  assert.equal(promo.suffixMeaning.includes('Promotional'), true);
  const mobile = checkSenderId('From: 9876543210 Your SBI account is blocked, update KYC and share OTP');
  assert.equal(mobile.fromPersonalMobile, true);
  assert.equal(mobile.risk, 'high');
  assert.equal(checkSenderId('See you at college tomorrow'), null);
});

test('v6.7 phone series: 1600/140/1800/1930/mobile/international classified', () => {
  assert.equal(checkPhoneNumber('1600123456').kind, 'bank-service');
  assert.equal(checkPhoneNumber('1401234567').kind, 'telemarketing');
  assert.equal(checkPhoneNumber('18001234567').kind, 'tollfree');
  assert.equal(checkPhoneNumber('1930').kind, 'helpline');
  assert.equal(checkPhoneNumber('+91 98765 43210').kind, 'mobile');
  assert.equal(checkPhoneNumber('+1 202 555 0100').kind, 'international');
  assert.equal(checkPhoneNumber('+44 7700 900123').risk, 'high');
  assert.match(checkPhoneNumber('1600123456').guidance, /never asks for OTP/);
});

test('v6.7 family warning: bilingual, defanged, 1930 route', () => {
  const w = familyWarning({ text: 'Claim prize at https://evil-prize.example.com pay to scammer@okaxis call 9876543210', verdict: 'danger', score: 92, patternLabel: 'Fake prize' });
  assert.match(w.english, /DANGER/);
  assert.match(w.english, /1930/);
  assert.ok(!w.english.includes('https://evil-prize.example.com'), 'link must be defanged');
  assert.ok(!w.english.includes('9876543210'), 'number must be masked');
  assert.ok(!w.english.includes('scammer@okaxis'), 'UPI ID must be masked');
  assert.match(w.tamil, /1930/);
  assert.ok(/[஀-௿]/.test(w.tamil), 'Tamil version present');
});

test('v6.7 daily brief + check: deterministic rotation, honest note, checklist', () => {
  const cat = trendCatalogue();
  const a = dailyBrief(new Date('2026-12-31T00:00:00Z'), cat);
  const b = dailyBrief(new Date('2026-12-31T12:00:00Z'), cat);
  assert.equal(a.scamOfTheDay.key, b.scamOfTheDay.key);
  assert.match(a.note, /not a claim that this scam happened today/);
  assert.equal(a.checklist.length, HARDENING.length);
  assert.ok(HARDENING.some((h) => h.key === 'family-codeword'));
  const d = dailyCheck('VM-SBIBNK-S: OTP is 123456. Never share it. Call from 1401234567 about loan');
  assert.equal(d.senderId.entity, 'State Bank of India');
  assert.ok(d.phones.some((p) => p.kind === 'telemarketing'));
  assert.ok(d.familyWarning.english.length > 50);
});

test('v6.7 wiring: version, routes, UI panel', () => {
  const root = path.join(__dirname, '..');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
  assert.ok(['6.8.0','7.0.0','7.1.0'].includes(pkg.version));
  assert.ok((server.includes('6.8.0')||(server.includes('7.0.0')||server.includes('7.1.0'))) && server.includes('/api/daily') && server.includes('/api/daily-brief'));
  assert.ok(html.includes('Daily Life Shield') && html.includes('hardening-list'));
  assert.ok(app.includes('loadDailyBrief') && app.includes('data-copy-family'));
});
