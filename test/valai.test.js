'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { extractIndicators, parseCSV, deobfuscate } = require('../src/valai/extract');
const { riskScore, paymentFlags, classify } = require('../src/valai/score');
const { clusterDomains, predictDomains } = require('../src/valai/cluster');
const { parseOpenPhish, parsePhishTank, loadCache } = require('../src/valai/feeds');
const { runPipeline, rescueVerdict } = require('../src/valai/pipeline');
const { feedIndicatorsToInputs } = require('../src/valai/data');

test('extraction: url, upi, telegram, phone', () => {
  const i = extractIndicators('Invest at https://growwealth-trade.in/x pay growwealth.pay@okaxis telegram @growwealth_tips call 9876543210');
  assert.deepStrictEqual(i.domains, ['growwealth-trade.in']);
  assert.deepStrictEqual(i.upis, ['growwealth.pay@okaxis']);
  assert.deepStrictEqual(i.telegram, ['@growwealth_tips']);
  assert.deepStrictEqual(i.phones, ['9876543210']);
});
test('extraction: obfuscation hxxp + spaced domain + [.]', () => {
  const i = extractIndicators('open hxxp://grow wealth trade . in or sbi-kyc[.]xyz now');
  assert.ok(i.domains.includes('growwealthtrade.in'), JSON.stringify(i.domains));
  assert.ok(i.domains.includes('sbi-kyc.xyz'));
  assert.strictEqual(deobfuscate('hxxps://a[.]b'), 'https://a.b');
});
test('csv parse with quoted commas', () => {
  const rows = parseCSV('complaint_id,date,crime additional information,amount\nC1,2026-12-20,"Paid, then blocked. Link https://bad-site.xyz",5000');
  assert.strictEqual(rows.length, 1);
  assert.match(rows[0].text, /bad-site/);
  assert.strictEqual(rows[0].amount, '5000');
});
test('scoring: feed-listed + flags = critical, whitelist = 0', () => {
  const r = riskScore({ domain: 'growwealth-trade.in', text: 'guaranteed returns, pay UPI, withdrawal fee, telegram group',
    feedListed: 'OpenPhish', complaintCount: 3, enrichment: {} });
  assert.ok(r.score >= 70, 'score ' + r.score);
  assert.ok(r.reasons.length >= 3);
  assert.strictEqual(riskScore({ domain: 'sbi.co.in', whitelisted: true, text: 'otp' }).score, 0);
  assert.ok(paymentFlags('share OTP now').length >= 1);
  assert.match(classify('CBI digital arrest warrant'), /Digital arrest/);
});
test('clustering: shared UPI links domains', () => {
  const mk = (domain, upis) => ({ domain, upis, phones: [], telegram: [], enrichment: {}, risk: { score: 80 }, complaintCount: 1, fraudType: 'x' });
  const { clusters } = clusterDomains([mk('a-site.xyz', ['x@okaxis']), mk('b-site.xyz', ['x@okaxis']), mk('lonely.com', [])]);
  assert.strictEqual(clusters.length, 1);
  assert.deepStrictEqual(clusters[0].domains.sort(), ['a-site.xyz', 'b-site.xyz']);
});
test('predictive patrol generates typosquats', () => {
  const p = predictDomains('growwealth1.in');
  assert.ok(p.includes('growwealth2.in'));
  assert.ok(p.some((d) => d.endsWith('.online')));
  assert.ok(!p.includes('growwealth1.in'));
});
test('feed parsers + real cached snapshot exists', () => {
  assert.strictEqual(parseOpenPhish('https://bad.example/x\nnot a url\nhttps://bad2.example/', 10).length, 2);
  assert.strictEqual(parsePhishTank('phish_id,url,phish_detail_url\n1,https://bad.example/,x', 10)[0].url, 'https://bad.example/');
  const cache = loadCache();
  assert.ok(cache && cache.indicators.length >= 30, 'cached real OpenPhish snapshot');
  assert.match(cache.source, /OpenPhish/);
});
test('pipeline: published feed indicators only, no invented facts', async () => {
  const cache = loadCache();
  const inputs = feedIndicatorsToInputs(cache.indicators.slice(0, 12).map((i) => ({ ...i, fetchedAt: cache.fetchedAt, cached: true })));
  const out = await runPipeline(inputs, { liveDns: false });
  assert.ok(out.records.length >= 8);
  assert.ok(out.records.every((r) => r.source && r.wrapper === 'live-threat-feed'));
  assert.ok(out.records.every((r) => r.complaintCount === 0 && r.district === null));
  assert.ok(out.records.every((r) => !r.upis.length && !r.phones.length && !r.telegram.length));
  assert.deepStrictEqual(out.heat, []);
  assert.strictEqual(out.stats.complaints, 0);
  assert.ok(out.stats.indicators >= 8);
  assert.ok(out.records[0].enrichment.evidenceHash.length === 64);
});
test('rescue verdict: scam script = danger, official = safe-ish', () => {
  const v = rescueVerdict('CBI digital arrest! Transfer to safe account, share OTP, guaranteed returns pay UPI now https://sbi-kyc-update.xyz');
  assert.strictEqual(v.verdict, 'danger');
  const ok = rescueVerdict('Check balance at https://sbi.co.in');
  assert.strictEqual(ok.verdict, 'likely-safe');
});
