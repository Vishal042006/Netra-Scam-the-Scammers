'use strict';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let state = null;
let incomingCase = null;
let outboundCase = null;
let officerLoaded = false;

async function api(path, opts) {
  const r = await fetch(path, opts);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
  return d;
}
const post = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });

let toastTimer = null;
function toast(message, kind = '') {
  const el = $('#toast');
  el.textContent = message;
  el.className = 'show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 4200);
}
function busy(button, isBusy, label) {
  if (!button) return;
  if (isBusy) {
    button.dataset.label = button.textContent;
    button.disabled = true;
    button.classList.add('is-busy');
    button.textContent = label || 'Working…';
  } else {
    button.disabled = false;
    button.classList.remove('is-busy');
    if (button.dataset.label) button.textContent = button.dataset.label;
  }
}
function fmtTime(value) {
  if (!value) return 'time not supplied';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}
function pills(items, empty) {
  if (!items || !items.length) return `<p class="muted">${esc(empty)}</p>`;
  return items.map((i) => `<span class="pill">${esc(i.type ? `${i.type}: ${i.value}` : i)}</span>`).join('');
}

// ---------- Navigation ----------
function showTab(name) {
  document.querySelectorAll('.flow-card').forEach((b) => {
    const active = b.dataset.tab === name;
    b.classList.toggle('active', active);
    if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + name));
  if (name === 'officer' && !officerLoaded) {
    officerLoaded = true;
    loadFeed().catch((e) => toast(e.message, 'error'));
    renderIncomingQueue();
    renderMoneyTrail();
  }
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduceMotion || window.innerWidth <= 760 ? 'auto' : 'smooth' });
}
function scrollToEl(el) {
  if (el && window.innerWidth <= 760) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
document.querySelectorAll('.flow-card').forEach((b) => b.onclick = () => showTab(b.dataset.tab));
document.querySelectorAll('[data-tab-jump]').forEach((b) => b.onclick = () => showTab(b.dataset.tabJump));
document.querySelectorAll('[data-focus]').forEach((b) => b.onclick = () => $('#' + b.dataset.focus).focus());
document.querySelectorAll('[data-show]').forEach((b) => b.onclick = () => {
  const el = $('#' + b.dataset.show);
  el.hidden = false;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
$('#btn-font').onclick = () => document.body.classList.toggle('bigfont');

// ---------- Service status ----------
async function loadStatus() {
  try {
    const s = await api('/api/status');
    $('#engine').textContent = s.engine.gemini ? 'AI engine connected' : 'AI engine not connected';
    const chip = (label, ok, detail) => `<span class="status-chip ${ok ? 'ok' : 'off'}"><i></i>${esc(label)}<small>${esc(detail)}</small></span>`;
    $('#status-strip').innerHTML = [
      chip('Threat feed', true, 'OpenPhish live check'),
      chip('WhatsApp', !!s.connectors.whatsapp.configured, s.connectors.whatsapp.configured ? 'Connected' : 'Not connected'),
      chip('Telegram', !!s.connectors.telegram.configured, s.connectors.telegram.configured ? 'Connected' : 'Not connected'),
      chip('Voice calls', !!s.telephony.configured && s.telephony.realCallsEnabled,
        s.telephony.configured ? (s.telephony.realCallsEnabled ? 'Ready with authorisation' : 'Provider connected, calls disabled') : 'Not connected'),
    ].join('');
    $('#telephony-note').textContent = s.telephony.configured
      ? `Voice provider: ${s.telephony.provider}. Approval also requires lawful authorisation.`
      : 'No voice provider is connected, so approval cannot place a call yet. The report remains safely in the officer queue.';
    const personas = s.engine.victimPersonas || [];
    $('#oc-persona').innerHTML = '<option value="">Choose automatically from the scam type</option>' +
      personas.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}, ${esc(p.city)} — ${esc(p.job)}</option>`).join('');
  } catch {
    $('#engine').textContent = 'Service status unavailable';
  }
}

// ---------- Check a link ----------
const publicText = $('#public-text');
publicText.addEventListener('input', () => { $('#char-count').textContent = `${publicText.value.length} characters`; });
$('#btn-paste').onclick = async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (!text.trim()) { toast('Clipboard is empty. Copy the suspicious message first.', 'error'); return; }
    publicText.value = text;
    publicText.dispatchEvent(new Event('input'));
    toast('Message pasted. Now tap Check safety.');
  } catch {
    toast('Paste is blocked here. Long-press the box and tap Paste.', 'error');
    publicText.focus();
  }
};
$('#btn-clear').onclick = () => {
  publicText.value = '';
  publicText.dispatchEvent(new Event('input'));
  $('#verdict').innerHTML = '';
  publicText.focus();
};
function speak(text) {
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN';
    speechSynthesis.speak(u);
  } catch { /* speech is optional */ }
}
function verdictHtml(v) {
  const copy = {
    danger: ['Not safe', 'Do not click, reply or pay. Report the number and call 1930 if money was sent.'],
    suspicious: ['Suspicious', 'Do not pay or share codes. Verify through the organisation’s official number or website.'],
    'likely-safe': ['No major danger found', 'This is not a guarantee. Still verify before paying or sharing personal details.'],
  }[v.verdict] || ['Checked', 'Review the evidence below.'];
  const identifiers = v.shared?.identifiers || [];
  const domains = (v.domainChecks || []).map((d) => `<li><b>${esc(d.domain)}</b> — DNS ${esc(d.dnsStatus)}${d.domainAgeDays !== null && d.domainAgeDays !== undefined ? `, registered ${d.domainAgeDays} day(s) ago` : ''}${d.registrar ? `, registrar ${esc(d.registrar)}` : ''}</li>`).join('');
  const trends = (v.trends || []).map((t) => `<li><b>${esc(t.label)}.</b> ${esc(t.advice)}</li>`).join('');
  const gov = (v.govCheck?.officialChannels || []).map((c) => `<li><b>${esc(c.claim)}:</b> use ${esc(c.useInstead)} instead. ${esc(c.advice)}</li>`).join('');
  const verify = (v.verifyBeforePay?.protocols?.length)
    ? v.verifyBeforePay.protocols.map((pr) => `<li><b>${esc(pr.scenario)}:</b> ${pr.steps.map(esc).join(' ')}</li>`).join('') : '';
  const recovery = (v.verdict !== 'likely-safe' && v.recovery?.steps?.length)
    ? v.recovery.steps.slice(0, 6).map((st) => `<li><b>[${esc(st.priority)}] ${esc(st.action)}.</b> ${esc(st.detail)}</li>`).join('') : '';
  const reasons = (v.reasons || []).filter(Boolean);
  return `<article class="verdict ${esc(v.verdict)} reveal">
    <div class="verdict-top"><div><p class="eyebrow">Verdict</p><h3>${copy[0]}</h3><p>${copy[1]}</p></div>
    <div class="score-ring" style="--score:${Math.max(0, Math.min(100, v.score))}"><b>${v.score}</b><small>risk / 100</small></div></div>
    <div class="risk-track" aria-hidden="true"><span style="width:${Math.max(2, Math.min(100, v.score))}%"></span></div>
    ${reasons.length ? `<h4>Why Netra flagged it</h4><ul class="evidence-list">${reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : '<p>No strong scam markers were found in the text supplied.</p>'}
    ${identifiers.length ? `<h4>Identifiers found</h4><div>${pills(identifiers)}</div>` : ''}
    ${domains ? `<h4>Domain evidence</h4><ul class="evidence-list">${domains}</ul>` : ''}
    ${trends ? `<h4>Known scam pattern</h4><ul class="evidence-list">${trends}</ul>` : ''}
    ${gov ? `<h4>Official channel check</h4><ul class="evidence-list">${gov}</ul>` : ''}
    ${verify ? `<h4>Verify before you pay</h4><ul class="evidence-list">${verify}</ul>` : ''}
    ${recovery ? `<h4>If money was sent — recovery plan</h4><p class="muted">${esc(v.recovery.urgency.label)}</p><ol class="evidence-list">${recovery}</ol>` : ''}
    <p class="fineprint">Checked ${esc(fmtTime(v.checkedAt))} against ${esc(v.feedCheck?.feed?.source || 'the threat feed')} (${v.feedCheck?.feed?.indicatorCount || 0} indicators${v.feedCheck?.feed?.cached ? ', cached snapshot' : ''}). Links were not opened.</p>
    <div class="row compact"><button class="btn" type="button" data-report-from-check>Report this number</button>
    <button class="btn" type="button" data-copy-verdict>Copy summary</button></div>
  </article>`;
}
$('#btn-check').onclick = async () => {
  const text = publicText.value.trim();
  if (!text) { toast('Paste the suspicious message first.', 'error'); publicText.focus(); return; }
  const btn = $('#btn-check');
  busy(btn, true, 'Checking evidence…');
  $('#verdict').innerHTML = '<div class="checking" aria-label="Checking"><span></span><span></span><span></span><p>Checking wording, threat feeds and domain records…</p></div>';
  try {
    const v = await post('/api/rescue', { text });
    window.__netraFamilyWarning = v.daily?.familyWarning || null;
    $('#verdict').innerHTML = verdictHtml(v);
    const reportBtn = document.querySelector('[data-report-from-check]');
    if (reportBtn) reportBtn.onclick = () => {
      $('#oc-context').value = text;
      const phone = (v.shared?.identifiers || []).find((i) => i.type === 'phone');
      if (phone) $('#oc-number').value = phone.value;
      showTab('report');
    };
    const copyBtn = document.querySelector('[data-copy-verdict]');
    if (copyBtn) copyBtn.onclick = async () => {
      const summary = `Netra verdict: ${v.verdict}, risk ${v.score}/100. ${(v.reasons || []).join('; ')} Checked ${fmtTime(v.checkedAt)}.`;
      try { await navigator.clipboard.writeText(summary); toast('Verdict summary copied.'); }
      catch { toast('Copy is not available in this browser.', 'error'); }
    };
    speak(`Netra verdict: ${v.verdict}. Risk score ${v.score} out of 100.`);
    scrollToEl($('#verdict'));
  } catch (e) {
    $('#verdict').innerHTML = `<div class="verdict suspicious"><b>Check could not be completed.</b><p>${esc(e.message)} Do not click or pay until it is verified another way.</p></div>`;
  } finally { busy(btn, false); }
};
$('#btn-mic').onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Voice input is not available in this browser. Please type instead.', 'error'); return; }
  const r = new SR();
  r.lang = 'en-IN';
  r.onresult = (e) => {
    publicText.value = e.results[0][0].transcript;
    publicText.dispatchEvent(new Event('input'));
  };
  r.onerror = () => toast('Microphone input failed. Please type instead.', 'error');
  r.start();
  toast('Listening… speak the message.');
};
let timerInt = null;
$('#btn-timer').onclick = () => {
  let sec = 3600;
  clearInterval(timerInt);
  $('#timer-val').textContent = '60:00';
  timerInt = setInterval(() => {
    sec = Math.max(0, sec - 1);
    $('#timer-val').textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    if (!sec) clearInterval(timerInt);
  }, 1000);
};

// ---------- Report a number ----------
function renderOutbound() {
  const c = outboundCase;
  const approve = $('#oc-approve'), end = $('#oc-end'), report = $('#oc-report');
  if (!c) return;
  const stateLabel = c.call?.state || c.status;
  $('#oc-status').textContent = `${c.label} · submitted ${fmtTime(c.created || c.createdAt)}`;
  $('#oc-state-pill').textContent = stateLabel.replace(/_/g, ' ');
  const step = c.status === 'pending_approval' ? 1 : c.status === 'active' ? 2 : 3;
  document.querySelectorAll('#oc-timeline li').forEach((li, i) => {
    li.classList.toggle('done', i < step);
    li.classList.toggle('current', i === step);
  });
  approve.disabled = c.status !== 'pending_approval';
  end.disabled = c.status === 'completed';
  report.disabled = false;
  $('#oc-intel').innerHTML = pills(c.extracted || [], 'No phone, UPI, link or handle was found in the context supplied.');
  const transcript = c.call?.transcript || [];
  $('#oc-transcript').innerHTML = transcript.length
    ? transcript.map((t) => `<div class="msg ${t.speaker === 'netra' ? 'netra' : 'suspect'}">${esc(t.text)}<small>${t.speaker === 'netra' ? 'Netra' : 'Person called'} · ${esc(fmtTime(t.at))}</small></div>`).join('')
    : '<p class="muted">A transcript appears only when an approved live call takes place.</p>';
}
$('#report-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('#oc-create');
  busy(btn, true, 'Submitting…');
  try {
    outboundCase = await post('/api/call', {
      number: $('#oc-number').value.trim(),
      context: $('#oc-context').value.trim(),
      personaId: $('#oc-persona').value || undefined,
      reportedScam: $('#oc-reported').checked,
    });
    renderOutbound();
    scrollToEl($('.case-panel'));
    toast('Report queued for officer review. No call has been placed.');
    renderIncomingQueue();
  } catch (err) { toast(err.message, 'error'); }
  finally { busy(btn, false); }
});
$('#oc-approve').onclick = async () => {
  if (!outboundCase) return;
  const btn = $('#oc-approve');
  busy(btn, true, 'Requesting call…');
  try {
    const r = await post(`/api/call/${outboundCase.id}/approve`, {
      mode: 'live', lawfulAuthorization: $('#oc-lawful').checked,
    });
    outboundCase = r.case;
    renderOutbound();
    toast('Live call requested through the connected provider.');
  } catch (err) {
    toast(err.message, 'error');
    $('#oc-status').textContent = `${outboundCase.label} · still waiting for officer review`;
  } finally { busy(btn, false); renderOutbound(); }
};
$('#oc-end').onclick = async () => {
  if (!outboundCase) return;
  try {
    outboundCase = await post(`/api/call/${outboundCase.id}/end`);
    renderOutbound();
    toast('Case closed.');
  } catch (err) { toast(err.message, 'error'); }
};
function showReport(el, r) {
  const intel = r.policeIntelligence || {};
  el.innerHTML = `<article class="report-card reveal"><h4>Police intelligence report</h4>
    <dl>
      <dt>Case</dt><dd>${esc(intel.caseId || r.case?.id || '—')}</dd>
      <dt>Classification</dt><dd>${esc(intel.classification || r.case?.classification || '—')}</dd>
      <dt>Identifiers</dt><dd>${esc((intel.identifiers || r.case?.extracted || []).map((i) => `${i.type}: ${i.value}`).join(', ') || 'None extracted')}</dd>
      ${intel.intelCoverage ? `<dt>Intel captured</dt><dd>${intel.intelCoverage.score}/100${intel.intelCoverage.missing?.length ? ' · still missing: ' + esc(intel.intelCoverage.missing.map((m) => m.key).join(', ')) : ' · checklist complete'}</dd>` : ''}
      ${intel.tacticsUsed?.length ? `<dt>Tactics used</dt><dd>${esc(intel.tacticsUsed.map((t) => t.label).join('; '))}</dd>` : ''}
      ${r.networkTrace ? `<dt>Network trace</dt><dd>${r.networkTrace.counts.nodes} nodes · ${r.networkTrace.counts.hubs} repeat/cross-source hubs · ${r.networkTrace.counts.moneyNodes} money nodes</dd>` : ''}
      ${r.networkTrace?.exposure?.length ? `<dt>Exposure actions</dt><dd>${esc(r.networkTrace.exposure.slice(0, 6).map((e) => `${e.identifier} → ${e.action}`).join(' | '))}</dd>` : ''}
      <dt>Exported</dt><dd>${esc(fmtTime(r.exportedAt))}</dd>
      <dt>Evidence SHA-256</dt><dd class="hash">${esc(r.sha256 || '—')}</dd>
    </dl><p class="fineprint">${esc(r.note || 'Officer verification is required before enforcement.')}</p></article>`;
}
$('#oc-report').onclick = async () => {
  if (!outboundCase) return;
  try { showReport($('#oc-intel'), await api(`/api/call/${outboundCase.id}/report`)); }
  catch (err) { toast(err.message, 'error'); }
};

// ---------- Officer: live feed ----------
function skeletonRows(n = 4) {
  return Array.from({ length: n }, () => '<div class="skeleton-row"><span></span><span></span><span></span></div>').join('');
}
async function loadFeed() {
  const btn = $('#btn-feed');
  busy(btn, true, 'Refreshing…');
  $('#feed-status').textContent = 'Fetching published indicators and checking domain records…';
  $('#records').innerHTML = skeletonRows();
  try {
    state = await api('/api/feed');
    renderOfficerFeed();
  } finally { busy(btn, false); }
}
$('#btn-feed').onclick = () => loadFeed().catch((e) => toast(e.message, 'error'));
$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    state = await post('/api/ingest', text.includes(',') ? { csv: text } : { text });
    renderOfficerFeed();
    toast('Complaint file loaded into the triage queue.');
  } catch (err) { toast(err.message, 'error'); }
  e.target.value = '';
};
function renderOfficerFeed() {
  if (!state) return;
  const s = state.stats || {};
  $('#stats').innerHTML = [
    [s.indicators ?? s.inputs ?? 0, 'published indicators'],
    [s.domains || 0, 'unique domains'],
    [s.critical || 0, 'critical risk'],
    [s.high || 0, 'high risk'],
    [s.clusters || 0, 'linked groups'],
  ].map(([v, l], i) => `<div class="stat reveal" style="animation-delay:${i * 45}ms"><b>${v}</b>${l}</div>`).join('');
  const feeds = (state.feedStatus || []).map((f) => `${f.name}: ${f.status}${f.detail ? ` (${f.detail})` : ''}`).join(' · ');
  $('#feed-status').textContent = `${state.dataBasis || 'Officer-uploaded complaints'} · generated ${fmtTime(state.generatedAt)}${feeds ? ' · ' + feeds : ''}`;
  renderRecords();
  renderClusters();
  renderAudit();
}
function levelClass(l) { return { Critical: 'crit', High: 'high', Medium: 'med', Low: 'low' }[l] || ''; }
function renderRecords() {
  if (!state) return;
  const q = ($('#search').value || '').toLowerCase();
  const f = $('#filter').value;
  const rows = (state.records || [])
    .filter((r) => (!f || r.risk.level === f) && (!q || `${r.domain} ${r.fraudType}`.toLowerCase().includes(q)))
    .slice(0, 60);
  $('#records').innerHTML = rows.map((r, i) => {
    const e = r.enrichment || {};
    const reasons = (r.risk.reasons || []).map((x) => typeof x === 'string' ? x : x.why).filter(Boolean);
    return `<article class="rec reveal" style="animation-delay:${Math.min(i, 10) * 35}ms">
      <div class="rec-top"><div><b class="domain">${esc(r.domain)}</b>
      <div class="muted">${esc(r.source)} · fetched ${esc(fmtTime(r.fetchedAt))}${r.cached ? ' · cached snapshot' : ''}</div></div>
      <span class="pill ${levelClass(r.risk.level)}">${esc(r.risk.level)} · ${r.risk.score}/100</span></div>
      <div class="pill-row"><span class="pill">${esc(r.fraudType)}</span>
      ${r.clusterId ? `<span class="pill">linked group ${esc(r.clusterId)}</span>` : ''}
      ${r.complaintCount ? `<span class="pill">${r.complaintCount} complaint(s)</span>` : ''}
      ${e.domainAgeDays !== null && e.domainAgeDays !== undefined ? `<span class="pill">domain age ${e.domainAgeDays} days</span>` : ''}
      ${e.dnsStatus ? `<span class="pill">DNS ${esc(e.dnsStatus)}</span>` : ''}
      ${r.decision ? `<span class="pill low">decision: ${esc(r.decision)}</span>` : ''}</div>
      ${reasons.length ? `<p class="reasons">${esc(reasons.join('; '))}</p>` : ''}
      <div class="row compact">
        <button type="button" data-triage="confirmed" data-domain="${esc(r.domain)}">Confirm fraud</button>
        <button type="button" data-triage="monitor" data-domain="${esc(r.domain)}">Monitor</button>
        <button type="button" data-triage="benign" data-domain="${esc(r.domain)}">Benign</button>
        <a class="btn" href="/api/notice?domain=${encodeURIComponent(r.domain)}">79(3)(b) notice</a>
        <a class="btn" href="/api/evidence?domain=${encodeURIComponent(r.domain)}" target="_blank" rel="noopener">Evidence packet</a>
      </div></article>`;
  }).join('') || '<div class="empty"><b>No records match.</b><p>Change the search or risk filter.</p></div>';
  document.querySelectorAll('[data-triage]').forEach((b) => b.onclick = async () => {
    try {
      await post('/api/triage', { domain: b.dataset.domain, decision: b.dataset.triage });
      const rec = state.records.find((x) => x.domain === b.dataset.domain);
      if (rec) rec.decision = b.dataset.triage;
      renderRecords();
      renderAudit();
      toast(`${b.dataset.domain} marked ${b.dataset.triage}.`);
    } catch (err) { toast(err.message, 'error'); }
  });
}
$('#search').oninput = renderRecords;
$('#filter').onchange = renderRecords;
function renderClusters() {
  const clusters = state?.clusters || [];
  $('#clusters').innerHTML = clusters.length ? clusters.map((c) => `<article class="rec">
    <b>Linked group ${esc(c.id)}</b> <span class="pill">${c.size} domains</span><span class="pill">max risk ${c.maxRisk}</span>
    <p>${(c.domains || []).map(esc).join(', ')}</p>
    ${(c.edges || []).slice(0, 4).map((e) => `<p class="muted">${esc(e.a)} ↔ ${esc(e.b)} — ${esc(e.why)}</p>`).join('')}
    <button type="button" data-poster="${esc(c.id)}">Draft public alert</button></article>`).join('')
    : '<div class="empty"><b>No linked group yet.</b><p>Netra links domains only when shared infrastructure or identifiers support it.</p></div>';
  document.querySelectorAll('[data-poster]').forEach((b) => b.onclick = async () => {
    try {
      const p = await api('/api/poster?cluster=' + encodeURIComponent(b.dataset.poster));
      $('#poster-out').innerHTML = `<article class="rec reveal"><h4>Public alert draft</h4><pre>${esc(p.whatsapp || p.text || JSON.stringify(p, null, 2))}</pre></article>`;
    } catch (err) { toast(err.message, 'error'); }
  });
}
async function renderAudit() {
  try {
    const { audit } = await api('/api/audit');
    $('#audit').innerHTML = audit.length
      ? audit.slice(-30).reverse().map((a) => `<div><time>${esc(fmtTime(a.at))}</time><b>${esc(a.action)}</b><span>${esc(a.detail)}</span></div>`).join('')
      : 'No actions recorded yet.';
  } catch { /* audit is supplementary */ }
}

// ---------- Officer: incoming cases ----------
function intelHtml(c) {
  const script = c.script || {};
  const feed = c.feedCheck;
  return `<article class="rec">
    <b>${esc(script.script || c.classification || 'Unclassified')}</b>
    ${script.confidence ? `<span class="pill">pattern confidence ${Math.round(script.confidence * 100)}%</span>` : ''}
    ${c.incomingRisk ? `<span class="pill ${c.incomingRisk.verdict === 'danger' ? 'crit' : 'high'}">risk ${c.incomingRisk.score}/100</span>` : ''}
    ${(script.markers || []).map((m) => `<p>• ${esc(m.label)}</p>`).join('')}
    ${c.coverage ? `<p><b>Intel captured ${c.coverage.score}/100</b>${c.coverage.missing?.length ? ' · Netra still needs: ' + esc(c.coverage.missing.join(', ')) : ' · checklist complete'}${c.phase ? ' · phase: ' + esc(c.phase.replace(/_/g, ' ')) : ''}</p>` : ''}
    ${c.tactics?.length ? `<p>Pressure detected: ${esc(c.tactics.map((t) => t.label).join('; '))}</p>` : ''}
    ${(script.trends || []).map((t) => `<p class="warn-inline"><b>${esc(t.label)}.</b> ${esc(t.advice)}</p>`).join('')}
    ${feed ? `<p>${feed.feedListed ? '<b>Listed in a live threat feed.</b>' : 'Not found in the current threat feed.'} <span class="muted">${esc(feed.feed.source)}, ${feed.feed.indicatorCount} indicators.</span></p>` : ''}
    </article><h4>Extracted identifiers</h4>${pills(c.extracted || [], 'No identifiers extracted yet.')}`;
}
function renderIncoming() {
  const c = incomingCase;
  $('#i-approve').disabled = !c || c.status !== 'pending_approval';
  $('#i-report').disabled = !c;
  $('#i-next').disabled = !c;
  if (!c) return;
  $('#incoming-status').textContent = `${c.label} · ${c.status.replace(/_/g, ' ')} · ${c.origin || 'incoming'}`;
  $('#incoming-chat').innerHTML = (c.messages || []).length
    ? c.messages.map((m) => `<div class="msg ${m.from === 'honeypot_ai' ? 'netra' : m.from === 'officer' ? 'officer' : 'suspect'}">${esc(m.text)}<small>${m.from === 'honeypot_ai' ? 'Netra' : m.from === 'officer' ? 'Officer' : 'Suspect'} · ${esc(fmtTime(m.t))}</small></div>`).join('')
    : '<p class="muted">No conversation yet. Approval is required before Netra replies.</p>';
  $('#incoming-chat').scrollTop = $('#incoming-chat').scrollHeight;
  $('#incoming-intel').innerHTML = intelHtml(c);
}
async function renderIncomingQueue() {
  try {
    const { cases, pending } = await api('/api/incoming');
    $('#incoming-pending').textContent = pending ? `${pending} waiting` : '';
    $('#incoming-cases').innerHTML = cases.length ? cases.slice().reverse().map((c) => `<article class="rec case-row">
      <div><b>${esc(c.label)}</b><div class="muted">${esc(c.script?.script || c.classification)} · ${esc(fmtTime(c.created || c.createdAt))}</div>
      <span class="pill">${esc(c.status.replace(/_/g, ' '))}</span>${c.incomingRisk ? `<span class="pill">risk ${c.incomingRisk.score}</span>` : ''}</div>
      <button type="button" data-pick-incoming="${esc(c.id)}">Open</button></article>`).join('')
      : '<div class="empty"><b>No incoming cases.</b><p>Connected WhatsApp or Telegram messages and citizen forwards will appear here.</p></div>';
    document.querySelectorAll('[data-pick-incoming]').forEach((b) => b.onclick = async () => {
      const fresh = await api('/api/incoming');
      incomingCase = fresh.cases.find((c) => c.id === b.dataset.pickIncoming);
      renderIncoming();
      scrollToEl($('#selected-case'));
    });
    if (incomingCase) {
      const fresh = cases.find((c) => c.id === incomingCase.id);
      if (fresh && (fresh.messages || []).length !== (incomingCase.messages || []).length) {
        incomingCase = fresh;
        renderIncoming();
      }
    }
  } catch { /* queue refresh is best-effort */ }
}
$('#fwd-send').onclick = async () => {
  const text = $('#fwd-text').value.trim();
  if (!text) { toast('Paste the actual message first.', 'error'); return; }
  const btn = $('#fwd-send');
  busy(btn, true, 'Adding…');
  try {
    const r = await post('/api/incoming/forward', { text, channel: 'whatsapp', reporter: 'public' });
    incomingCase = r.case;
    $('#fwd-text').value = '';
    $('#fwd-verdict').innerHTML = `<div class="verdict ${esc(r.verdict)} reveal"><b>${esc(r.verdictText)}</b><p>Risk ${r.score}/100 · ${esc(r.script.script)}. ${esc(r.nextStep)}</p></div>`;
    renderIncoming();
    renderIncomingQueue();
    renderMoneyTrail();
  } catch (err) { toast(err.message, 'error'); }
  finally { busy(btn, false); }
};
$('#i-approve').onclick = async () => {
  if (!incomingCase) return;
  try {
    incomingCase = await post(`/api/spy/${incomingCase.id}/approve`);
    renderIncoming();
    renderIncomingQueue();
    toast(incomingCase.delivery?.sent ? 'Engagement approved and opening sent.' : 'Engagement approved. Connect WhatsApp or Telegram to deliver replies automatically.');
  } catch (err) { toast(err.message, 'error'); }
};
$('#i-next').onclick = async () => {
  const text = $('#incoming-next').value.trim();
  if (!incomingCase || !text) return;
  try {
    const r = await post(`/api/spy/${incomingCase.id}/incoming`, { text });
    incomingCase = r.case || r;
    $('#incoming-next').value = '';
    renderIncoming();
    renderIncomingQueue();
    renderMoneyTrail();
    if (r.replied === false) toast(r.reason || 'Message recorded; Netra did not reply.', 'error');
  } catch (err) { toast(err.message, 'error'); }
};
$('#incoming-next').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#i-next').click(); });
$('#i-report').onclick = async () => {
  if (!incomingCase) return;
  try { showReport($('#incoming-intel'), await api(`/api/spy/${incomingCase.id}/report`)); }
  catch (err) { toast(err.message, 'error'); }
};
async function renderMoneyTrail() {
  try {
    const t = await api('/api/money-trail');
    $('#money-trail').innerHTML = `<p class="muted">Amounts mentioned in cases: ₹${Number(t.totalAmountMentionedInr || 0).toLocaleString('en-IN')} · payment nodes ${t.counts.paymentNodes} · repeat hubs ${t.counts.repeatHubs}</p>` +
      ((t.freezeCandidates || []).map((n) => `<article class="rec"><b>${esc(n.type)}: ${esc(n.value)}</b>
        <span class="pill ${n.freezeScore >= 70 ? 'crit' : 'high'}">freeze priority ${n.freezeScore}</span>
        <p class="muted">${n.reasons.map(esc).join('; ')} · seen in ${n.sightings} case(s)</p></article>`).join('')
        || '<div class="empty"><b>No payment trail yet.</b><p>UPI and bank identifiers from actual cases will be ranked here.</p></div>');
  } catch { /* supplementary */ }
}
$('#mt-refresh').onclick = renderMoneyTrail;
const freezeBtn = $('#freeze-packet');
if (freezeBtn) freezeBtn.onclick = async () => {
  try {
    const t = await api('/api/freeze-packet');
    $('#money-trail').innerHTML = `<p class="muted">Golden-hour freeze packet ready · ${t.freezeQueue.length} account(s) queued · SHA-256 ${esc(t.sha256.slice(0, 16))}…</p>` +
      `<p class="warn-inline">${esc(t.goldenHourNote)}</p>` +
      (t.freezeQueue.map((q) => `<article class="rec"><b>${q.order}. [${esc(q.tier)}] ${esc(q.type)}: ${esc(q.value)}</b><p class="muted">${esc(q.why)}</p></article>`).join('')
        || '<div class="empty"><b>No payment identifiers yet.</b><p>Collect UPI/bank details in a case first, then regenerate.</p></div>') +
      '<p><a class="btn" href="/api/freeze-packet?format=text" download>Download freeze packet (.txt)</a></p>';
  } catch (err) { toast(err.message, 'error'); }
};
setInterval(() => { if ($('#tab-officer').classList.contains('active')) renderIncomingQueue(); }, 5000);

loadStatus();
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

// ---------- Daily Life Shield (v6.7) ----------
function dailyHtml(d) {
  if (!d) return '';
  const warn = (w) => `<li><b>${esc(w.level.toUpperCase())}:</b> ${esc(w.text)}</li>`;
  let html = '';
  if (d.upi) {
    html += `<h4>UPI / QR check — risk ${esc(d.upi.risk)}</h4>
      <p>${d.upi.vpa ? `Payee UPI ID: <b>${esc(d.upi.vpa)}</b>` : ''}${d.upi.handleBank ? ` (${esc(d.upi.handleBank)})` : ''}${d.upi.payeeName ? ` · Display name: <b>${esc(d.upi.payeeName)}</b>` : ''}${d.upi.amount ? ` · Amount filled in: <b>Rs ${esc(d.upi.amount)}</b>` : ''}</p>
      <ul class="evidence-list">${d.upi.warnings.map(warn).join('')}</ul>
      <p class="fineprint">${esc(d.upi.rule)}</p>`;
  }
  if (d.senderId) {
    html += `<h4>SMS sender check — risk ${esc(d.senderId.risk)}</h4>
      <ul class="evidence-list">${d.senderId.warnings.map(warn).join('')}</ul>`;
  }
  if (d.phones && d.phones.length) {
    html += `<h4>Number check</h4><ul class="evidence-list">${d.phones.map((ph) =>
      `<li><b>${esc(ph.input)} — ${esc(ph.label)}.</b> ${esc(ph.guidance)}</li>`).join('')}</ul>`;
  }
  return html;
}
function familyWarningHtml(d) {
  if (!d || !d.familyWarning) return '';
  return `<h4>Warn your family</h4>
    <p class="muted">One ready-to-forward warning in English and Tamil. Links and numbers inside it are defanged, so forwarding cannot hurt anyone.</p>
    <div class="row compact">
      <button class="btn" type="button" data-copy-family="english">Copy English warning</button>
      <button class="btn" type="button" data-copy-family="tamil">Copy Tamil warning</button>
      <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(d.familyWarning.english)}">Share on WhatsApp</a>
    </div>`;
}
const _verdictHtmlDaily = verdictHtml;
verdictHtml = function (v) {
  const base = _verdictHtmlDaily(v);
  if (!v.daily) return base;
  const extra = dailyHtml(v.daily) + familyWarningHtml(v.daily);
  return extra ? base.replace(/<\/article>\s*$/, extra + '</article>') : base;
};
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-copy-family]');
  if (!btn || !window.__netraFamilyWarning) return;
  try {
    await navigator.clipboard.writeText(window.__netraFamilyWarning[btn.dataset.copyFamily]);
    toast('Family warning copied. Paste it in your family group.');
  } catch { toast('Copy is not available in this browser.', 'error'); }
});
async function runDailyCheck() {
  const value = $('#daily-input').value.trim();
  if (!value) { toast('Enter a UPI ID, QR text, SMS header or phone number first.', 'error'); $('#daily-input').focus(); return; }
  const btn = $('#btn-daily');
  busy(btn, true, 'Checking…');
  try {
    const isPhone = /^[+\d][\d\s-]{5,}$/.test(value) && !value.includes('@');
    const d = await post('/api/daily', isPhone ? { text: '', phone: value } : { text: value });
    const html = dailyHtml(d);
    $('#daily-result').innerHTML = html || '<p class="muted">Nothing recognisable found. Paste the full UPI/QR text, the SMS header (like VM-HDFCBK), or the calling number.</p>';
    scrollToEl($('#daily-result'));
  } catch (e) { toast(e.message, 'error'); } finally { busy(btn, false); }
}
$('#btn-daily').onclick = runDailyCheck;
$('#daily-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') runDailyCheck(); });

async function loadDailyBrief() {
  try {
    const b = await api('/api/daily-brief');
    const scam = b.scamOfTheDay
      ? `<p><b>Scam pattern to know today:</b> ${esc(b.scamOfTheDay.label)}</p><p>${esc(b.scamOfTheDay.advice)}</p>` : '';
    $('#daily-brief').innerHTML = `${scam}<p class="fineprint">${esc(b.note)}</p>`;
    renderHardening(b.checklist || []);
  } catch { $('#daily-brief').innerHTML = '<p class="muted">Daily brief unavailable right now. The checks below still work.</p>'; }
}
function renderHardening(items) {
  let done = {};
  try { done = JSON.parse(localStorage.getItem('netra-hardening') || '{}'); } catch { done = {}; }
  const list = $('#hardening-list');
  list.innerHTML = items.map((item) => `
    <label class="check-line hardening-item">
      <input type="checkbox" data-hardening="${esc(item.key)}" ${done[item.key] ? 'checked' : ''}>
      <span><b>${esc(item.title)}.</b> ${esc(item.steps)}</span>
    </label>`).join('');
  const updateScore = () => {
    const total = items.length || 1;
    const count = items.filter((i) => done[i.key]).length;
    $('#hardening-score').textContent = `Phone safety ${Math.round((count / total) * 100)}% (${count}/${total})`;
  };
  list.querySelectorAll('[data-hardening]').forEach((box) => {
    box.onchange = () => {
      done[box.dataset.hardening] = box.checked;
      try { localStorage.setItem('netra-hardening', JSON.stringify(done)); } catch { /* private mode */ }
      updateScore();
      if (items.every((i) => done[i.key])) toast('Phone fully hardened. Now do the same on your parents\u2019 phones.');
    };
  });
  updateScore();
}
loadDailyBrief();

// ---------- v7.0 Money Guard + Evidence Vault + Live Proof ----------
function mgHtml(g) {
  const cls = g.score >= 55 ? 'crit' : g.score >= 30 ? 'high' : 'low';
  const factors = g.factors.map((f) => `<li><b>+${f.points} ${esc(f.label)}.</b> ${esc(f.detail)}</li>`).join('');
  const checks = g.checks.map((c) => `<li>${esc(c)}</li>`).join('');
  return `<article class="verdict suspicious"><div class="row compact"><span class="pill ${cls}">${esc(g.decision)}</span>
    <b>Risk ${g.score}/100</b>${g.amountRatio ? `<span class="muted">${g.amountRatio}x your usual amount</span>` : ''}
    <span class="muted">${esc(g.method)} — reversal: ${esc(g.reversibility)}</span></div>
    <h4>Why — every point explained</h4><ul class="reasons">${factors}</ul>
    <p><b>Safer path:</b> ${esc(g.safeAlternative)}</p>
    <h4>30-second checks</h4><ol class="steps">${checks}</ol>
    <p class="fineprint">${esc(g.note)}</p></article>`;
}
$('#btn-money-guard').onclick = async () => {
  const btn = $('#btn-money-guard'); busy(btn, true, 'Deciding…');
  try {
    const g = await post('/api/money-guard', {
      text: $('#public-text').value, amountInr: Number($('#mg-amount').value) || null,
      usualAmountInr: Number($('#mg-usual').value) || null,
      firstTimePayee: $('#mg-first').checked, method: $('#mg-method').value,
    });
    $('#mg-result').innerHTML = mgHtml(g); scrollToEl($('#mg-result'));
  } catch (e) { toast(e.message, 'error'); } finally { busy(btn, false); }
};
$('#btn-evidence').onclick = async () => {
  const text = $('#public-text').value.trim();
  if (!text) { toast('Paste the suspicious message above first.', 'error'); $('#public-text').focus(); return; }
  const btn = $('#btn-evidence'); busy(btn, true, 'Building packet…');
  try {
    const p = await post('/api/evidence-vault', { text, amountInr: Number($('#mg-amount').value) || null });
    window.__netraPacket = p;
    $('#mg-result').innerHTML = `<article class="verdict suspicious"><h4>Evidence packet ready</h4>
      <p><b>${esc(p.pattern)}</b> — ${esc(p.goldenHour)}</p>
      <p class="fineprint">SHA-256 ${esc(p.sha256)}</p>
      <h4>Call 1930 — say this</h4><p>${esc(p.drafts.call1930Script)}</p>
      <div class="row compact"><button class="btn" type="button" data-copy-packet="bankDispute">Copy bank dispute</button>
      <button class="btn" type="button" data-copy-packet="ncrpComplaint">Copy cybercrime.gov.in complaint</button>
      <button class="btn" type="button" data-download-packet>Download packet</button></div>
      <ol class="steps">${p.checklist.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>
      <p class="fineprint">${esc(p.note)}</p></article>`;
    scrollToEl($('#mg-result'));
  } catch (e) { toast(e.message, 'error'); } finally { busy(btn, false); }
};
document.addEventListener('click', async (e) => {
  const copy = e.target.closest('[data-copy-packet]');
  if (copy && window.__netraPacket) {
    try { await navigator.clipboard.writeText(window.__netraPacket.drafts[copy.dataset.copyPacket]); toast('Copied. Paste it where it is needed.'); }
    catch { toast('Copy is not available in this browser.', 'error'); }
  }
  if (e.target.closest('[data-download-packet]') && window.__netraPacket) {
    const blob = new Blob([JSON.stringify(window.__netraPacket, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'netra-evidence-packet.json'; a.click(); URL.revokeObjectURL(a.href);
  }
});
$('#btn-proof').onclick = async () => {
  const btn = $('#btn-proof'); busy(btn, true, 'Running live checks…');
  const cases = [
    { label: 'Test case: refund collect trap', text: 'Your refund of Rs 4,999 is ready. Approve the collect request and enter PIN to receive it immediately.', amountInr: 4999, usualAmountInr: 500, firstTimePayee: true },
    { label: 'Test case: recovery-agent second scam', text: 'Your frozen money can be released. Pay the processing fee now and do not tell your bank.', amountInr: 15000, usualAmountInr: 1000, firstTimePayee: true },
    { label: 'Test case: normal small payment', text: 'Lunch money for today, thanks!', amountInr: 200, usualAmountInr: 500, firstTimePayee: false },
  ];
  try {
    const impact = await api('/api/impact');
    const rows = [];
    for (const s of cases) {
      const t0 = performance.now();
      const g = await post('/api/money-guard', s);
      rows.push(`<li><b>${esc(s.label)}:</b> ${esc(g.decision)} — risk ${g.score}/100 in ${Math.round(performance.now() - t0)} ms</li>`);
    }
    $('#proof-result').innerHTML = `<article class="verdict suspicious"><h4>Live proof — real engine, labelled test cases</h4>
      <p>${impact.scamPatterns} scam patterns tracked · version ${esc(impact.version)} · ${esc(impact.track)}</p>
      <ul class="reasons">${rows.join('')}</ul><p class="fineprint">${esc(impact.note)}</p></article>`;
    scrollToEl($('#proof-result'));
  } catch (e) { toast(e.message, 'error'); } finally { busy(btn, false); }
};
