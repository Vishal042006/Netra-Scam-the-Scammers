'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { feedIndicatorsToInputs } = require('../src/valai/data');
const { telephonyStatus, newOutboundCall, approveOutboundCall } = require('../src/call/outbound');

test('v5.5 feed intake adds no facts beyond the published indicator', () => {
  const [input] = feedIndicatorsToInputs([{ url: 'https://bad.example/login', source: 'OpenPhish community feed', fetchedAt: '2026-12-24T00:00:00Z' }]);
  assert.equal(input.complaint_id, null);
  assert.equal(input.wrapper, 'live-threat-feed');
  assert.doesNotMatch(input.text, /UPI|district|complaint|amount/i);
});

test('v5.5 unconnected voice provider leaves report queued', async () => {
  assert.match(telephonyStatus({}).mode, /not connected/);
  const c = newOutboundCall({ number: '+91 98765 43210', context: 'fake internship fee', reportedScam: true }, {});
  await assert.rejects(() => approveOutboundCall(c, { mode: 'live', lawfulAuthorization: true, env: {} }), /stays in the officer queue/);
  assert.equal(c.status, 'pending_approval');
  assert.equal(c.call.state, 'pending_approval');
});

test('v5.5 clean three-flow UI with honest connection status', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public/index.html'), 'utf8');
  assert.equal((html.match(/data-tab=/g) || []).length, 3);
  for (const text of ['Check a link', 'Report a number', 'Officer', 'status-strip', 'oc-timeline', 'Refresh live feed'])
    assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /Advanced tools|Simulate|Demo call|sample/i);
});
