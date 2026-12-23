'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { detectTrends, trendCatalogue } = require('../src/incoming/trends');
const { checkText, _resetMemo } = require('../src/incoming/feedcheck');
const { moneyTrail, amountsIn } = require('../src/incoming/moneytrail');
const { classifyScamScript, incomingRisk, publicForward } = require('../src/incoming/incoming');
const { loadCache } = require('../src/valai/feeds');

test('v4 trends: APK lure / mule rent / deepfake family / UPI collect detected with advice', () => {
  assert.equal(detectTrends('Wedding invitation Shaadi_Card.apk install panni paarunga')[0].key, 'apk_malware');
  assert.equal(detectTrends('RTO challan pending, e-challan app download pannunga')[0].key, 'apk_malware');
  assert.equal(detectTrends('Unga bank account rent ku kudunga, 5% commission')[0].key, 'mule_recruitment');
  assert.ok(detectTrends('Amma naan trouble la iruken, idhu en new number save pannu, urgent panam anupu')
    .some((t) => t.key === 'deepfake_family'));
  assert.ok(detectTrends('Collect request approve panna panam receive aagum, PIN enter pannunga')
    .some((t) => t.key === 'upi_collect'));
  assert.equal(detectTrends('Tomorrow meeting 10am').length, 0);
  assert.ok(trendCatalogue().length >= 5);
  const r = incomingRisk('Shaadi_Card.apk install pannunga urgent');
  assert.equal(r.verdict, 'danger'); assert.ok(r.trendAdvice[0].includes('install pannaadheenga'));
  assert.ok(classifyScamScript('account rent commission').trends.length >= 1);
});

test('v4 feedcheck: cached organic snapshot matches listed domain, lookalike flagged', async () => {
  _resetMemo();
  const cache = loadCache();
  assert.ok(cache.indicators.length >= 50, 'real OpenPhish snapshot present');
  const listedUrl = cache.indicators[0].url;
  const r = await checkText('Indha link click pannunga ' + listedUrl, { live: false });
  assert.equal(r.feedListed, true);
  assert.equal(r.feed.cached, true);
  assert.ok(r.feed.fetchedAt);
  const clean = await checkText('Meeting tomorrow, no links', { live: false });
  assert.equal(clean.feedListed, false);
  const look = await checkText('Pay at https://sbi-kyc-verify.xyz/login', { live: false });
  assert.ok(look.lookalikes.some((l) => l.brand === 'sbi'));
  // live path with injected fetch (no network in test)
  _resetMemo();
  const live = await checkText('go https://evil.example.com/x', {
    fetchFn: async () => ({ ok: true, text: async () => 'https://evil.example.com/x\nhttps://other.example.net/\n' }) });
  assert.equal(live.feedListed, true); assert.equal(live.feed.cached, false);
  _resetMemo();
});

test('v4 money trail: repeat UPI across cases ranks as freeze hub, amounts summed', () => {
  assert.deepEqual(amountsIn('Rs 3,500 pay, ₹4999 deposit'), [3500, 4999]);
  const cases = [
    { id: 'c1', label: 'internship', messages: [{ text: 'Pay Rs 3,500 to hr@okaxis' }],
      extracted: [{ type: 'upi', value: 'hr@okaxis' }, { type: 'phone', value: '9876543210' }] },
    { id: 'c2', label: 'investment', messages: [{ text: 'Deposit ₹50,000 to hr@okaxis, USDT wallet' }],
      extracted: [{ type: 'upi', value: 'hr@okaxis' }, { type: 'crypto_wallet', value: 'TXYZ123' }] },
  ];
  const t = moneyTrail({ cases, records: [{ domain: 'fake.xyz', upis: ['hr@okaxis'] }] });
  assert.equal(t.totalAmountMentionedInr, 53500);
  assert.equal(t.freezeCandidates[0].value, 'hr@okaxis');
  assert.ok(t.freezeCandidates[0].freezeScore >= 80);
  assert.ok(t.freezeCandidates[0].reasons.join(' ').includes('mule hub'));
  assert.equal(t.counts.repeatHubs, 1);
  assert.ok(t.controllers.some((n) => n.type === 'phone'));
});

test('v4 public forward: APK trend advice returned, still pending officer approval', async () => {
  const store = {};
  const r = await publicForward(store, {
    text: 'PM Kisan instalment vandhiruku, PMKisan.apk install panni check pannunga, call 9988776655',
    reporter: 'public', channel: 'whatsapp' }, {}, { env: {} });
  assert.equal(r.verdict, 'danger');
  assert.ok(r.trends.some((t) => t.key === 'apk_malware'));
  assert.ok(r.trendAdvice.join(' ').includes('1930'));
  assert.equal(r.case.status, 'pending_approval');
});
