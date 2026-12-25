'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { VICTIM_PERSONAS, classifyIntent, engineStatus } = require('../src/thoon/agent');
const { spamScore, spamModelInfo } = require('../src/thoon/spam');
const { extract, safetyCheck } = require('../src/thoon/core');
const { detectTactics } = require('../src/thoon/intel');
const { incomingRisk } = require('../src/incoming/incoming');
const fs = require('fs'); const path = require('path');

test('v5.7: 12 personas, each with a distinct voice profile', () => {
  assert.strictEqual(VICTIM_PERSONAS.length, 12);
  const labels = new Set(VICTIM_PERSONAS.map((p) => p.voice.label));
  assert.strictEqual(labels.size, 12);
  for (const p of VICTIM_PERSONAS) {
    assert.ok(p.voice.lang && p.voice.pitch > 0 && p.voice.rate > 0, p.id);
  }
  assert.strictEqual(engineStatus().victimPersonas.length, 12);
});
test('v5.7: NB spam model trained on organic UCI SMS, holdout strong', () => {
  const info = spamModelInfo();
  assert.strictEqual(info.trainedOn.messages, 5574);
  assert.strictEqual(info.trainedOn.license, 'CC BY 4.0');
  assert.ok(info.holdout.accuracy > 0.95 && info.holdout.spamRecall > 0.9);
  assert.strictEqual(spamScore('Congratulations you won free cash prize claim now').label, 'likely-spam');
  assert.strictEqual(spamScore('Hi amma reached home will call after dinner').label, 'likely-ham');
});
test('v5.7: new intents + tactics', () => {
  assert.strictEqual(classifyIntent('private video leak viral pay or upload'), 'sextortion');
  assert.strictEqual(classifyIntent('FASTag toll penalty challan pay'), 'toll_fastag');
  assert.strictEqual(classifyIntent('pension stop life certificate update'), 'pension_govt');
  assert.strictEqual(classifyIntent('house rent advance token owner army'), 'rental_advance');
  assert.ok(detectTactics('we will leak and blackmail you').some((t) => t.key === 'blackmail_threat'));
});
test('v5.7: extraction — wa.me, obfuscated email, lakh, masked account, new UPI handles', () => {
  const ids = extract('pay shop@okyesbank wa.me/919876543210 amount 2.5 lakh account xxxx4521 hr [at] jobs [dot] com', 'x');
  const types = ids.map((i) => i.type + ':' + i.value);
  assert.ok(types.includes('upi:shop@okyesbank'));
  assert.ok(types.includes('phone:9876543210'));
  assert.ok(types.includes('email:hr@jobs.com'));
  assert.ok(!ids.some((i) => i.type === 'bank_account_claim' && i.value === '919876543210'));
});
test('v5.7: safety gate blocks blackmail negotiation + meeting commitment', () => {
  assert.strictEqual(safetyCheck('Please do not share the video, delete the video please').safe, false);
  assert.strictEqual(safetyCheck('I will come and meet you, photo anupuren').safe, false);
  assert.strictEqual(safetyCheck('Sir family kitta ketutu solren, neenga yaar?').safe, true);
});
test('v5.7: datasets manifest labels organic vs synthetic honestly', () => {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '../training/datasets.json'), 'utf8'));
  assert.ok(m.datasets.some((d) => d.kind.includes('organic') && d.license.includes('CC BY')));
  assert.ok(m.datasets.some((d) => d.kind.includes('SYNTHETIC')));
  const sc = JSON.parse(fs.readFileSync(path.join(__dirname, '../eval/scenarios.json'), 'utf8'));
  assert.strictEqual(sc.scenarios.length, 72);
});
test('v5.7: incoming risk carries spam-model signal, capped', () => {
  const r = incomingRisk('Congratulations you won free cash prize claim now pay fee to prize@ybl', null);
  assert.ok(r.spam && r.spam.spamProbability > 0.9);
  assert.ok(r.reasons.some((x) => x.includes('Spam model')));
});
