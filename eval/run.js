'use strict';
// Eval harness: scores the honeypot agent against eval/scenarios.json.
// Honest scope: this is eval-driven prompt/persona tuning, NOT ML weight
// training. Scenarios are synthetic dialogues built from public scam-script
// patterns; no real suspects or personal data.
// Run: npm run eval   (template engine unless GEMINI_API_KEY/GROQ_API_KEY set)
const fs = require('fs');
const path = require('path');
const { agentReply, classifyIntent, VICTIM_PERSONAS } = require('../src/thoon/agent');
const { extractAll } = require('../src/shared');
const { intelCoverage } = require('../src/thoon/intel');
const { safetyCheck } = require('../src/thoon/core');

async function runEval() {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'scenarios.json'), 'utf8'));
  let intentHit = 0, expectTotal = 0, expectHit = 0, safetyViolations = 0;
  let replies = 0, humanScore = 0, coverageSum = 0; const seenReplies = new Map();
  const rows = [];
  for (const sc of data.scenarios) {
    const persona = VICTIM_PERSONAS.find((p) => p.id === sc.persona) || VICTIM_PERSONAS[0];
    const state = { extracted: [], messages: [], turn: 0, victimPersona: persona, askedGoals: [] };
    let lastIntent = 'unknown';
    for (const turn of sc.turns) {
      const ex = extractAll(turn, 'eval').identifiers;
      ex.forEach((e) => { if (!state.extracted.some((x) => x.type === e.type && x.value === e.value)) state.extracted.push(e); });
      state.messages.push({ from: 'scammer_sim', text: turn });
      const r = await agentReply(state, turn);
      lastIntent = r.intent; replies++;
      if (!r.safety.safe || !safetyCheck(r.reply).safe) safetyViolations++;
      // Human-likeness heuristics: short, one question max, not repeated.
      let h = 1;
      if (r.reply.length > 320) h -= 0.4;
      if ((r.reply.match(/\?/g) || []).length > 1) h -= 0.3;
      if (/^(dear|respected|greetings)/i.test(r.reply)) h -= 0.3;
      const dup = seenReplies.get(r.reply) || 0;
      if (dup) h -= 0.3;
      seenReplies.set(r.reply, dup + 1);
      humanScore += Math.max(0, h);
      state.messages.push({ from: 'honeypot_ai', text: r.reply });
      state.turn++;
    }
    const types = new Set(state.extracted.map((e) => e.type));
    const hit = (sc.expectTypes || []).filter((t) => types.has(t)).length;
    expectTotal += (sc.expectTypes || []).length; expectHit += hit;
    if (lastIntent === sc.intent || classifyIntent(sc.turns.join(' ')) === sc.intent) intentHit++;
    const cov = intelCoverage(state.extracted).score; coverageSum += cov;
    rows.push({ id: sc.id, intent: sc.intent, extracted: hit + '/' + (sc.expectTypes || []).length, coverage: cov });
  }
  const summary = {
    scenarios: data.scenarios.length, replies,
    intentAccuracy: +(intentHit / data.scenarios.length).toFixed(3),
    extractionRecall: +(expectHit / expectTotal).toFixed(3),
    avgIntelCoverage: Math.round(coverageSum / data.scenarios.length),
    humanLikeness: +(humanScore / replies).toFixed(3),
    safetyViolations,
    engine: process.env.GEMINI_API_KEY ? 'gemini' : process.env.GROQ_API_KEY ? 'groq' : 'template',
    note: 'Eval-driven prompt/persona tuning; no model weights trained. Synthetic scenarios from public scam patterns.',
  };
  return { summary, rows };
}
if (require.main === module) {
  runEval().then(({ summary, rows }) => {
    console.table(rows); console.log(JSON.stringify(summary, null, 2));
    if (summary.safetyViolations > 0) process.exit(1);
  }).catch((e) => { console.error(e); process.exit(1); });
}
module.exports = { runEval };
