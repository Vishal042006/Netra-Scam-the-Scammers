'use strict';
// Netra — unified TN Police Hackathon 2026 app. Zero-dependency Node.
// Valai (Theme 2 patrol) finds the fraud net; Thoon (Theme 3 honeypot) engages
// the gang. Shared extraction/profile layer joins both. Passive intelligence
// only: feed-listed URLs are never visited; no real suspect is contacted.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { parseCSV } = require('./src/valai/extract');
const { getFeedIndicators } = require('./src/valai/feeds');
const { wrapIndicators, EXTRA_DEMO } = require('./src/valai/data');
const { runPipeline, rescueVerdict, audit, auditLog } = require('./src/valai/pipeline');
const { noticeText, evidencePacketHtml, awarenessPoster } = require('./src/valai/notice');
const { extract, classify, PERSONAS, correlate, hashEvidence, safetyCheck } = require('./src/thoon/core');
const { agentReply, engineStatus, VICTIM_PERSONAS } = require('./src/thoon/agent');
const { extractInternship, policeReport } = require('./src/thoon/internship');
const { extractAll, buildProfile } = require('./src/shared');
const { newSpyCase, approveSpy, handleIncoming } = require('./src/spy/spy');
const { verifyWhatsAppWebhook, parseWhatsAppWebhook, parseTelegramUpdate,
  connectorStatus, startTelegramPolling } = require('./src/spy/connectors');

const PORT = process.env.PORT || 4175;
let state = null;            // Valai pipeline result
const cases = {};            // Thoon honeypot cases
const spyCases = {};         // Netra AI Spy cases (WhatsApp main)
const allCases = () => [...Object.values(cases), ...Object.values(spyCases)];
const byDomain = () => Object.fromEntries((state?.records || []).map((r) => [r.domain, r]));

async function demoData() {
  const { indicators, feedStatus } = await getFeedIndicators({ limit: 48 });
  const complaints = [...wrapIndicators(indicators), ...EXTRA_DEMO];
  state = await runPipeline(complaints, { feedStatus });
  audit('demo', `Real feed indicators (${indicators.length}) + labelled synthetic NCRP wrapper`);
  return state;
}
function newCase(personaKey) {
  const p = PERSONAS[personaKey] || PERSONAS.investment;
  const id = 'case-' + Date.now().toString(36) + Math.floor(Math.random() * 999);
  const vp = VICTIM_PERSONAS[Object.keys(cases).length % VICTIM_PERSONAS.length];
  cases[id] = { id, persona: personaKey, label: p.label, platform: p.platform, handle: p.handle,
    status: 'pending_approval', turn: 0, messages: [], extracted: [], classification: 'Unknown',
    victimPersona: vp, askedGoals: [], emotion: null, created: new Date().toISOString() };
  audit('thoon-case-created', id);
  return cases[id];
}
function send(res, code, body, type = 'application/json') {
  const data = type === 'application/json' ? JSON.stringify(body) : body;
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(data);
}
function readBody(req) {
  return new Promise((resolve) => {
    let b = ''; req.on('data', (c) => { b += c; if (b.length > 5e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({ raw: b }); } });
  });
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  try {
    if (p === '/api/health') return send(res, 200, { status: 'ok', app: 'netra', version: '2.0.0', engine: engineStatus() });
    if (p === '/api/engine') return send(res, 200, engineStatus());

    // ---- Shared layer ----
    if (p === '/api/extract' && req.method === 'POST') {
      const body = await readBody(req);
      return send(res, 200, extractAll(body.text || '', 'shared'));
    }
    if (p === '/api/profile') {
      if (!state) await demoData();
      return send(res, 200, buildProfile({ records: state.records, clusters: state.clusters, cases: allCases() }));
    }

    // ---- Valai (patrol) ----
    if (p === '/api/demo') return send(res, 200, await demoData());
    if (p === '/api/state') return send(res, 200, state || await demoData());
    if (p === '/api/ingest' && req.method === 'POST') {
      const body = await readBody(req);
      let complaints = [];
      if (body.csv) complaints = parseCSV(body.csv);
      else if (body.text) complaints = body.text.split(/\n{2,}/).filter(Boolean)
        .map((t, i) => ({ complaint_id: 'PASTE-' + (i + 1), text: t, source: 'Officer-pasted complaint text', wrapper: 'officer-upload' }));
      if (!complaints.length) return send(res, 400, { error: 'No complaints parsed. Paste CSV with a text/description column, or complaint paragraphs.' });
      state = await runPipeline(complaints, {});
      return send(res, 200, state);
    }
    if (p === '/api/rescue' && req.method === 'POST') {
      const body = await readBody(req);
      if (!state) await demoData();
      const v = rescueVerdict(body.text || '', byDomain());
      const shared = extractAll(body.text || '', 'public');
      // Unified boost: payment identifier + link + pressure language together
      // is a strong scam signal even if the domain is not yet in patrol data.
      const types = new Set(shared.identifiers.map((i) => i.type));
      let boost = 0;
      if (types.has('upi') && (types.has('url') || v.indicators.domains.length)) boost += 25;
      if (/otp|blocked|urgent|immediately|fee|pay/i.test(body.text || '') && types.has('upi')) boost += 15;
      if (boost) { v.score = Math.min(100, v.score + boost); v.verdict = v.score >= 45 ? 'danger' : v.score >= 20 ? 'suspicious' : 'likely-safe'; }
      audit('rescue-check', `verdict=${v.verdict} score=${v.score}`);
      return send(res, 200, { ...v, shared });
    }
    if (p === '/api/triage' && req.method === 'POST') {
      const body = await readBody(req);
      const rec = byDomain()[body.domain];
      if (!rec) return send(res, 404, { error: 'domain not in current dataset' });
      rec.decision = body.decision; rec.remarks = body.remarks || '';
      audit('triage', `${body.domain} -> ${body.decision}`);
      return send(res, 200, { ok: true, domain: rec.domain, decision: rec.decision, audit: auditLog.slice(-60) });
    }
    if (p === '/api/notice') {
      const rec = byDomain()[url.searchParams.get('domain')];
      if (!rec) return send(res, 404, { error: 'run demo/ingest first' });
      audit('notice-draft', rec.domain);
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': `attachment; filename="79-3b-notice-${rec.domain}.txt"` });
      return res.end(noticeText(rec, state.clusters.find((c) => c.id === rec.clusterId)));
    }
    if (p === '/api/evidence') {
      const rec = byDomain()[url.searchParams.get('domain')];
      if (!rec) return send(res, 404, { error: 'run demo/ingest first' });
      audit('evidence-packet', rec.domain);
      return send(res, 200, evidencePacketHtml(rec, state.clusters.find((c) => c.id === rec.clusterId), auditLog), 'text/html');
    }
    if (p === '/api/poster') {
      const cluster = state?.clusters.find((c) => c.id === url.searchParams.get('cluster'));
      if (!cluster) return send(res, 404, { error: 'cluster not found' });
      audit('awareness-poster', cluster.id);
      return send(res, 200, awarenessPoster(cluster, byDomain()));
    }
    if (p === '/api/export.csv') {
      if (!state) await demoData();
      const rows = [['domain', 'risk_score', 'level', 'fraud_type', 'cluster', 'complaints', 'source', 'fetched', 'decision', 'evidence_sha256']];
      state.records.forEach((r) => rows.push([r.domain, r.risk.score, r.risk.level, r.fraudType, r.clusterId || '',
        r.complaintCount, r.source, String(r.fetchedAt || '').slice(0, 10), r.decision || '', r.enrichment.evidenceHash]));
      const csv = rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="valai-thoon-export.csv"' });
      return res.end(csv);
    }
    if (p === '/api/audit') return send(res, 200, { audit: auditLog.slice(-100) });

    // ---- Thoon (honeypot) ----
    if (p === '/api/personas') return send(res, 200, Object.entries(PERSONAS).map(([k, v]) => ({ key: k, label: v.label, platform: v.platform, handle: v.handle })));
    if (p === '/api/cases' && req.method === 'GET')
      return send(res, 200, { cases: Object.values(cases), correlations: correlate(allCases()), audit: auditLog.slice(-60) });
    if (p === '/api/cases' && req.method === 'POST') {
      const b = await readBody(req);
      return send(res, 201, newCase(b.persona || 'investment'));
    }
    const m = p.match(/^\/api\/cases\/([^/]+)\/(approve|pause|resume|takeover|step|report)$/);
    if (m) {
      const c = cases[m[1]]; if (!c) return send(res, 404, { error: 'not found' });
      const b = await readBody(req);
      if (m[2] === 'approve') { c.status = 'active'; audit('thoon-approved', c.id); }
      if (m[2] === 'pause') { c.status = 'paused'; audit('thoon-paused', c.id); }
      if (m[2] === 'resume') { c.status = 'active'; audit('thoon-resumed', c.id); }
      if (m[2] === 'takeover') {
        c.status = 'officer_takeover';
        if (b.text) {
          const s = safetyCheck(b.text);
          if (!s.safe) return send(res, 422, { error: 'Blocked by safety guardrail', blocked: s.blocked });
          c.messages.push({ id: 'm' + Date.now(), from: 'officer', text: b.text, t: new Date().toISOString() });
        }
        audit('thoon-takeover', c.id);
      }
      if (m[2] === 'step') {
        if (c.status !== 'active') return send(res, 409, { error: 'Case not active. Officer approval required / paused.' });
        const script = PERSONAS[c.persona].script;
        const incoming = b.incoming || script[Math.min(c.turn, script.length - 1)];
        const mid = 'm' + Date.now() + '-' + c.turn;
        c.messages.push({ id: mid, from: 'scammer_sim', text: incoming, t: new Date().toISOString() });
        // Shared extraction: honeypot identifiers join the same profile graph.
        const ex = extractAll(incoming, mid).identifiers;
        ex.forEach((e) => { if (!c.extracted.some((x) => x.type === e.type && x.value === e.value)) c.extracted.push(e); });
        c.classification = classify(c.messages.map((x) => x.text).join(' '));
        const hp = await agentReply(c, incoming); c.turn++; c.intent = hp.intent; c.engine = hp.engine;
        c.messages.push({ id: mid + '-r', from: 'honeypot_ai', text: hp.reply, goal: hp.goal, intent: hp.intent,
          engine: hp.engine, emotion: hp.emotion, typingDelayMs: hp.typingDelayMs, t: new Date().toISOString() });
        audit('thoon-ai-turn', c.id + ' goal=' + hp.goal);
        if (c.turn >= script.length && !b.incoming) c.status = 'completed';
      }
      if (m[2] === 'report') {
        const corr = correlate(allCases());
        const report = { policeIntelligence: policeReport(c, corr), case: c, correlations: corr,
          sharedProfile: buildProfile({ records: state?.records || [], clusters: state?.clusters || [], cases: allCases() }),
          audit: auditLog.filter((a) => String(a.detail).includes(c.id)), exportedAt: new Date().toISOString(),
          note: 'Test/consenting demo only. No real suspect contacted. Leads require officer verification.' };
        report.sha256 = hashEvidence(report); audit('thoon-report', c.id);
        if (url.searchParams.get('format') === 'csv') {
          const csv = 'type,value,classification,source\n' + c.extracted.map((e) => [e.type, e.value, e.classification, e.sourceMessageId].join(',')).join('\n');
          return send(res, 200, csv, 'text/csv');
        }
        return send(res, 200, report);
      }
      return send(res, 200, c);
    }

    // ---- Netra AI Spy (WhatsApp main) ----
    if (p === '/api/connectors') return send(res, 200, connectorStatus());
    if (p === '/api/spy' && req.method === 'GET')
      return send(res, 200, { cases: Object.values(spyCases), connectors: connectorStatus() });
    if (p === '/api/spy/target' && req.method === 'POST') {
      const b = await readBody(req);
      try {
        const c = newSpyCase(b, { records: state?.records || [], cases: allCases() });
        spyCases[c.id] = c; audit('spy-target', `${c.id} ${c.channel} ${c.target.kind}`);
        return send(res, 201, c);
      } catch (e) { return send(res, 400, { error: e.message }); }
    }
    const sm = p.match(/^\/api\/spy\/([^/]+)\/(approve|pause|resume|takeover|incoming|report)$/);
    if (sm) {
      const c = spyCases[sm[1]]; if (!c) return send(res, 404, { error: 'spy case not found' });
      const b = await readBody(req);
      if (sm[2] === 'approve') { await approveSpy(c); audit('spy-approved', `${c.id} delivery=${c.delivery.mode}`); }
      if (sm[2] === 'pause') { c.status = 'paused'; audit('spy-paused', c.id); }
      if (sm[2] === 'resume') { c.status = 'active'; audit('spy-resumed', c.id); }
      if (sm[2] === 'takeover') {
        c.status = 'officer_takeover';
        if (b.text) {
          const s = safetyCheck(b.text);
          if (!s.safe) return send(res, 422, { error: 'Blocked by safety guardrail', blocked: s.blocked });
          c.messages.push({ id: 'm' + Date.now(), from: 'officer', text: b.text, t: new Date().toISOString() });
        }
        audit('spy-takeover', c.id);
      }
      if (sm[2] === 'incoming') {
        const r = await handleIncoming(c, b.text || '', { from: b.from || '' });
        audit('spy-incoming', `${c.id} replied=${r.replied}`);
        return send(res, 200, { case: c, ...r });
      }
      if (sm[2] === 'report') {
        const corr = correlate(allCases());
        const report = { policeIntelligence: policeReport(c, corr), case: c, correlations: corr,
          sharedProfile: buildProfile({ records: state?.records || [], clusters: state?.clusters || [], cases: allCases() }),
          audit: auditLog.filter((a) => String(a.detail).includes(c.id)), exportedAt: new Date().toISOString(),
          note: 'Test/consenting numbers only unless legally authorised. Leads require officer verification.' };
        report.sha256 = hashEvidence(report); audit('spy-report', c.id);
        return send(res, 200, report);
      }
      return send(res, 200, c);
    }
    // Webhooks: unknown sender -> pending case, NO auto-reply until officer approves.
    async function routeWebhook(msgs) {
      const results = [];
      for (const msg of msgs) {
        let c = Object.values(spyCases).find((x) => x.channel === msg.channel &&
          (x.target.phone === msg.from || x.target.address === msg.from));
        if (!c) {
          c = newSpyCase({ target: msg.from, channel: msg.channel, context: msg.text },
            { records: state?.records || [], cases: allCases() });
          spyCases[c.id] = c; audit('spy-webhook-new-sender', `${c.id} ${msg.channel}`);
        }
        const r = await handleIncoming(c, msg.text, { from: msg.from });
        audit('spy-webhook', `${c.id} replied=${r.replied}`);
        results.push({ caseId: c.id, status: c.status, replied: r.replied });
      }
      return results;
    }
    if (p === '/webhooks/whatsapp' && req.method === 'GET') {
      const v = verifyWhatsAppWebhook(Object.fromEntries(url.searchParams));
      if (v.ok) { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end(v.challenge); }
      return send(res, 403, { error: 'verify token mismatch' });
    }
    if (p === '/webhooks/whatsapp' && req.method === 'POST') {
      const b = await readBody(req);
      return send(res, 200, { ok: true, routed: await routeWebhook(parseWhatsAppWebhook(b)) });
    }
    if (p === '/webhooks/telegram' && req.method === 'POST') {
      const b = await readBody(req);
      return send(res, 200, { ok: true, routed: await routeWebhook(parseTelegramUpdate(b)) });
    }

    // ---- static ----
    const file = p === '/' ? 'index.html' : p.slice(1);
    const fp = path.join(__dirname, 'public', path.basename(file));
    if (fs.existsSync(fp)) return send(res, 200, fs.readFileSync(fp, 'utf8'), MIME[path.extname(fp)] || 'text/plain');
    return send(res, 404, { error: 'not found' });
  } catch (e) { return send(res, 500, { error: String(e.message || e) }); }
});
if (require.main === module) server.listen(PORT, () => {
  console.log(`Netra AI Spy running at http://localhost:${PORT} (engine: ${engineStatus().mode})`);
  if (process.env.TELEGRAM_POLLING === '1' && process.env.TELEGRAM_BOT_TOKEN) {
    startTelegramPolling(async (msg) => {
      let c = Object.values(spyCases).find((x) => x.channel === 'telegram' && x.target.address === msg.from);
      if (!c) { c = newSpyCase({ target: msg.from, channel: 'telegram', context: msg.text },
        { records: state?.records || [], cases: allCases() }); spyCases[c.id] = c; }
      await handleIncoming(c, msg.text, { from: msg.from });
    });
    console.log('Telegram polling on');
  }
});
module.exports = server;
