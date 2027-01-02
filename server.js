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
const { feedIndicatorsToInputs } = require('./src/valai/data');
const { runPipeline, rescueVerdict, audit, auditLog, enrich } = require('./src/valai/pipeline');
const { noticeText, evidencePacketHtml, awarenessPoster } = require('./src/valai/notice');
const { extract, classify, PERSONAS, correlate, hashEvidence, safetyCheck } = require('./src/thoon/core');
const { agentReply, engineStatus, VICTIM_PERSONAS } = require('./src/thoon/agent');
const { extractInternship, policeReport } = require('./src/thoon/internship');
const { buildTrace } = require('./src/thoon/trace');
const { intelCoverage } = require('./src/thoon/intel');
const { extractAll, buildProfile } = require('./src/shared');
const { newSpyCase, approveSpy, handleIncoming } = require('./src/spy/spy');
const { verifyWhatsAppWebhook, parseWhatsAppWebhook, parseTelegramUpdate,
  connectorStatus, startTelegramPolling } = require('./src/spy/connectors');
const { routeIncoming, publicForward, autoEngageEnabled } = require('./src/incoming/incoming');
const { newVoiceCase, approveVoice, voiceTurn, endVoiceCall } = require('./src/incoming/voice');
const { trendCatalogue, detectTrends } = require('./src/incoming/trends');
const { checkText } = require('./src/incoming/feedcheck');
const { moneyTrail } = require('./src/incoming/moneytrail');
const { verifyOfficialChannel } = require('./src/incoming/govcheck');
const { freezePacket, freezePacketText, muleSignals } = require('./src/incoming/freeze');
const { officerActions } = require('./src/incoming/actions');
const { recoveryPlan } = require('./src/incoming/recovery');
const { verifyBeforePay } = require('./src/incoming/verify');
const { dailyCheck, dailyBrief, checkPhoneNumber, familyWarning } = require('./src/incoming/daily');
const { moneyGuard } = require('./src/incoming/moneyguard');
const { evidencePacket } = require('./src/incoming/evidencevault');
const { telephonyStatus, publicBaseUrl, validateTwilioSignature, newOutboundCall, approveOutboundCall, demoStep, endOutboundCall, twiml, setState } = require('./src/call/outbound');

const PORT = process.env.PORT || 4175;
let state = null;            // Valai pipeline result
const cases = {};            // Thoon honeypot cases
const spyCases = {};         // Netra AI Spy cases (WhatsApp main)
const allCases = () => [...Object.values(cases), ...Object.values(spyCases)];
const byDomain = () => Object.fromEntries((state?.records || []).map((r) => [r.domain, r]));

async function liveFeedData() {
  const { indicators, feedStatus } = await getFeedIndicators({ limit: 60 });
  // Real published indicators only. No invented complaint, amount, district,
  // payment identifier or gang link is added around a feed URL.
  state = await runPipeline(feedIndicatorsToInputs(indicators), { feedStatus });
  state.dataBasis = 'Published threat-feed indicators only';
  audit('live-feed', `${indicators.length} published threat-feed indicators loaded`);
  return state;
}
const demoData = liveFeedData; // legacy internal alias; response is real-feed only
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
function readForm(req) {
  return new Promise((resolve) => {
    let b = ''; req.on('data', (c) => { b += c; if (b.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(Object.fromEntries(new URLSearchParams(b))); } catch { resolve({}); } });
  });
}
const callAttempts = {}; // phone -> [timestamps], anti-harassment rate limit
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  try {
    if (p === '/api/health') return send(res, 200, { status: 'ok', app: 'netra', version: '7.1.0', mode: 'human-spy+training-loop+nb-spam+12-voices+twilio-signed-webhooks+mobile-pwa+govcheck+golden-hour-freeze+ghostpairing+boss-scam-zip+investment-trap+recovery-plan+gaming-id+voice-clone-callback+beneficiary-change+bank-in+verify-before-pay+digital-arrest-senior+merchant-collect+rbi-compensation+sebi-institutional+temple-booking+gift-parcel+prepaid-task+deepfake-celebrity+ai-phishing+new-year-event+pension-life-cert+money-restoration+new-year-greeting-apk+fake-pm-payout+bank-incident+daily-life-shield+upi-qr-check+sender-id-check+phone-series+family-warning+hardening-checklist+fake-recovery-agent+rbi-compensation-claim+sim-binding-check+money-guard+evidence-vault+live-proof+ussd-call-forwarding+sim-box-recruitment+fake-housing-allotment',
      autoEngage: autoEngageEnabled(), engine: engineStatus() });
    if (p === '/api/engine') return send(res, 200, engineStatus());
    if (p === '/api/status') return send(res, 200, { version: '7.1.0', engine: engineStatus(),
      connectors: connectorStatus(), telephony: telephonyStatus(),
      feed: state ? { generatedAt: state.generatedAt, feedStatus: state.feedStatus, stats: state.stats } : null });

    // ---- Shared layer ----
    if (p === '/api/extract' && req.method === 'POST') {
      const body = await readBody(req);
      return send(res, 200, extractAll(body.text || '', 'shared'));
    }
    if (p === '/api/profile') {
      if (!state) await demoData();
      return send(res, 200, buildProfile({ records: state.records, clusters: state.clusters, cases: allCases() }));
    }

    if (p === '/api/trace') {
      // Officer network trace: hubs, exposure actions, behaviour profiles.
      return send(res, 200, buildTrace(allCases(), state?.records || []));
    }

    // ---- Valai (patrol) ----
    if (p === '/api/feed' || p === '/api/demo') return send(res, 200, await liveFeedData());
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
      if (/otp|blocked|urgent|immediately|fee|pay/i.test(body.text || '') && types.has('upi')) boost += 35;
      const feedCheck = await checkText(body.text || '');
      if (feedCheck.feedListed) { v.score = Math.min(100, Math.max(v.score, 85)); }
      else if (boost) { v.score = Math.min(100, v.score + boost); }
      if (feedCheck.lookalikes.length) v.score = Math.min(100, Math.max(v.score, 55));
      const govCheck = verifyOfficialChannel(body.text || '');
      if (govCheck.impersonationRisk >= 70) v.score = Math.min(100, Math.max(v.score, govCheck.impersonationRisk));
      else if (govCheck.impersonationRisk >= 30) v.score = Math.min(100, Math.max(v.score, 40));
      v.verdict = v.score >= 45 ? 'danger' : v.score >= 20 ? 'suspicious' : 'likely-safe';
      const domainChecks = await Promise.all((v.indicators.domains || []).slice(0, 3).map(async (domain) => {
        const e = await enrich(domain, v.indicators.urls.filter((u) => u.includes(domain)));
        return { domain, dnsStatus: e.dnsStatus, ips: e.ips, nameservers: e.nameservers,
          registrar: e.registrar, domainAgeDays: e.domainAgeDays, evidenceHash: e.evidenceHash };
      }));
      const reasons = [
        ...(v.flags || []).map((f) => f.label || f.why || String(f)),
        ...(types.has('upi') ? ['A UPI payment ID is present in the message'] : []),
        ...(types.has('phone') ? ['A phone number is present in the message'] : []),
        ...feedCheck.matched.map((m) => m.why),
        ...feedCheck.lookalikes.map((l) => l.why),
        ...govCheck.findings,
        ...domainChecks.filter((d) => d.domainAgeDays !== null && d.domainAgeDays < 30)
          .map((d) => `${d.domain} was registered ${d.domainAgeDays} day(s) ago`),
      ];
      audit('rescue-check', `verdict=${v.verdict} score=${v.score} feedListed=${feedCheck.feedListed}`);
      return send(res, 200, { ...v, shared, feedCheck, govCheck, muleSignals: muleSignals(body.text || ''), trends: detectTrends(body.text || ''),
        domainChecks, reasons, recovery: recoveryPlan({ text: body.text || '', hoursSinceLoss: body.hoursSinceLoss ?? null, amountInr: body.amountInr ?? null }), verifyBeforePay: verifyBeforePay(body.text || ''), moneyGuard: moneyGuard({ text: body.text || '', amountInr: body.amountInr ?? null, usualAmountInr: body.usualAmountInr ?? null, firstTimePayee: !!body.firstTimePayee, method: body.method }), daily: { ...dailyCheck(body.text || ''), familyWarning: familyWarning({ text: body.text || '', verdict: v.verdict, score: v.score, patternLabel: (detectTrends(body.text || '')[0] || {}).label || null }) }, checkedAt: new Date().toISOString() });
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
      if (!rec) return send(res, 404, { error: 'Load the live threat feed or upload complaints first' });
      audit('notice-draft', rec.domain);
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': `attachment; filename="79-3b-notice-${rec.domain}.txt"` });
      return res.end(noticeText(rec, state.clusters.find((c) => c.id === rec.clusterId)));
    }
    if (p === '/api/evidence') {
      const rec = byDomain()[url.searchParams.get('domain')];
      if (!rec) return send(res, 404, { error: 'Load the live threat feed or upload complaints first' });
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
        const hp = await agentReply(c, incoming); c.turn++; c.intent = hp.intent; c.engine = hp.engine; c.coverage = hp.coverage; c.tactics = hp.tactics; c.phase = hp.phase;
        c.messages.push({ id: mid + '-r', from: 'honeypot_ai', text: hp.reply, goal: hp.goal, intent: hp.intent,
          engine: hp.engine, emotion: hp.emotion, typingDelayMs: hp.typingDelayMs, t: new Date().toISOString() });
        audit('thoon-ai-turn', c.id + ' goal=' + hp.goal);
        if (c.turn >= script.length && !b.incoming) c.status = 'completed';
      }
      if (m[2] === 'report') {
        const corr = correlate(allCases());
        const report = { policeIntelligence: policeReport(c, corr), case: c, correlations: corr,
          sharedProfile: buildProfile({ records: state?.records || [], clusters: state?.clusters || [], cases: allCases() }),
          networkTrace: buildTrace(allCases(), state?.records || []),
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
          networkTrace: buildTrace(allCases(), state?.records || []),
          audit: auditLog.filter((a) => String(a.detail).includes(c.id)), exportedAt: new Date().toISOString(),
          note: 'Test/consenting numbers only unless legally authorised. Leads require officer verification.' };
        report.sha256 = hashEvidence(report); audit('spy-report', c.id);
        return send(res, 200, report);
      }
      return send(res, 200, c);
    }
    // ---- Netra v3 incoming-first: message/call comes TO Netra ----
    const ctx = () => ({ records: state?.records || [], cases: allCases() });
    function makeReport(c) {
      const corr = correlate(allCases());
      const report = { policeIntelligence: policeReport(c, corr), case: c, correlations: corr,
        script: c.script || null, incomingRisk: c.incomingRisk || null, feedCheck: c.feedCheck || null,
        moneyTrail: moneyTrail({ cases: allCases(), records: state?.records || [] }),
        officerActions: officerActions(c, { feedCheck: c.feedCheck || null,
          moneyTrailResult: moneyTrail({ cases: allCases(), records: state?.records || [] }) }),
        callTranscript: c.call?.transcript || null, callSummary: c.call?.summary || null,
        sharedProfile: buildProfile({ records: state?.records || [], clusters: state?.clusters || [], cases: allCases() }),
          networkTrace: buildTrace(allCases(), state?.records || []),
        audit: auditLog.filter((a) => String(a.detail).includes(c.id)), exportedAt: new Date().toISOString(),
        note: 'Test/consenting numbers only unless legally authorised. Leads require officer verification.' };
      report.sha256 = hashEvidence(report);
      return report;
    }
    if (p === '/api/incoming' && req.method === 'GET') {
      const cases = Object.values(spyCases).filter((c) => c.origin && c.origin !== 'target' && c.origin !== 'outbound_call');
      return send(res, 200, { cases, pending: cases.filter((c) => c.status === 'pending_approval').length,
        autoEngage: autoEngageEnabled(), connectors: connectorStatus() });
    }
    // v4: research-backed trend catalogue + live feed cross-check + money trail
    if (p === '/api/trends') return send(res, 200, { trends: trendCatalogue(),
      note: 'Dec-2026 research: APK malware (26,268 complaints / ~Rs133cr in 2026, I4C crackdown), courier/customs + TRAI digital-arrest hooks, loan-app harassment, remote-access care, mule recruitment, deepfake family, UPI collect, USDT layering; 26-Dec add: GhostPairing WhatsApp hijack (CERT-In CIAD-2025-0055, 19 Dec), I4C Boss-Scam ZIP, fake-trading withdrawal-fee trap (investment = largest loss category); 27-Dec add: TN BGMI gaming-ID sale (1 Dec), AI voice-clone family emergency (TN 16 Dec), CERT-In CIAD-2026-0062 beneficiary-change payment fraud, .bank.in/1600-series bank verification; 28-Dec add: Tiruchy senior digital arrest Rs7.6cr/2026 (Signal switch, forged warrant), merchant-style collect/QR refund shift after NPCI P2P-collect end, fake QR stickers, RBI 1-Jan-2027 compensation rules in recovery plan.' });
    if (p === '/api/check' && req.method === 'POST') {
      const b = await readBody(req);
      const feedCheck = await checkText(b.text || '');
      return send(res, 200, { feedCheck, govCheck: verifyOfficialChannel(b.text || ''),
        muleSignals: muleSignals(b.text || ''), trends: detectTrends(b.text || ''),
        recovery: recoveryPlan({ text: b.text || '', hoursSinceLoss: b.hoursSinceLoss ?? null, amountInr: b.amountInr ?? null, transactionDate: b.transactionDate ?? null }), verifyBeforePay: verifyBeforePay(b.text || ''), moneyGuard: moneyGuard({ text: b.text || '', amountInr: b.amountInr ?? null, usualAmountInr: b.usualAmountInr ?? null, firstTimePayee: !!b.firstTimePayee, method: b.method }), daily: dailyCheck(b.text || '') });
    }
    if (p === '/api/recovery' && req.method === 'POST') {
      const b = await readBody(req);
      const plan = recoveryPlan({ text: b.text || '', hoursSinceLoss: b.hoursSinceLoss ?? null, amountInr: b.amountInr ?? null, transactionDate: b.transactionDate ?? null });
      audit('recovery-plan', `urgency=${plan.urgency.tier} patterns=${plan.patterns.map((x) => x.key).join(',') || 'none'}`);
      return send(res, 200, plan);
    }
    if (p === '/api/verify-before-pay' && req.method === 'POST') {
      const b = await readBody(req);
      const plan = verifyBeforePay(b.text || '');
      audit('verify-before-pay', `protocols=${plan.protocols.map((x) => x.key).join(',') || 'none'}`);
      return send(res, 200, plan);
    }
    if (p === '/api/daily' && req.method === 'POST') {
      const b = await readBody(req);
      const daily = dailyCheck(b.text || '');
      if (b.phone) daily.phones = [checkPhoneNumber(b.phone), ...daily.phones];
      audit('daily-check', `upi=${daily.upi ? daily.upi.risk : 'none'} sender=${daily.senderId ? daily.senderId.risk : 'none'}`);
      return send(res, 200, daily);
    }
    if (p === '/api/daily-brief') return send(res, 200, dailyBrief(new Date(), trendCatalogue()));
    // v7.0 FirstCheq Money track: explainable pre-payment decision +
    // complaint-ready evidence packet + honest live-proof impact counts.
    if (p === '/api/money-guard' && req.method === 'POST') {
      const b = await readBody(req);
      const g = moneyGuard(b);
      audit('money-guard', `score=${g.score} decision=${g.decision}`);
      return send(res, 200, g);
    }
    if (p === '/api/evidence-vault' && req.method === 'POST') {
      const b = await readBody(req);
      if (!String(b.text || '').trim()) return send(res, 400, { error: 'Paste the suspicious message first' });
      const packet = evidencePacket(b);
      audit('evidence-vault', `pattern=${packet.pattern} sha256=${packet.sha256.slice(0, 12)}`);
      return send(res, 200, packet);
    }
    if (p === '/api/impact') return send(res, 200, {
      version: '7.1.0', track: 'FirstCheq Build with AI — Money',
      scamPatterns: trendCatalogue().length,
      casesThisSession: allCases().length,
      feedIndicatorsLoaded: state?.records?.length ?? 0,
      feedGeneratedAt: state?.generatedAt ?? null,
      engine: engineStatus(), connectors: connectorStatus(),
      note: 'Live counts from this server only. No invented users, losses prevented, or traction.',
    });
    if (p === '/api/actions') {
      const c = spyCases[url.searchParams.get('case')] || cases[url.searchParams.get('case')];
      if (!c) return send(res, 404, { error: 'case not found — pass ?case=<id>' });
      return send(res, 200, officerActions(c, { feedCheck: c.feedCheck || null,
        moneyTrailResult: moneyTrail({ cases: allCases(), records: state?.records || [] }) }));
    }
    if (p === '/api/money-trail')
      return send(res, 200, moneyTrail({ cases: allCases(), records: state?.records || [] }));
    if (p === '/api/freeze-packet') {
      const packet = freezePacket({ cases: allCases(), records: state?.records || [] });
      audit('freeze-packet', `queue=${packet.freezeQueue.length} sha256=${packet.sha256.slice(0, 12)}`);
      if (url.searchParams.get('format') === 'text') {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8',
          'Content-Disposition': 'attachment; filename="netra-freeze-packet.txt"' });
        return res.end(freezePacketText(packet));
      }
      return send(res, 200, packet);
    }
    async function enrichFeed(c) {
      try { c.feedCheck = await checkText(c.messages.map((m) => m.text).join(' ') + ' ' + (c.context || ''));
        if (c.feedCheck.feedListed && c.incomingRisk) {
          c.incomingRisk.score = Math.min(100, c.incomingRisk.score + 30);
          c.incomingRisk.verdict = 'danger';
          c.incomingRisk.reasons.push('Link/domain listed in live threat feed (' + c.feedCheck.feed.source + ')');
        } } catch { /* feed check is enrichment, never blocks intake */ }
      return c;
    }
    if (p === '/api/incoming/forward' && req.method === 'POST') {
      const b = await readBody(req);
      try {
        const r = await publicForward(spyCases, b, ctx()); await enrichFeed(r.case); r.feedCheck = r.case.feedCheck;
        audit('incoming-forward', `${r.case.id} verdict=${r.verdict} score=${r.score}`);
        return send(res, 201, r);
      } catch (e) { return send(res, 400, { error: e.message }); }
    }
    if (p === '/api/incoming/simulate' && req.method === 'POST') {
      // Demo incoming (judges, no webhook keys): same pipeline as real webhook.
      const b = await readBody(req);
      if (!b.text) return send(res, 400, { error: 'Incoming message text is required' });
      const r = await routeIncoming(spyCases,
        { channel: b.channel || 'whatsapp', from: b.from || '919000011111', name: b.name || 'Demo sender',
          text: b.text, messageId: b.messageId || '', source: 'simulate', personaId: b.personaId },
        ctx(), { autoEngage: !!b.autoEngage }); await enrichFeed(r.case);
      audit('incoming-simulate', `${r.case.id} replied=${r.replied} auto=${!!r.autoEngaged}`);
      return send(res, 201, r);
    }
    // Voice call demo: caller speaks -> transcript -> script/intel -> TTS reply
    if (p === '/api/voice/start' && req.method === 'POST') {
      const b = await readBody(req);
      const c = newVoiceCase(b, ctx()); spyCases[c.id] = c;
      audit('voice-start', c.id);
      return send(res, 201, c);
    }
    const vm = p.match(/^\/api\/voice\/([^/]+)\/(approve|turn|end|report)$/);
    if (vm) {
      const c = spyCases[vm[1]];
      if (!c || c.origin !== 'voice_call') return send(res, 404, { error: 'voice case not found' });
      const b = await readBody(req);
      if (vm[2] === 'approve') { const r = await approveVoice(c); audit('voice-approved', c.id); return send(res, 200, r); }
      if (vm[2] === 'turn') {
        try { const r = await voiceTurn(c, b.transcript || b.text || '');
          audit('voice-turn', `${c.id} replied=${r.replied} script=${r.script.script}`);
          return send(res, 200, r);
        } catch (e) { return send(res, 400, { error: e.message }); }
      }
      if (vm[2] === 'end') { endVoiceCall(c); audit('voice-end', c.id); return send(res, 200, c); }
      if (vm[2] === 'report') { audit('voice-report', c.id); return send(res, 200, makeReport(c)); }
    }

    // ---- Outbound call: citizen gives number, Netra calls instead ----
    if (p === '/api/call/status') return send(res, 200, telephonyStatus());
    if (p === '/api/call' && req.method === 'GET')
      return send(res, 200, { cases: Object.values(spyCases).filter((c) => c.origin === 'outbound_call'),
        telephony: telephonyStatus() });
    if (p === '/api/call' && req.method === 'POST') {
      const b = await readBody(req);
      try {
        const c = newOutboundCall(b, ctx());
        const now = Date.now();
        const recent = (callAttempts[c.call.to] || []).filter((t) => now - t < 864e5);
        if (recent.length >= 3) return send(res, 429, { error: 'Rate limit: this number already has 3 call cases today. Officer review required.' });
        recent.push(now); callAttempts[c.call.to] = recent;
        spyCases[c.id] = c; audit('outbound-call-created', `${c.id} ${c.call.toMasked}`);
        return send(res, 201, c);
      } catch (e) { return send(res, 400, { error: e.message }); }
    }
    const cm = p.match(/^\/api\/call\/([^/]+)\/(approve|turn|demo-step|pause|resume|end|report)$/);
    if (cm) {
      const c = spyCases[cm[1]];
      if (!c || c.origin !== 'outbound_call') return send(res, 404, { error: 'outbound call case not found' });
      const b = await readBody(req);
      try {
        if (cm[2] === 'approve') {
          const r = await approveOutboundCall(c, { mode: b.mode === 'live' ? 'live' : 'demo',
            lawfulAuthorization: b.lawfulAuthorization === true });
          audit('outbound-call-approved', `${c.id} mode=${r.mode}`); return send(res, 200, r);
        }
        if (cm[2] === 'turn') {
          if (c.status !== 'active') return send(res, 409, { error: 'Officer approval required before Netra can speak on the call' });
          const r = await voiceTurn(c, b.transcript || b.text || '');
          audit('outbound-call-turn', `${c.id} replied=${r.replied}`); return send(res, 200, r);
        }
        if (cm[2] === 'demo-step') {
          const r = await demoStep(c); audit('outbound-call-demo-step', c.id); return send(res, 200, r);
        }
        if (cm[2] === 'pause') { c.status = 'paused'; setState(c, 'paused', 'Officer paused'); audit('outbound-call-paused', c.id); }
        if (cm[2] === 'resume') { c.status = 'active'; setState(c, 'connected', 'Officer resumed'); audit('outbound-call-resumed', c.id); }
        if (cm[2] === 'end') { endOutboundCall(c); audit('outbound-call-end', c.id); return send(res, 200, c); }
        if (cm[2] === 'report') { audit('outbound-call-report', c.id); return send(res, 200, makeReport(c)); }
      } catch (e) { return send(res, /refused|required/.test(e.message) ? 403 : 400, { error: e.message }); }
      return send(res, 200, c);
    }
    // Telephony webhooks (only reachable in live mode; officer-approved).
    // When a Twilio auth token is configured, callbacks must carry a valid
    // X-Twilio-Signature or they are rejected before touching any case.
    async function twilioForm(req) {
      const form = await readForm(req);
      if (process.env.TWILIO_AUTH_TOKEN) {
        const fullUrl = publicBaseUrl() + req.url;
        if (!validateTwilioSignature(fullUrl, form, req.headers['x-twilio-signature'], process.env.TWILIO_AUTH_TOKEN))
          return null;
      }
      return form;
    }
    if (p === '/webhooks/twilio/voice' && req.method === 'POST') {
      const c = spyCases[url.searchParams.get('case')];
      if (!c || c.origin !== 'outbound_call' || c.call.mode !== 'live')
        return send(res, 404, { error: 'live call case not found' });
      if (!(await twilioForm(req))) return send(res, 403, { error: 'invalid Twilio signature' });
      setState(c, 'connected', 'Twilio answered');
      const { pushLine } = require('./src/call/outbound');
      if (!c.call.transcript.some((t) => t.speaker === 'netra')) pushLine(c, 'netra', c.opening, { goal: 'opening' });
      return send(res, 200, twiml(c, c.opening, publicBaseUrl()), 'text/xml');
    }
    if (p === '/webhooks/twilio/gather' && req.method === 'POST') {
      const c = spyCases[url.searchParams.get('case')];
      if (!c || c.origin !== 'outbound_call' || c.call.mode !== 'live')
        return send(res, 404, { error: 'live call case not found' });
      const form = await twilioForm(req);
      if (!form) return send(res, 403, { error: 'invalid Twilio signature' });
      const r = await voiceTurn(c, form.SpeechResult || '');
      audit('outbound-call-twilio-turn', `${c.id} replied=${r.replied}`);
      return send(res, 200, twiml(c, r.spokenReply || 'Please tell me more.', publicBaseUrl()), 'text/xml');
    }
    if ((p === '/webhooks/twilio/status' || p === '/webhooks/exotel/status') && req.method === 'POST') {
      const c = spyCases[url.searchParams.get('case')];
      const form = p.startsWith('/webhooks/twilio/') ? await twilioForm(req) : await readForm(req);
      if (!form) return send(res, 403, { error: 'invalid Twilio signature' });
      if (c && c.origin === 'outbound_call') {
        setState(c, String(form.CallStatus || form.Status || 'status-update').toLowerCase(), 'Provider status callback');
        audit('outbound-call-status', `${c.id} ${c.call.state}`);
      }
      return send(res, 200, { ok: true });
    }
    // Webhooks: unknown sender -> auto-case (pending). Officer approve ->
    // auto-engage reply; NETRA_AUTO_ENGAGE=1 pre-authorises test numbers.
    async function routeWebhook(msgs) {
      const results = [];
      for (const msg of msgs) {
        const r = await routeIncoming(spyCases, { ...msg, source: 'webhook' }, ctx()); await enrichFeed(r.case);
        audit('incoming-webhook', `${r.case.id} ${msg.channel} created=${r.created} replied=${r.replied} dup=${!!r.duplicate}`);
        results.push({ caseId: r.case.id, status: r.case.status, created: r.created,
          replied: r.replied, duplicate: !!r.duplicate, autoEngaged: !!r.autoEngaged });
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
      await routeIncoming(spyCases, { ...msg, source: 'webhook' },
        { records: state?.records || [], cases: allCases() });
    });
    console.log('Telegram polling on');
  }
});
module.exports = server;
