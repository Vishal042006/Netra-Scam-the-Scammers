'use strict';
// Continuous training loop (honest scope):
//  1. Fetch ORGANIC public labelled datasets (UCI SMS Spam CC BY 4.0,
//     UCI Phishing Websites, OpenPhish live feed) — labelled in datasets.json.
//  2. Train a real multinomial Naive Bayes spam model; holdout metrics printed.
//  3. Write derived weights only (src/thoon/spam-model.json) — no raw messages.
// Synthetic eval dialogues (eval/scenarios.json) are NEVER mixed into training
// and never claimed real. LLM persona tuning is prompt/few-shot + eval, not
// weight training. Run: npm run train   (needs internet; ~200KB downloads)
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const SOURCES = [
  { name: 'sms', url: 'https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip' },
  { name: 'phishing', url: 'https://archive.ics.uci.edu/static/public/327/phishing+websites.zip' },
  { name: 'openphish', url: 'https://openphish.com/feed.txt' },
];
function tokens(t) {
  t = String(t).toLowerCase().replace(/https?:\/\/\S+|www\.\S+/g, ' urltok ')
    .replace(/\d[\d\s-]{6,}\d/g, ' phonetok ').replace(/[£$₹]\s?\d+/g, ' moneytok ');
  return t.match(/[a-z][a-z']{1,}/g) || [];
}
async function main() {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'netra-train-'));
  const files = {};
  for (const s of SOURCES) {
    const r = await fetch(s.url); if (!r.ok) throw new Error(s.name + ' fetch ' + r.status);
    files[s.name] = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(path.join(tmp, s.name), files[s.name]);
    console.log(s.name, files[s.name].length, 'bytes sha256',
      crypto.createHash('sha256').update(files[s.name]).digest('hex').slice(0, 16));
  }
  // unzip via python3 stdlib (no npm deps in this project)
  const py = `
import zipfile,sys,collections,json
z=zipfile.ZipFile(sys.argv[1]); rows=[]
for line in z.read('SMSSpamCollection').decode('utf-8',errors='replace').splitlines():
    if '\\t' in line:
        lab,txt=line.split('\\t',1); rows.append([lab.strip(),txt])
z2=zipfile.ZipFile(sys.argv[2]); arff=z2.read('Training Dataset.arff').decode('utf-8',errors='replace')
dl=[l for l in arff.splitlines() if l and not l.startswith(('%','@')) and ',' in l]
print(json.dumps({'rows':rows,'phishingRows':len(dl)}))`;
  const out = execFileSync('python3', ['-c', py, path.join(tmp, 'sms'), path.join(tmp, 'phishing')],
    { maxBuffer: 64 * 1024 * 1024 }).toString();
  const { rows, phishingRows } = JSON.parse(out);
  const openphishUrls = files.openphish.toString().split('\n').filter(Boolean).length;
  // stratified holdout, deterministic seed via simple LCG shuffle
  let seed = 42; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  const by = {}; rows.forEach(([l, t]) => (by[l] = by[l] || []).push(t));
  const train = [], test = [];
  for (const [lab, items] of Object.entries(by)) {
    const idx = items.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[idx[i], idx[j]] = [idx[j], idx[i]]; }
    idx.forEach((v, k) => (k < items.length * 0.8 ? train : test).push([lab, items[v]]));
  }
  const fit = (data) => {
    const cnt = { ham: {}, spam: {} }, tot = { ham: 0, spam: 0 }, docs = { ham: 0, spam: 0 };
    for (const [lab, txt] of data) { docs[lab]++; for (const w of tokens(txt)) { cnt[lab][w] = (cnt[lab][w] || 0) + 1; tot[lab]++; } }
    return { cnt, tot, docs, V: new Set([...Object.keys(cnt.ham), ...Object.keys(cnt.spam)]).size };
  };
  const predict = (m, txt) => {
    const s = {};
    for (const lab of ['ham', 'spam']) {
      s[lab] = Math.log(m.docs[lab] / (m.docs.ham + m.docs.spam));
      for (const w of tokens(txt)) s[lab] += Math.log(((m.cnt[lab][w] || 0) + 1) / (m.tot[lab] + m.V));
    }
    return s.spam > s.ham ? 'spam' : 'ham';
  };
  const m0 = fit(train); let tp = 0, fp = 0, tn = 0, fn = 0;
  for (const [lab, txt] of test) { const p = predict(m0, txt);
    if (lab === 'spam' && p === 'spam') tp++; else if (lab === 'ham' && p === 'spam') fp++;
    else if (lab === 'ham') tn++; else fn++; }
  const holdout = { split: 'stratified 80/20 seed 42', n: test.length,
    accuracy: +((tp + tn) / test.length).toFixed(4),
    spamPrecision: +(tp / (tp + fp || 1)).toFixed(4), spamRecall: +(tp / (tp + fn || 1)).toFixed(4) };
  const m = fit(rows); const weights = {};
  for (const w of new Set([...Object.keys(m.cnt.ham), ...Object.keys(m.cnt.spam)])) {
    if ((m.cnt.ham[w] || 0) + (m.cnt.spam[w] || 0) < 3) continue;
    const lo = Math.log(((m.cnt.spam[w] || 0) + 1) / (m.tot.spam + m.V)) -
               Math.log(((m.cnt.ham[w] || 0) + 1) / (m.tot.ham + m.V));
    if (Math.abs(lo) >= 0.35) weights[w] = +lo.toFixed(4);
  }
  const pruned = Object.fromEntries(Object.entries(weights)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 2500));
  const model = { kind: 'multinomial-naive-bayes-log-odds',
    trainedOn: { dataset: 'UCI SMS Spam Collection', creators: 'Almeida & Hidalgo (2011)',
      doi: '10.24432/C5CC84', license: 'CC BY 4.0', messages: rows.length,
      spam: m.docs.spam, ham: m.docs.ham,
      archiveSha256: crypto.createHash('sha256').update(files.sms).digest('hex') },
    holdout, priorLogOdds: +Math.log(m.docs.spam / m.docs.ham).toFixed(4),
    tokenLogOdds: pruned,
    note: 'Real ML trained on organic public labelled SMS. English SMS only; a signal, never sole verdict. No raw messages shipped.' };
  fs.writeFileSync(path.join(ROOT, 'src/thoon/spam-model.json'), JSON.stringify(model));
  console.log(JSON.stringify({ messages: rows.length, phishingWebsitesRows: phishingRows,
    openphishUrls, holdout, tokens: Object.keys(pruned).length }, null, 2));
  console.log('Next: npm run eval && npm test — ship only if safetyViolations=0.');
}
main().catch((e) => { console.error(e); process.exit(1); });
