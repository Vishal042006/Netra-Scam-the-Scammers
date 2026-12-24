'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { extractAll, buildProfile } = require('../src/shared');

test('shared extraction joins patrol + honeypot + internship identifiers', () => {
  const { indicators, identifiers } = extractAll(
    'TCS internship sir, training fee Rs 4999 pay to hr.tcs@okaxis or visit https://tcs-jobs-fake.example.com, call 9876543210, telegram @tcs_hr_fake', 'm1');
  assert.ok(indicators.domains.length >= 1);
  assert.ok(identifiers.some((i) => i.type === 'upi'));
  assert.ok(identifiers.length >= 3);
});

test('shared profile cross-links patrol and honeypot, freeze list built', () => {
  const profile = buildProfile({
    records: [{ domain: 'fake-invest.example.com', upis: ['gang@okaxis'], phones: [], telegram: [], enrichment: { ips: ['1.2.3.4'] } }],
    clusters: [{ id: 'C1', domains: ['fake-invest.example.com'] }],
    cases: [{ id: 'case-1', label: 'Investment', classification: 'Investment fraud',
      extracted: [{ type: 'upi', value: 'gang@okaxis' }, { type: 'url', value: 'https://fake-invest.example.com/login' }] }],
  });
  assert.ok(profile.counts.nodes >= 4);
  assert.ok(profile.crossLinks.some((c) => c.label === 'gang@okaxis'));
  assert.ok(profile.freezeList.includes('gang@okaxis'));
});

test('unified server health + tabs served', async () => {
  const server = require('../server');
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  try {
    const health = await (await fetch(`http://127.0.0.1:${port}/api/health`)).json();
    assert.equal(health.status, 'ok'); assert.equal(health.app, 'netra');
    const html = await (await fetch(`http://127.0.0.1:${port}/`)).text();
    for (const tab of ['Check a link', 'Report a number', 'Officer', 'Live threat feed']) assert.ok(html.includes(tab), tab);
    assert.equal((html.match(/data-tab=/g)||[]).length, 3, 'exactly 3 main flows');
    const personas = await (await fetch(`http://127.0.0.1:${port}/api/personas`)).json();
    assert.ok(personas.length >= 3);
  } finally { server.close(); }
});
