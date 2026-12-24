'use strict';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let state = null, currentCase = null;

document.querySelectorAll('.flow-card').forEach((b) => b.onclick = () => {
  document.querySelectorAll('.flow-card').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + b.dataset.tab));
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
const adv = $('#advanced');
if (adv) adv.addEventListener('toggle', () => { if (adv.open) { renderMap().catch(()=>{}); loadProfile(); } });
document.querySelectorAll('[data-focus]').forEach((b) => b.onclick = () => $('#' + b.dataset.focus).focus());
document.querySelectorAll('[data-show]').forEach((b) => b.onclick = () => { $('#' + b.dataset.show).hidden = false; $('#' + b.dataset.show).scrollIntoView({ behavior: 'smooth' }); });
$('#btn-font').onclick = () => document.body.classList.toggle('bigfont');

async function api(path, opts) { const r = await fetch(path, opts); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || r.status); return d; }
const post = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });

async function loadEngine() {
  try { const e = await api('/api/engine'); $('#engine').textContent = e.mode + (e.gemini ? ' · Gemini ✓' : ' · add GEMINI_API_KEY'); }
  catch { $('#engine').textContent = 'engine ?'; }
}
function renderStats() {
  if (!state) return; const s = state.stats;
  $('#stats').innerHTML = [[s.complaints, 'complaints'], [s.domains, 'domains'], [s.critical, 'critical'], [s.clusters, 'gang clusters'], [s.upis, 'UPI IDs']]
    .map(([v, l]) => `<div class="stat"><b>${v}</b>${l}</div>`).join('');
  $('#feed-status').textContent = (state.feedStatus || []).map((f) => `${f.name}: ${f.status}`).join(' · ');
  renderRecords(); renderPosterPredict(); renderAudit();
}
async function loadDemo() {
  $('#feed-status').textContent = 'Loading real feed indicators…';
  state = await api('/api/demo'); renderStats();
}
$('#btn-demo').onclick = () => loadDemo().catch((e) => alert(e.message));
$('#file').onchange = async (e) => {
  const text = await e.target.files[0].text();
  state = await post('/api/ingest', text.includes(',') ? { csv: text } : { text }); renderStats();
};

// Public check + voice verdict
function speak(text) {
  try { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-IN'; speechSynthesis.speak(u); } catch { /* unsupported */ }
}
$('#btn-check').onclick = async () => {
  const text = $('#public-text').value.trim(); if (!text) return alert('Please paste a message');
  const v = await post('/api/rescue', { text });
  const label = v.verdict === 'danger' ? '🔴 NOT SAFE! Do not click or pay!' : v.verdict === 'suspicious' ? '🟠 Suspicious — be careful!' : '🟢 No major danger detected — still be careful';
  const ids = (v.shared?.identifiers || []).map((i) => `<span class="pill">${esc(i.type)}: ${esc(i.value)}</span>`).join('');
  $('#verdict').innerHTML = `<div class="verdict ${v.verdict}"><b>${label}</b> (score ${v.score}/100)<br>${ids || ''}<br><small>If this is fraud, an officer can deploy the Netra honeypot to identify the gang. If you sent money, call 1930 immediately.</small></div>`;
  speak(label);
};
$('#btn-mic').onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert('Voice input is not available in this browser — please type instead');
  const r = new SR(); r.lang = 'en-IN'; r.onresult = (e) => { $('#public-text').value = e.results[0][0].transcript; }; r.start();
};
let timerInt = null;
$('#btn-timer').onclick = () => {
  let sec = 3600; clearInterval(timerInt);
  timerInt = setInterval(() => { sec--; $('#timer-val').textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); if (sec <= 0) clearInterval(timerInt); }, 1000);
};

// Officer
function levelClass(l) { return { Critical: 'crit', High: 'high', Medium: 'med', Low: 'low' }[l] || ''; }
function renderRecords() {
  if (!state) { $('#records').innerHTML = '<p class="muted">Load live feed demo first.</p>'; return; }
  const q = ($('#search').value || '').toLowerCase(), f = $('#filter').value;
  const rows = state.records.filter((r) => (!f || r.risk.level === f) && (!q || (r.domain + r.fraudType).toLowerCase().includes(q))).slice(0, 60);
  $('#records').innerHTML = rows.map((r) => `<div class="rec">
    <b>${esc(r.domain)}</b> <span class="pill ${levelClass(r.risk.level)}">${r.risk.level} ${r.risk.score}</span>
    <span class="pill">${esc(r.fraudType)}</span>${r.clusterId ? `<span class="pill">cluster ${esc(r.clusterId)}</span>` : ''}
    <div class="muted">${esc(r.source)} · complaints ${r.complaintCount} · ${esc((r.risk.reasons || []).map(x=>typeof x==='string'?x:x.why).join('; '))}</div>
    <div class="row">
      <button onclick="triage('${esc(r.domain)}','confirmed')">✅ Confirm fraud</button>
      <button onclick="triage('${esc(r.domain)}','benign')">Benign</button>
      <button onclick="triage('${esc(r.domain)}','monitor')">Monitor</button>
      <a class="btn" href="/api/notice?domain=${encodeURIComponent(r.domain)}">📄 79(3)(b) notice</a>
      <a class="btn" href="/api/evidence?domain=${encodeURIComponent(r.domain)}" target="_blank">Evidence packet</a>
      ${r.decision ? `<span class="pill">decision: ${esc(r.decision)}</span>` : ''}
    </div></div>`).join('') || '<p class="muted">No records match.</p>';
}
window.triage = async (domain, decision) => { await post('/api/triage', { domain, decision }); const r = state.records.find((x) => x.domain === domain); if (r) r.decision = decision; renderRecords(); renderAudit(); };
$('#search').oninput = renderRecords; $('#filter').onchange = renderRecords;
function renderPosterPredict() {
  if (!state) return;
  $('#poster-predict').innerHTML =
    (state.clusters || []).slice(0, 5).map((c) => `<button onclick="poster('${esc(c.id)}')">📣 Poster ${esc(c.id)} (${(c.domains || []).length} sites)</button>`).join(' ') +
    '<div id="poster-out"></div>' +
    (state.predictive || []).map((p) => `<div class="rec">🔮 <b>${esc(p.from)}</b> next likely: ${(p.watchlist || []).slice(0, 6).map(esc).join(', ')}</div>`).join('');
}
window.poster = async (id) => { const p = await api('/api/poster?cluster=' + encodeURIComponent(id)); $('#poster-out').innerHTML = `<div class="rec"><pre style="white-space:pre-wrap">${esc(p.whatsapp || p.text || JSON.stringify(p, null, 2))}</pre></div>`; };
async function renderAudit() { try { const { audit } = await api('/api/audit'); $('#audit').innerHTML = audit.slice(-30).reverse().map((a) => `${esc(a.at)} ${esc(a.action)} — ${esc(a.detail)}`).join('<br>'); } catch { /* noop */ } }

// Thoon
async function loadPersonas() {
  const ps = await api('/api/personas');
  $('#personas').innerHTML = ps.map((p) => `<button onclick="newCase('${esc(p.key)}')">🪤 ${esc(p.label)}<br><small>${esc(p.platform)} · ${esc(p.handle)}</small></button>`).join('<br>');
  renderCases();
}
window.newCase = async (persona) => { currentCase = await post('/api/cases', { persona }); renderCase(); renderCases(); };
async function renderCases() {
  const { cases } = await api('/api/cases');
  $('#cases').innerHTML = cases.map((c) => `<div class="rec"><b>${esc(c.label)}</b><br><span class="pill">${esc(c.status)}</span><span class="pill">${esc(c.classification)}</span><br><button onclick="pickCase('${esc(c.id)}')">Open</button></div>`).join('') || '<p class="muted">No cases yet.</p>';
}
window.pickCase = async (id) => { const { cases } = await api('/api/cases'); currentCase = cases.find((c) => c.id === id); renderCase(); };
function renderCase() {
  if (!currentCase) return; const c = currentCase;
  $('#thoon-status').innerHTML = `<b>${esc(c.label)}</b> · ${esc(c.status)} · victim persona: ${esc(c.victimPersona?.label || c.victimPersona?.name || '')} · intent: ${esc(c.intent || '—')} · engine: ${esc(c.engine || '—')}`;
  $('#chat').innerHTML = c.messages.map((m) => `<div class="msg ${esc(m.from)}">${esc(m.text)}<small>${esc(m.from)}${m.goal ? ' · goal: ' + esc(m.goal) : ''}</small></div>`).join('');
  $('#extracted').innerHTML = c.extracted.map((e) => `<span class="pill">${esc(e.type)}: ${esc(e.value)}</span>`).join('') || '<p class="muted">Nothing extracted yet.</p>';
  loadProfile();
}
async function caseAct(action, body) {
  if (!currentCase) return alert('Create a case first');
  try { currentCase = await post(`/api/cases/${currentCase.id}/${action}`, body); renderCase(); renderCases(); }
  catch (e) { alert(e.message); }
}
$('#t-approve').onclick = () => caseAct('approve');
$('#t-step').onclick = () => caseAct('step');
$('#t-pause').onclick = () => caseAct('pause');
$('#t-resume').onclick = () => caseAct('resume');
$('#t-custom').onclick = () => caseAct('step', { incoming: $('#custom').value });
$('#t-takeover').onclick = () => caseAct('takeover', { text: $('#takeover').value });
$('#t-report').onclick = async () => {
  if (!currentCase) return alert('Create a case first');
  const r = await api(`/api/cases/${currentCase.id}/report`);
  $('#extracted').innerHTML = `<div class="rec"><b>Police Intelligence Report</b><pre style="white-space:pre-wrap;font-size:12px">${esc(JSON.stringify(r.policeIntelligence, null, 2))}</pre><small>SHA-256 ${esc(r.sha256)}</small></div>`;
};
async function loadProfile() {
  try {
    const p = await api('/api/profile');
    $('#profile').innerHTML = `<span class="pill">${p.counts.nodes} nodes</span><span class="pill">${p.counts.edges} links</span>` +
      `<span class="pill">${p.counts.crossLinks} patrol∩honeypot</span>` +
      (p.freezeList.length ? `<div>🧊 Freeze list: ${p.freezeList.map(esc).join(', ')}</div>` : '') +
      (p.crossLinks.length ? p.crossLinks.map((c) => `<div class="rec">⚡ ${esc(c.label)} — ${esc(c.note)}</div>`).join('') : '<p class="muted">Cross-links appear when honeypot extracts patrol-seen identifiers.</p>');
  } catch { /* demo not loaded */ }
}

// Net map (SVG radial graph from shared profile + clusters)
async function renderMap() {
  if (!state) await loadDemo();
  const p = await api('/api/profile');
  const nodes = p.nodes.slice(0, 42);
  const cx = 500, cy = 260;
  const pos = new Map(nodes.map((n, i) => { const a = (i / Math.max(nodes.length, 1)) * Math.PI * 2; const r = n.kind === 'domain' ? 150 : 225; return [n.id, [cx + r * Math.cos(a), cy + r * 0.72 * Math.sin(a)]]; }));
  const lines = p.edges.filter((e) => pos.has(e.a) && pos.has(e.b)).slice(0, 90)
    .map((e) => { const [x1, y1] = pos.get(e.a), [x2, y2] = pos.get(e.b); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#a87c2a" stroke-opacity=".35"/>`; }).join('');
  const dots = nodes.map((n) => { const [x, y] = pos.get(n.id); const col = n.sources.length > 1 ? '#a87c2a' : n.kind === 'domain' ? '#067647' : n.kind === 'case' ? '#b42318' : '#122a46';
    return `<circle cx="${x}" cy="${y}" r="7" fill="${col}"><title>${esc(n.label)} (${esc(n.kind)})</title></circle><text x="${x + 9}" y="${y + 4}" fill="#344054" font-size="11">${esc(String(n.label).slice(0, 26))}</text>`; }).join('');
  $('#netmap').innerHTML = `<svg viewBox="0 0 1000 520" role="img" aria-label="Fraud network graph">${lines}${dots}</svg>
    <p class="muted">Green: domain · Navy: identifier · Red: honeypot case · Brass: seen by patrol AND honeypot · ${p.counts.nodes} nodes / ${p.counts.edges} links</p>`;
  $('#clusters').innerHTML = (state.clusters || []).map((c) => `<div class="rec"><b>Cluster ${esc(c.id)}</b> — ${(c.domains || []).map(esc).join(', ')}</div>`).join('');
  $('#heat').innerHTML = '<div class="heat">' + (state.heat || []).map((h) => `<div><b>${esc(h.district)}</b><br>${h.domains} domains · max risk ${h.maxRisk}</div>`).join('') + '</div>';
}
loadEngine(); loadPersonas().catch(() => {});

// ---- Netra AI Spy console ----
let spyCase = null, spyTimer = null;
async function loadConnectors() {
  try {
    const c = await api('/api/connectors');
    $('#connector-status').innerHTML =
      `<span class="pill ${c.whatsapp.configured ? 'low' : 'high'}">WhatsApp: ${esc(c.whatsapp.mode)}</span>` +
      `<span class="pill ${c.telegram.configured ? 'low' : 'high'}">Telegram: ${esc(c.telegram.mode)}</span>`;
    const e = await api('/api/engine');
    const personaOpts = '<option value="">Auto victim persona</option>' +
      (e.victimPersonas || []).map((p) => `<option value="${esc(p.id)}">${esc(p.name)} ${p.age}, ${esc(p.city)} — ${esc(p.job)}</option>`).join('');
    $('#spy-persona').innerHTML = personaOpts;
    const vp = $('#voice-persona'); if (vp) vp.innerHTML = personaOpts;
    const ocp = $('#oc-persona'); if (ocp) ocp.innerHTML = personaOpts;
  } catch { /* noop */ }
}
function renderSpy() {
  if (!spyCase) return; const c = spyCase;
  $('#spy-status').innerHTML = `<b>${esc(c.label)}</b> · <span class="pill">${esc(c.status)}</span>` +
    `<span class="pill">${esc(c.classification)}</span><span class="pill">victim: ${esc(c.victimPersona?.name)} ${c.victimPersona?.age}, ${esc(c.victimPersona?.city)}</span>` +
    `<span class="pill">delivery: ${esc(c.delivery?.mode || 'not_sent')}</span>` +
    (c.status === 'pending_approval' ? `<div class="warn">Opening ready: “${esc(c.opening)}”<br>It is sent only after approval.</div>` : '');
  $('#spy-chat').innerHTML = c.messages.map((m) =>
    `<div class="msg ${esc(m.from)}">${esc(m.text)}<small>${m.from === 'honeypot_ai' ? '🕵️ Netra spy' : m.from === 'officer' ? '👮 Officer' : '🎯 Suspect'}${m.goal ? ' · ' + esc(m.goal) : ''}${m.delivery ? ' · ' + esc(m.delivery) : ''}</small></div>`).join('')
    || '<p class="muted">No messages yet. Approve to begin.</p>';
  $('#spy-chat').scrollTop = 1e9;
  $('#spy-intel').innerHTML = c.extracted.map((e) => `<span class="pill">${esc(e.type)}: ${esc(e.value)}</span>`).join('')
    || '<p class="muted">Intel will be collected during the conversation…</p>';
  const linked = c.investigation?.linked || [];
  $('#spy-linked').innerHTML = linked.length
    ? linked.map((l) => `<div class="rec">⚡ ${esc(l.source)} ${esc(l.domain || l.label || '')} — matched ${esc((l.matched || []).join(', '))}<br><small>${esc(l.note)}</small></div>`).join('')
    : '<p class="muted">No patrol or case cross-match yet.</p>';
}
async function renderSpyCases() {
  const { cases } = await api('/api/spy');
  $('#spy-cases').innerHTML = cases.map((c) =>
    `<div class="rec"><b>${esc(c.label)}</b><br><span class="pill">${esc(c.status)}</span><span class="pill">${esc(c.classification)}</span><br><button onclick="pickSpy('${esc(c.id)}')">Open</button></div>`).join('')
    || '<p class="muted">No spy cases yet.</p>';
}
window.pickSpy = async (id) => { const { cases } = await api('/api/spy'); spyCase = cases.find((c) => c.id === id); renderSpy(); };
$('#spy-deploy').onclick = async () => {
  const target = $('#spy-target').value.trim(); if (!target) return alert('Please enter a suspect number or link');
  try {
    spyCase = await post('/api/spy/target', { target, channel: $('#spy-channel').value,
      context: $('#spy-context').value, personaId: $('#spy-persona').value || undefined });
    renderSpy(); renderSpyCases();
  } catch (e) { alert(e.message); }
};
async function spyAct(action, body) {
  if (!spyCase) return alert('Please enter a target first');
  try {
    const r = await post(`/api/spy/${spyCase.id}/${action}`, body);
    spyCase = r.case || r; renderSpy(); renderSpyCases();
    if (action === 'incoming' && r.replied === false) alert(r.reason);
  } catch (e) { alert(e.message); }
}
$('#s-approve').onclick = () => spyAct('approve');
$('#s-pause').onclick = () => spyAct('pause');
$('#s-resume').onclick = () => spyAct('resume');
$('#s-incoming').onclick = () => { const t = $('#spy-incoming').value.trim(); if (t) { $('#spy-incoming').value = ''; spyAct('incoming', { text: t }); } };
$('#spy-incoming').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#s-incoming').click(); });
$('#s-takeover').onclick = () => spyAct('takeover', { text: $('#spy-takeover').value });
$('#s-report').onclick = async () => {
  if (!spyCase) return alert('Please enter a target first');
  const r = await api(`/api/spy/${spyCase.id}/report`);
  $('#spy-intel').innerHTML = `<div class="rec"><b>Police Intelligence Report</b><pre style="white-space:pre-wrap;font-size:12px">${esc(JSON.stringify(r.policeIntelligence, null, 2))}</pre><small>SHA-256 ${esc(r.sha256)}</small></div>`;
};
// Live refresh so real WhatsApp/Telegram webhook replies appear in console.
spyTimer = setInterval(async () => {
  if (!spyCase || !$('#advanced')?.open) return;
  try { const { cases } = await api('/api/spy'); const fresh = cases.find((c) => c.id === spyCase.id);
    if (fresh && fresh.messages.length !== spyCase.messages.length) { spyCase = fresh; renderSpy(); } } catch { /* noop */ }
}, 4000);
loadConnectors().then(renderSpyCases).catch(() => {});

// ---- Netra v3 incoming-first + voice call demo ----
let incomingCase = null, voiceCase = null, voiceTimerInt = null, voiceSec = 0;
let mediaRecorder = null, recordedChunks = [];
function intelHtml(c) {
  const script = c.script || {};
  return `<div class="rec"><b>${esc(script.script || c.classification || '—')}</b>` +
    (script.confidence ? ` <span class="pill">confidence ${Math.round(script.confidence * 100)}%</span>` : '') +
    (c.incomingRisk ? `<span class="pill ${c.incomingRisk.verdict === 'danger' ? 'crit' : c.incomingRisk.verdict === 'suspicious' ? 'high' : 'low'}">risk ${c.incomingRisk.score}/100</span>` : '') +
    ((script.markers || []).map((m) => `<div>• ${esc(m.label)}</div>`).join('')) +
    ((script.trends || []).map((t) => `<div class="warn">🔥 2026 trend: <b>${esc(t.label)}</b><br><small>${esc(t.advice)}</small></div>`).join('')) +
    (c.feedCheck ? `<div>${c.feedCheck.feedListed ? '🔴 <b>Live threat-feed listed!</b> ' + c.feedCheck.matched.map((m) => esc(m.domain)).join(', ') : '🟢 Feed check: not listed'} <small>(${esc(c.feedCheck.feed.source)}, ${c.feedCheck.feed.indicatorCount} indicators${c.feedCheck.feed.cached ? ', cached ' + esc(String(c.feedCheck.feed.fetchedAt).slice(0,10)) : ', live'})</small></div>` : '') +
    ((c.feedCheck?.lookalikes || []).map((l) => `<div>⚠️ ${esc(l.why)}: ${esc(l.domain)}</div>`).join('')) + '</div>' +
    ((c.extracted || []).map((e) => `<span class="pill">${esc(e.type)}: ${esc(e.value)}</span>`).join('') ||
      '<p class="muted">Intel will be collected during the conversation…</p>');
}
function renderIncoming() {
  if (!incomingCase) return; const c = incomingCase;
  $('#incoming-status').innerHTML = `<b>${esc(c.label)}</b> · <span class="pill">${esc(c.status)}</span>` +
    `<span class="pill">${esc(c.origin || '')}</span><span class="pill">victim: ${esc(c.victimPersona?.name)} ${c.victimPersona?.age}, ${esc(c.victimPersona?.city)}</span>` +
    (c.status === 'pending_approval' ? '<div class="warn">After approval, Netra replies to this message and auto-replies to follow-up messages.</div>' : '');
  $('#incoming-chat').innerHTML = c.messages.map((m) =>
    `<div class="msg ${esc(m.from)}">${esc(m.text)}<small>${m.from === 'honeypot_ai' ? '🕵️ Netra' : m.from === 'officer' ? '👮 Officer' : '🎯 Scammer'}${m.goal ? ' · ' + esc(m.goal) : ''}</small></div>`).join('')
    || '<p class="muted">No messages yet.</p>';
  $('#incoming-chat').scrollTop = 1e9;
  $('#incoming-intel').innerHTML = intelHtml(c);
}
async function renderIncomingQueue() {
  try {
    const { cases, pending, autoEngage } = await api('/api/incoming');
    $('#incoming-pending').textContent = pending ? pending + ' pending approval' : '';
    $('#incoming-cases').innerHTML = (autoEngage ? '<div class="warn">Auto-engage pre-authorised (NETRA_AUTO_ENGAGE=1, test numbers)</div>' : '') +
      (cases.slice().reverse().map((c) =>
        `<div class="rec"><b>${esc(c.label)}</b><br><span class="pill">${esc(c.status)}</span>` +
        `<span class="pill">${esc(c.script?.script || c.classification)}</span>` +
        (c.incomingRisk ? `<span class="pill">risk ${c.incomingRisk.score}</span>` : '') +
        `<br><button onclick="pickIncoming('${esc(c.id)}')">Open</button>` +
        (c.status === 'pending_approval' ? ` <button class="primary" onclick="approveIncoming('${esc(c.id)}')">✅ Approve &amp; Auto-Engage</button>` : '') +
        '</div>').join('') || '<p class="muted">Incoming messages and calls will appear here…</p>');
    if (incomingCase) {
      const fresh = cases.find((c) => c.id === incomingCase.id);
      if (fresh && fresh.messages.length !== incomingCase.messages.length) { incomingCase = fresh; renderIncoming(); }
    }
  } catch { /* noop */ }
}
window.pickIncoming = async (id) => {
  const { cases } = await api('/api/incoming');
  incomingCase = cases.find((c) => c.id === id); renderIncoming();
};
window.approveIncoming = async (id) => {
  incomingCase = await post(`/api/spy/${id}/approve`);
  renderIncoming(); renderIncomingQueue();
};
$('#i-approve').onclick = () => { if (incomingCase) approveIncoming(incomingCase.id); else alert('Please select a case from the queue'); };
$('#i-next').onclick = async () => {
  const t = $('#incoming-next').value.trim(); if (!t || !incomingCase) return;
  $('#incoming-next').value = '';
  const r = await post(`/api/spy/${incomingCase.id}/incoming`, { text: t });
  incomingCase = r.case || r; renderIncoming(); renderIncomingQueue();
  if (r.replied === false) alert(r.reason);
};
$('#i-report').onclick = async () => {
  if (!incomingCase) return alert('Please select a case');
  const r = await api(`/api/spy/${incomingCase.id}/report`);
  $('#incoming-intel').innerHTML = `<div class="rec"><b>Police Intelligence Report</b><pre style="white-space:pre-wrap;font-size:12px">${esc(JSON.stringify(r.policeIntelligence, null, 2))}</pre><small>SHA-256 ${esc(r.sha256)}</small></div>`;
};
$('#sim-send').onclick = async () => {
  const text = $('#sim-text').value.trim(); if (!text) return alert('Please paste a scammer message');
  const r = await post('/api/incoming/simulate', { text, channel: 'whatsapp', autoEngage: $('#sim-auto').checked });
  incomingCase = r.case; $('#sim-text').value = ''; renderIncoming(); renderIncomingQueue();
};
$('#fwd-send').onclick = async () => {
  const text = $('#fwd-text').value.trim(); if (!text) return alert('Please paste the forwarded message');
  const r = await post('/api/incoming/forward', { text, channel: 'whatsapp', reporter: 'public' });
  incomingCase = r.case;
  $('#fwd-verdict').innerHTML = `<div class="verdict ${esc(r.verdict)}"><b>${esc(r.verdictText)}</b><br>` +
    `<small>Score ${r.score}/100 · ${esc(r.script.script)} · ${(r.reasons || []).map(esc).join('; ')}<br>${(r.trendAdvice || []).map(esc).join('<br>')}${r.feedCheck?.feedListed ? '<br>🔴 This link is on a live threat feed!' : ''}<br>${esc(r.nextStep)}</small></div>`;
  speak(r.verdictText.replace(/[^a-zA-Z0-9 .,!?-]/g, ''));
  renderIncoming(); renderIncomingQueue();
};
setInterval(() => { if ($('#tab-officer').classList.contains('active')) renderIncomingQueue(); }, 4000);
renderIncomingQueue();

// Voice call demo: browser speech recognition + selected voice language + local mic recording
function speakReply(text) {
  if (!$('#voice-speak').checked) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = $('#voice-lang').value; u.rate = 0.95;
    const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.startsWith(u.lang.slice(0, 2)));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch { /* TTS unsupported */ }
}
function renderVoice() {
  if (!voiceCase) return; const c = voiceCase;
  $('#voice-status').textContent = `${c.label} · ${c.status} · victim: ${c.victimPersona?.name}, ${c.victimPersona?.city}`;
  const tr = c.call?.transcript || [];
  $('#voice-transcript').innerHTML = tr.map((t) =>
    `<div class="msg ${t.speaker === 'netra' ? 'honeypot_ai' : 'scammer_sim'}">${esc(t.text)}` +
    `<small>${t.speaker === 'netra' ? '🕵️ Netra' : '📞 Caller'} · ${Math.floor(t.tSec / 60)}:${String(t.tSec % 60).padStart(2, '0')}${t.goal ? ' · ' + esc(t.goal) : ''}</small></div>`).join('')
    || '<p class="muted">The call transcript will appear here…</p>';
  $('#voice-transcript').scrollTop = 1e9;
  $('#voice-script').innerHTML = intelHtml({ ...c, extracted: [] });
  $('#voice-intel').innerHTML = (c.extracted || []).map((e) => `<span class="pill">${esc(e.type)}: ${esc(e.value)}</span>`).join('')
    || '<p class="muted">UPI IDs, phone numbers and links will be collected during the call…</p>';
  if (c.call?.summary) $('#voice-intel').innerHTML +=
    `<div class="rec"><b>Call summary</b><pre style="white-space:pre-wrap;font-size:12px">${esc(JSON.stringify(c.call.summary, null, 2))}</pre></div>`;
}
function startVoiceTimer() {
  voiceSec = 0; clearInterval(voiceTimerInt);
  voiceTimerInt = setInterval(() => { voiceSec++;
    $('#voice-timer').textContent = String(Math.floor(voiceSec / 60)).padStart(2, '0') + ':' + String(voiceSec % 60).padStart(2, '0');
  }, 1000);
}
$('#v-start').onclick = async () => {
  voiceCase = await post('/api/voice/start', { from: $('#voice-from').value.trim(),
    personaId: $('#voice-persona').value || undefined });
  startVoiceTimer(); renderVoice(); renderIncomingQueue();
  $('#voice-status').textContent += ' — Answer/approve, then the caller can speak.';
};
$('#v-approve').onclick = async () => {
  if (!voiceCase) return alert('Please start the call first');
  const r = await post(`/api/voice/${voiceCase.id}/approve`);
  voiceCase = r.case; renderVoice(); speakReply(r.spokenReply);
};
async function voiceTurnSend(text) {
  if (!voiceCase) return alert('Please start the call first');
  if (!text) return;
  const r = await post(`/api/voice/${voiceCase.id}/turn`, { transcript: text });
  voiceCase = r.case; renderVoice(); renderIncomingQueue();
  if (r.replied) speakReply(r.spokenReply); else alert(r.reason);
}
$('#v-turn').onclick = () => { const t = $('#voice-text').value.trim(); $('#voice-text').value = ''; voiceTurnSend(t); };
$('#voice-text').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#v-turn').click(); });
document.querySelectorAll('.sample-call').forEach((b) => b.onclick = () => voiceTurnSend(b.dataset.text));
$('#v-mic').onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert('Voice recognition is not available in this browser (try Chrome) — please type instead');
  const r = new SR(); r.lang = $('#voice-lang').value; r.interimResults = true;
  r.onresult = (e) => {
    const t = [...e.results].map((x) => x[0].transcript).join('');
    $('#voice-text').value = t;
    if (e.results[e.results.length - 1].isFinal) { $('#voice-text').value = ''; voiceTurnSend(t); }
  };
  r.onerror = (e) => alert('Mic error: ' + e.error + ' — check microphone permission, or type instead');
  r.start(); $('#voice-status').textContent = '🎤 Listening… speak as the caller (' + r.lang + ')';
};
$('#v-record').onclick = async () => {
  if (mediaRecorder && mediaRecorder.state === 'recording') { mediaRecorder.stop(); $('#v-record').textContent = '⏺ Record mic'; return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordedChunks = []; mediaRecorder = new MediaRecorder(stream);
    mediaRecorder.ondataavailable = (e) => recordedChunks.push(e.data);
    mediaRecorder.onstop = () => {
      const url = URL.createObjectURL(new Blob(recordedChunks, { type: 'audio/webm' }));
      const a = $('#voice-audio'); a.src = url; a.hidden = false;
      stream.getTracks().forEach((t) => t.stop());
    };
    mediaRecorder.start(); $('#v-record').textContent = '⏹ Stop recording';
  } catch { alert('No microphone permission — recording skipped; the transcript is still recorded'); }
};
$('#v-end').onclick = async () => {
  if (!voiceCase) return;
  clearInterval(voiceTimerInt); try { speechSynthesis.cancel(); } catch { /* noop */ }
  voiceCase = await post(`/api/voice/${voiceCase.id}/end`);
  renderVoice(); renderIncomingQueue();
};

// v4 money-trail / mule freeze ranking
async function renderMoneyTrail() {
  const el = $('#money-trail'); if (!el) return;
  try {
    const t = await api('/api/money-trail');
    el.innerHTML = `<p class="muted">Mentioned amount (claims): ₹${t.totalAmountMentionedInr.toLocaleString('en-IN')} · payment nodes ${t.counts.paymentNodes} · repeat hubs ${t.counts.repeatHubs}</p>` +
      (t.freezeCandidates.map((n) => `<div class="rec"><b>${esc(n.type)}: ${esc(n.value)}</b> <span class="pill ${n.freezeScore >= 70 ? 'crit' : 'high'}">freeze ${n.freezeScore}</span><br><small>${n.reasons.map(esc).join('; ')} · cases ${n.sightings}</small></div>`).join('') || '<p class="muted">The freeze ranking will appear here once payment intel is collected…</p>');
  } catch { /* noop */ }
}
const mtBtn = $('#mt-refresh'); if (mtBtn) mtBtn.onclick = renderMoneyTrail;
renderMoneyTrail(); setInterval(renderMoneyTrail, 15000);


// ---- Outbound call: citizen gives number, Netra calls instead ----
let outboundCase = null;
function renderOutbound() {
  if (!outboundCase) return; const c = outboundCase;
  $('#oc-status').textContent = `${c.label} · ${c.status} · ${c.call?.mode || 'demo'} · victim: ${c.victimPersona?.name}, ${c.victimPersona?.city}`;
  const tr = c.call?.transcript || [];
  $('#oc-transcript').innerHTML = tr.map((t) =>
    `<div class="msg ${t.speaker === 'netra' ? 'honeypot_ai' : 'scammer_sim'}">${esc(t.text)}` +
    `<small>${t.speaker === 'netra' ? 'Netra (victim persona)' : 'Person called'} · ${Math.floor(t.tSec / 60)}:${String(t.tSec % 60).padStart(2, '0')}${t.goal ? ' · ' + esc(t.goal) : ''}</small></div>`).join('')
    || '<p class="muted">Submit a number, then officer approval starts the call. The transcript will appear here.</p>';
  $('#oc-transcript').scrollTop = 1e9;
  $('#oc-state').innerHTML = `<span class="pill">${esc(c.call?.state || c.status)}</span>` +
    `<span class="pill">${esc(c.call?.mode || 'demo')}</span>` +
    (c.call?.events || []).map((e) => `<div class="rec"><b>${esc(e.state)}</b><br><small>${esc(e.note || '')}</small></div>`).join('');
  $('#oc-intel').innerHTML = intelHtml(c) +
    (c.call?.summary ? `<div class="rec"><b>Call summary</b><pre style="white-space:pre-wrap;font-size:12px">${esc(JSON.stringify(c.call.summary, null, 2))}</pre></div>` : '');
}
async function loadTelephony() {
  try { const t = await api('/api/call/status');
    $('#oc-status').textContent = 'Telephony: ' + t.mode + (t.provider ? ' · provider ' + t.provider : '');
  } catch { /* noop */ }
}
$('#oc-create').onclick = async () => {
  try {
    outboundCase = await post('/api/call', { number: $('#oc-number').value.trim(),
      context: $('#oc-context').value, personaId: $('#oc-persona').value || undefined,
      reportedScam: $('#oc-reported').checked });
    renderOutbound();
    $('#oc-status').textContent += ' — awaiting officer approval. No call has been placed yet.';
  } catch (e) { alert(e.message); }
};
$('#oc-approve').onclick = async () => {
  if (!outboundCase) return alert('Please submit a number first');
  try {
    const r = await post(`/api/call/${outboundCase.id}/approve`,
      { mode: $('#oc-mode').value, lawfulAuthorization: $('#oc-lawful').checked });
    outboundCase = r.case; renderOutbound(); speakReply(r.spokenReply);
  } catch (e) { alert(e.message); }
};
async function outboundTurn(text) {
  if (!outboundCase) return alert('Please submit a number first');
  try {
    const r = await post(`/api/call/${outboundCase.id}/turn`, { transcript: text });
    outboundCase = r.case; renderOutbound(); if (r.replied) speakReply(r.spokenReply);
  } catch (e) { alert(e.message); }
}
$('#oc-turn').onclick = () => { const t = $('#oc-text').value.trim(); $('#oc-text').value = ''; outboundTurn(t); };
$('#oc-text').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#oc-turn').click(); });
$('#oc-demo-step').onclick = async () => {
  if (!outboundCase) return alert('Please submit a number first');
  try {
    const r = await post(`/api/call/${outboundCase.id}/demo-step`);
    outboundCase = r.case; renderOutbound(); if (r.replied) speakReply(r.spokenReply);
  } catch (e) { alert(e.message); }
};
$('#oc-end').onclick = async () => {
  if (!outboundCase) return;
  try { speechSynthesis.cancel(); } catch { /* noop */ }
  outboundCase = await post(`/api/call/${outboundCase.id}/end`); renderOutbound();
};
$('#oc-report').onclick = async () => {
  if (!outboundCase) return alert('Please submit a number first');
  const r = await api(`/api/call/${outboundCase.id}/report`);
  $('#oc-intel').innerHTML = `<div class="rec"><b>Police Intelligence Report</b><pre style="white-space:pre-wrap;font-size:12px">${esc(JSON.stringify(r.policeIntelligence, null, 2))}</pre><small>SHA-256 ${esc(r.sha256)}</small></div>`;
};
loadTelephony();
