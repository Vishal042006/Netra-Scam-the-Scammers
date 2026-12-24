'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { agentReply, planGoal, VICTIM_PERSONAS, buildPrompt } = require('../src/thoon/agent');
const { extract, safetyCheck } = require('../src/thoon/core');
const { intelCoverage, detectTactics, languageOf } = require('../src/thoon/intel');
const { buildTrace, behaviourProfile } = require('../src/thoon/trace');
const { policeReport } = require('../src/thoon/internship');
const { runEval } = require('../eval/run');

test('v5.6 extraction: amount, company, designation, network, case, deadline', () => {
  const e = extract('I am Inspector Verma from WealthGrowth, senior manager Arun Kumar, pay Rs 5000 to wealthgrow@okaxis within 30 minutes, account holder name Rajesh Kumar, branch in Madurai, case no CBI/2026/441', 'm1');
  const types = new Set(e.map((x) => x.type));
  for (const t of ['upi', 'amount_demand', 'alias', 'designation_claim', 'company_claim',
    'network_contact', 'account_holder_claim', 'branch_claim', 'case_number_claim', 'deadline_claim'])
    assert.ok(types.has(t), t);
  assert.equal(e.find((x) => x.type === 'account_holder_claim').value, 'Rajesh Kumar');
});

test('v5.6 extraction: obfuscated phone, URL tracking numbers ignored', () => {
  const e = extract('call 9 8 7 6 5 4 3 2 1 0 or https://x.top/login?ref=9000011111', 'm2');
  assert.deepEqual(e.filter((x) => x.type === 'phone').map((x) => x.value), ['9876543210']);
});

test('v5.6 safety: commitment, identity reveal, PAN blocked; refusal allowed', () => {
  assert.equal(safetyCheck('seri sir pay panren').safe, false);
  assert.equal(safetyCheck('I am an AI, sorry').safe, false);
  assert.equal(safetyCheck('my PAN is ABCDE1234F').safe, false);
  assert.equal(safetyCheck('OTP share panna koodadhu sir, bayama iruku').safe, true);
});

test('v5.6 tactics + language mirroring + objection goals', () => {
  assert.ok(detectTactics('do not tell anyone, share OTP urgent').some((t) => t.key === 'secrecy'));
  assert.equal(languageOf('Sir konjam time kudunga, veetla ketutu solren'), 'tanglish');
  assert.equal(languageOf('Your loan is approved. Pay the fee.'), 'english');
  assert.equal(planGoal({ extracted: [], turn: 1, askedGoals: [] }, 'Send Aadhaar photo').key, 'refuse_document');
  assert.equal(planGoal({ extracted: [], turn: 1, askedGoals: [] }, 'Scan QR code to receive advance').key, 'refuse_qr');
  assert.equal(planGoal({ extracted: [], turn: 1, askedGoals: [] }, 'Do not tell your family').key, 'break_secrecy');
});

test('v5.6 coverage drives planner, never re-asks captured intel', () => {
  const cov = intelCoverage([{ type: 'upi', value: 'x@okaxis' }, { type: 'alias', value: 'Raj' }]);
  assert.equal(cov.score, 40);
  assert.ok(!cov.missing.some((m) => m.key === 'payment'));
  const g = planGoal({ extracted: [{ type: 'upi', value: 'x@okaxis' }, { type: 'alias', value: 'Raj' }],
    turn: 3, askedGoals: [] }, 'hello sir');
  assert.notEqual(g.key, 'payment'); assert.notEqual(g.key, 'identity');
});

test('v5.6 agent: English mirror, metadata, anti-repeat', async () => {
  const st = { extracted: [], messages: [], turn: 0, victimPersona: VICTIM_PERSONAS[3], askedGoals: [] };
  const r1 = await agentReply(st, 'Your loan of 2 lakh is approved. Pay processing fee.');
  assert.equal(r1.language, 'english'); assert.ok(r1.coverage); assert.ok(r1.phase);
  assert.match(r1.reply, /sir|family|details/i);
  st.turn++;
  const r2 = await agentReply(st, 'Share OTP to verify your account immediately');
  assert.equal(r2.goalKey, 'refuse_credential'); assert.equal(r2.safety.safe, true);
  assert.notEqual(r1.reply, r2.reply);
});

test('v5.6 prompt carries checklist, tactics, phase, mirror rule', () => {
  const p = buildPrompt(VICTIM_PERSONAS[0], { messages: [], extracted: [], turn: 2,
    emotion: { trust: .3, fear: .5, interest: .4, confusion: .4 } },
    'do not tell anyone, pay now', 'digital_arrest', { key: 'break_secrecy', ask: 'insist on family' });
  assert.match(p, /INTEL STILL MISSING/); assert.match(p, /PRESSURE THEY ARE USING/);
  assert.match(p, /mirror their register/); assert.match(p, /never promise to pay/);
});

test('v5.6 trace: shared UPI hub, exposure action, behaviour profile', () => {
  const mk = (id, extra) => ({ id, label: id, classification: 'x', platform: 'WhatsApp',
    messages: [{ id: id + 'm', from: 'scammer_sim', text: 'urgent do not tell, pay fee', t: '2026-12-24T10:00:00Z' }],
    extracted: [{ type: 'upi', value: 'gang@okaxis', sourceMessageId: id + 'm', evidence: 'pay gang@okaxis' }, ...extra] });
  const cases = [mk('c1', [{ type: 'phone', value: '9876543210', evidence: 'call' }]),
                 mk('c2', [{ type: 'url', value: 'https://gang-win.xyz/x', evidence: 'link' }])];
  const trace = buildTrace(cases, [{ domain: 'gang-win.xyz', upis: ['gang@okaxis'], phones: [], enrichment: { ips: [] } }]);
  const hub = trace.hubs.find((h) => h.label === 'gang@okaxis');
  assert.ok(hub); assert.equal(hub.caseCount, 2); assert.equal(hub.priority, 'P1-freeze-hub');
  assert.ok(trace.exposure.some((e) => e.identifier === 'gang@okaxis' && /Freeze/.test(e.action)));
  const b = behaviourProfile(cases[0]);
  assert.ok(b.pressureScore >= 50); assert.ok(b.tactics.some((t) => t.key === 'secrecy'));
});

test('v5.6 police report: coverage, tactics, evidence table, timeline', () => {
  const c = { id: 'c9', classification: 'x', platform: 'WhatsApp',
    messages: [{ from: 'scammer_sim', text: 'urgent pay Rs 5000 to gang@okaxis', t: '2026-12-24T10:00:00Z' }],
    extracted: extract('I am Rajesh, pay Rs 5000 to gang@okaxis within 30 minutes', 'm1') };
  const r = policeReport(c, []);
  assert.ok(r.intelCoverage.score > 0); assert.ok(r.evidenceTable.length >= 3);
  assert.ok(r.timeline.length === 1); assert.ok(r.amountsMentioned.length >= 1);
});

test('v5.6 eval harness: recall high, zero safety violations', async () => {
  const { summary } = await runEval();
  assert.equal(summary.safetyViolations, 0);
  assert.ok(summary.extractionRecall >= 0.95, JSON.stringify(summary));
  assert.ok(summary.intentAccuracy >= 0.95);
  assert.ok(summary.avgIntelCoverage >= 60);
});
