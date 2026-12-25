'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { detectTrends, trendCatalogue } = require('../src/incoming/trends');
const { checkText, FEEDS, _resetMemo } = require('../src/incoming/feedcheck');
const { officerActions } = require('../src/incoming/actions');
const { incomingRisk, publicForward } = require('../src/incoming/incoming');

test('v5 trends: courier/customs, TRAI, loan-app, remote-access detected', () => {
  assert.ok(detectTrends('FedEx parcel with drugs seized at Mumbai customs, press 1')
    .some((t) => t.key === 'courier_customs'));
  assert.ok(detectTrends('TRAI: your SIM will disconnect in 2 hours, Aadhaar linked to crime')
    .some((t) => t.key === 'trai_sim'));
  assert.ok(detectTrends('Instant loan no documents, just contacts permission, processing fee pay')
    .some((t) => t.key === 'loan_app_harassment'));
  assert.ok(detectTrends('Refund ku AnyDesk install panni screen share pannunga')
    .some((t) => t.key === 'remote_access_care'));
  assert.equal(trendCatalogue().length, 11);
  const r = incomingRisk('FedEx parcel drugs customs seized, urgent, pay Rs 50000 to verify@okhdfc');
  assert.equal(r.verdict, 'danger');
  assert.ok(r.trendAdvice.join(' ').includes('1930'));
});

test('v5 dual feed: OpenPhish + URLhaus merged, match names its feed', async () => {
  assert.equal(FEEDS.length, 2);
  _resetMemo();
  const r = await checkText('click https://evil.example.com/a', {
    fetchFn: async (u) => ({ ok: true,
      text: async () => u.includes('urlhaus')
        ? 'https://evil.example.com/a\n' : 'https://other.example.net/\n' }) });
  assert.equal(r.feedListed, true);
  assert.equal(r.matched[0].feed, 'URLhaus (abuse.ch) recent');
  assert.deepEqual(r.feed.feeds, ['OpenPhish community feed', 'URLhaus (abuse.ch) recent']);
  assert.equal(r.feed.cached, false);
  // one feed down -> other still works, honestly labelled
  _resetMemo();
  const r2 = await checkText('click https://evil.example.com/a', {
    fetchFn: async (u) => u.includes('urlhaus')
      ? { ok: false, status: 401, text: async () => '' }
      : { ok: true, text: async () => 'https://evil.example.com/a\n' } });
  assert.equal(r2.feedListed, true);
  assert.deepEqual(r2.feed.feeds, ['OpenPhish community feed']);
  _resetMemo();
});

test('v5 officer action pack: freeze first, Chakshu, takedown, approval gate', () => {
  const c = { id: 'case-x', incomingRisk: { verdict: 'danger',
      script: { script: 'Courier / parcel-held script' },
      trends: [{ key: 'courier_customs' }] },
    extracted: [
      { type: 'upi', value: 'verify@okhdfc' },
      { type: 'phone', value: '9876543210' },
      { type: 'url', value: 'https://fedex-customs-verify.xyz/pay' },
      { type: 'crypto_wallet', value: 'TXYZ123' }] };
  const pack = officerActions(c, {
    feedCheck: { matched: [{ domain: 'fedex-customs-verify.xyz' }],
      lookalikes: [], feed: { source: 'URLhaus (abuse.ch) recent' } },
    moneyTrailResult: { freezeCandidates: [{ value: 'verify@okhdfc', sightings: 3 }] } });
  assert.equal(pack.goldenHour, true);
  assert.equal(pack.actions[0].priority, 1);
  assert.ok(pack.actions[0].channel.includes('1930'));
  assert.ok(pack.actions.some((a) => a.channel.includes('Chakshu') && a.target === '9876543210'));
  assert.ok(pack.actions.some((a) => a.action.includes('Takedown') && a.channel.includes('79(3)(b)')));
  assert.ok(pack.actions.some((a) => a.action.includes('mule hub')));
  assert.ok(pack.actions.every((a) => a.officerApprovalRequired === true));
  assert.ok(pack.note.includes('contacts nobody'));
});

test('v5 public forward: TRAI script verdict danger, still officer-gated', async () => {
  const store = {};
  const r = await publicForward(store, {
    text: 'TRAI notice: SIM disconnect in 2 hours. Call 9988776655 immediately',
    reporter: 'public', channel: 'whatsapp' }, {}, { env: {} });
  assert.equal(r.verdict, 'danger');
  assert.ok(r.trends.some((t) => t.key === 'trai_sim'));
  assert.equal(r.case.status, 'pending_approval');
});
