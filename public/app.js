'use strict';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let state = null, currentCase = null;

document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => {
  document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + b.dataset.tab));
  if (b.dataset.tab === 'map') renderMap();
  if (b.dataset.tab === 'thoon') loadProfile();
});
document.querySelectorAll('[data-focus]').forEach((b) => b.onclick = () => $('#' + b.dataset.focus).focus());
document.querySelectorAll('[data-show]').forEach((b) => b.onclick = () => { $('#' + b.dataset.show).hidden = false; $('#' + b.dataset.show).scrollIntoView({ behavior: 'smooth' }); });
$('#btn-font').onclick = () => document.body.classList.toggle('bigfont');

async function api(path, opts) { const r = await fetch(path, opts); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || r.status); return d; }
const post = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });

async function loadEngine() {
  try { const e = await api('/api/engine'); $('#engine').textContent = '🧠 ' + e.mode + (e.gemini ? ' · Gemini ✓' : ' · add GEMINI_API_KEY'); }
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

// Public check + Tamil voice
function speak(text) {
  try { const u = new SpeechSynthesisUtterance(text); u.lang = 'ta-IN'; speechSynthesis.speak(u); } catch { /* unsupported */ }
}
$('#btn-check').onclick = async () => {
  const text = $('#public-text').value.trim(); if (!text) return alert('Message paste pannunga');
  const v = await post('/api/rescue', { text });
  const label = v.verdict === 'danger' ? '🔴 SAFE ILLA! Click pannaadheenga!' : v.verdict === 'suspicious' ? '🟠 Doubt iruku — careful!' : '🟢 Periya danger theriyala — still careful';
  const ids = (v.shared?.identifiers || []).map((i) => `<span class="pill">${esc(i.type)}: ${esc(i.value)}</span>`).join('');
  $('#verdict').innerHTML = `<div class="verdict ${v.verdict}"><b>${label}</b> (score ${v.score}/100)<br>${ids || ''}<br><small>Fraud-na officer Thoon honeypot anuppi gang-a pudippaanga. Panam anupina 1930 call pannunga.</small></div>`;
  speak(label);
};
$('#btn-mic').onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert('Voice input indha browser-la illa — type pannunga');
  const r = new SR(); r.lang = 'ta-IN'; r.onresult = (e) => { $('#public-text').value = e.results[0][0].transcript; }; r.start();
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
    .map((e) => { const [x1, y1] = pos.get(e.a), [x2, y2] = pos.get(e.b); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f59e0b" stroke-opacity=".35"/>`; }).join('');
  const dots = nodes.map((n) => { const [x, y] = pos.get(n.id); const col = n.sources.length > 1 ? '#fbbf24' : n.kind === 'domain' ? '#34d399' : n.kind === 'case' ? '#f87171' : '#93c5fd';
    return `<circle cx="${x}" cy="${y}" r="7" fill="${col}"><title>${esc(n.label)} (${esc(n.kind)})</title></circle><text x="${x + 9}" y="${y + 4}" fill="#e5e7eb" font-size="11">${esc(String(n.label).slice(0, 26))}</text>`; }).join('');
  $('#netmap').innerHTML = `<svg viewBox="0 0 1000 520" role="img" aria-label="Fraud network graph">${lines}${dots}</svg>
    <p class="muted">🟢 domain · 🔵 identifier · 🔴 honeypot case · 🟡 seen by patrol AND honeypot · ${p.counts.nodes} nodes / ${p.counts.edges} links</p>`;
  $('#clusters').innerHTML = (state.clusters || []).map((c) => `<div class="rec"><b>Cluster ${esc(c.id)}</b> — ${(c.domains || []).map(esc).join(', ')}</div>`).join('');
  $('#heat').innerHTML = '<div class="heat">' + (state.heat || []).map((h) => `<div><b>${esc(h.district)}</b><br>${h.domains} domains · max risk ${h.maxRisk}</div>`).join('') + '</div>';
}
loadEngine(); loadPersonas().catch(() => {});
