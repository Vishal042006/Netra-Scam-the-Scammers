'use strict';
// Real ML signal: multinomial Naive Bayes trained offline on the organic,
// public UCI SMS Spam Collection (Almeida & Hidalgo 2011, CC BY 4.0,
// DOI 10.24432/C5CC84) — 5,574 labelled messages. See training/ for the
// fetch+train loop and manifest. Holdout (stratified 80/20): accuracy
// 0.9776, spam precision 0.8882, spam recall 0.9533. English SMS only, so
// this is ONE signal for the officer — never a sole verdict, and Tanglish /
// voice transcripts rely on intent+tactics+feeds instead.
const model = require('./spam-model.json');

function tokens(text) {
  let t = String(text || '').toLowerCase();
  t = t.replace(/https?:\/\/\S+|www\.\S+/g, ' urltok ');
  t = t.replace(/\d[\d\s-]{6,}\d/g, ' phonetok ');
  t = t.replace(/[£$₹]\s?\d+/g, ' moneytok ');
  return t.match(/[a-z][a-z']{1,}/g) || [];
}

// Returns spam probability 0..1 plus the tokens that pushed it, so the
// officer sees WHY, not just a number.
function spamScore(text) {
  const toks = tokens(text);
  let logOdds = model.priorLogOdds;
  const hits = [];
  for (const w of toks) {
    const lo = model.tokenLogOdds[w];
    if (lo !== undefined) { logOdds += lo; if (Math.abs(lo) >= 1) hits.push({ token: w, logOdds: lo }); }
  }
  const p = 1 / (1 + Math.exp(-logOdds));
  hits.sort((a, b) => Math.abs(b.logOdds) - Math.abs(a.logOdds));
  return {
    spamProbability: +p.toFixed(4),
    label: p >= 0.8 ? 'likely-spam' : p >= 0.5 ? 'possible-spam' : 'likely-ham',
    tokensConsidered: toks.length,
    topTokens: hits.slice(0, 8),
    model: 'naive-bayes/uci-sms-spam',
    note: 'Trained on organic public labelled SMS (CC BY 4.0). Signal only — officer decides.',
  };
}
function spamModelInfo() {
  return { trainedOn: model.trainedOn, holdout: model.holdout, tokens: Object.keys(model.tokenLogOdds).length };
}
module.exports = { spamScore, spamModelInfo, tokens };
