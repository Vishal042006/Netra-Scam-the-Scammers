'use strict';
// Section 79(3)(b) IT Act notice draft + evidence packet + awareness poster.
// Drafts only — an authorised officer must verify and sign before issue.
function noticeText(rec, cluster) {
  const e = rec.enrichment || {};
  return `GOVERNMENT OF TAMIL NADU — POLICE DEPARTMENT
Cyber Crime Wing, Tamil Nadu Police
DRAFT — FOR OFFICER VERIFICATION AND SIGNATURE ONLY

NOTICE UNDER SECTION 79(3)(b) OF THE INFORMATION TECHNOLOGY ACT, 2000
read with Rule 3(1)(d) of the Information Technology (Intermediary Guidelines
and Digital Media Ethics Code) Rules, 2021

Date: ${new Date().toISOString().slice(0, 10)}
Ref: VALAI/${rec.domain}/${Date.now().toString(36).toUpperCase()}

To,
The Grievance Officer / Nodal Officer,
${e.hosting || 'Hosting provider / Registrar (as per WHOIS)'}${e.registrar ? ' — Registrar: ' + e.registrar : ''}

Subject: Takedown / blocking of fraudulent website ${rec.domain}

Sir/Madam,

1. It has come to the notice of this office, through complaints received on
   the National Cyber Crime Reporting Portal (NCRP) and cyber-patrolling
   intelligence, that the website/URL below is being used to defraud members
   of the public:
     Domain : ${rec.domain}
     URL(s) : ${(rec.urls || []).join('\n              ') || 'https://' + rec.domain}
     Fraud type (officer-verified): ${rec.fraudType}
     Risk score: ${rec.risk.score}/100 (${rec.risk.level})
     Complaints referencing it: ${rec.complaintCount}
     Intelligence source: ${rec.source || 'NCRP complaint'}${rec.fetchedAt ? ' (fetched ' + String(rec.fetchedAt).slice(0, 10) + ')' : ''}

2. Indicators associated: UPI ${(rec.upis || []).join(', ') || '—'}; Phone ${(rec.phones || []).join(', ') || '—'};
   Telegram ${(rec.telegram || []).join(', ') || '—'}.
${cluster ? `3. This domain is part of infrastructure cluster ${cluster.id} (${cluster.size} linked domains: ${cluster.domains.join(', ')}). Action is requested on all listed domains.\n` : ''}
4. Evidence preserved: indicator record SHA-256 ${e.evidenceHash || '—'};
   DNS status ${e.dnsStatus || '—'}; IPs ${(e.ips || []).join(', ') || '—'};
   nameservers ${(e.nameservers || []).join(', ') || '—'}; captured ${e.capturedAt || '—'}.
   Payment red flags: ${(rec.risk.paymentFlags || []).map((f) => f.label).join('; ') || '—'}.

5. You are therefore called upon to expeditiously remove / disable access to
   the above unlawful content and preserve all associated logs and subscriber
   details for investigation, and confirm compliance to this office.

   This is a system-generated DRAFT prepared by Valai (decision-support).
   It takes effect only after verification and signature by the authorised
   officer. AI output is a recommendation, not a determination of guilt.

Authorised Officer: ____________________   Rank/PS: ____________________
Signature & Seal: ____________________
`;
}
function evidencePacketHtml(rec, cluster, audit) {
  const e = rec.enrichment || {};
  const esc = (s) => String(s ?? '—').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<!doctype html><html><head><meta charset="utf-8"><title>Evidence Packet — ${esc(rec.domain)}</title>
<style>body{font-family:Georgia,serif;max-width:800px;margin:40px auto;color:#111;line-height:1.55;padding:0 20px}
h1{font-size:22px;border-bottom:3px double #111;padding-bottom:8px}table{width:100%;border-collapse:collapse;margin:14px 0}
td,th{border:1px solid #999;padding:7px 10px;text-align:left;font-size:14px}th{background:#eee;width:34%}
.stamp{border:2px solid #b00;color:#b00;padding:6px 12px;display:inline-block;transform:rotate(-3deg);font-weight:bold}
@media print{button{display:none}}</style></head><body>
<button onclick="print()">🖨 Print / Save as PDF</button>
<h1>VALAI Evidence Packet — Cyber Crime Wing, TN Police</h1>
<p><span class="stamp">OFFICER VERIFICATION REQUIRED</span></p>
<table>
<tr><th>Domain</th><td>${esc(rec.domain)}</td></tr>
<tr><th>URL(s)</th><td>${esc((rec.urls || []).join(' · '))}</td></tr>
<tr><th>Fraud type</th><td>${esc(rec.fraudType)}</td></tr>
<tr><th>Risk score</th><td>${rec.risk.score}/100 (${esc(rec.risk.level)}) — payment risk ${rec.risk.paymentRiskPct}%</td></tr>
<tr><th>Score reasons</th><td>${esc(rec.risk.reasons.map((r) => `+${r.points} ${r.why}`).join(' | '))}</td></tr>
<tr><th>Intelligence source</th><td>${esc(rec.source)}${rec.fetchedAt ? ' · fetched ' + esc(String(rec.fetchedAt).slice(0, 10)) : ''}${rec.cached ? ' · cached snapshot' : ''}</td></tr>
<tr><th>Complaints</th><td>${rec.complaintCount} (${esc((rec.complaintIds || []).join(', '))})</td></tr>
<tr><th>UPI / Phone / Telegram</th><td>${esc((rec.upis || []).join(', '))} / ${esc((rec.phones || []).join(', '))} / ${esc((rec.telegram || []).join(', '))}</td></tr>
<tr><th>DNS / IPs / NS</th><td>${esc(e.dnsStatus)} / ${esc((e.ips || []).join(', '))} / ${esc((e.nameservers || []).join(', '))}</td></tr>
<tr><th>Evidence SHA-256</th><td style="word-break:break-all">${esc(e.evidenceHash)}</td></tr>
<tr><th>Captured at</th><td>${esc(e.capturedAt)}</td></tr>
<tr><th>Cluster</th><td>${cluster ? esc(cluster.id + ' — ' + cluster.domains.join(', ')) : 'None'}</td></tr>
<tr><th>Officer decision</th><td>${esc(rec.decision || 'Pending triage')}${rec.remarks ? ' — ' + esc(rec.remarks) : ''}</td></tr>
</table>
<h2>Complaint text (source)</h2><p>${esc(rec.text)}</p>
<h2>Audit trail (this domain)</h2><p>${esc((audit || []).filter((a) => a.detail && a.detail.includes(rec.domain)).map((a) => `${a.at} ${a.action} ${a.detail}`).join(' | ') || '—')}</p>
<p><small>Generated by Valai decision-support. Passive intelligence only: feed-listed URLs were not visited; DNS/metadata only. Verify before enforcement.</small></p>
</body></html>`;
}
function awarenessPoster(cluster, recordsByDomain) {
  const recs = cluster.domains.map((d) => recordsByDomain[d]).filter(Boolean);
  const type = cluster.fraudTypes[0] || 'Online fraud';
  const upi = cluster.sharedUpi[0] || '';
  return {
    titleTa: '⚠️ எச்சரிக்கை! மோசடி இணையதளங்கள்',
    titleEn: '⚠️ WARNING! Fraud websites detected',
    bodyTa: `தமிழ்நாடு சைபர் கிரைம் பிரிவு எச்சரிக்கை: "${type}" மோசடியில் ${cluster.size} போலி இணையதளங்கள் கண்டறியப்பட்டுள்ளன: ${cluster.domains.slice(0, 5).join(', ')}${cluster.size > 5 ? ' மற்றும் பல' : ''}.${upi ? ` இந்த UPI-க்கு பணம் அனுப்பாதீர்கள்: ${upi}.` : ''} உத்தரவாத லாபம், OTP கேட்பது, அவசர அழுத்தம் — இவை மோசடி அறிகுறிகள். பணம் அனுப்பிவிட்டால் உடனே 1930 என்ற எண்ணில் அழைக்கவும் அல்லது cybercrime.gov.in-இல் புகார் செய்யவும். முதல் ஒரு மணி நேரம் மிக முக்கியம்!`,
    bodyEn: `TN Cyber Crime Wing alert: ${cluster.size} fake websites linked to "${type}" fraud: ${cluster.domains.slice(0, 5).join(', ')}${cluster.size > 5 ? ' and more' : ''}.${upi ? ` Do NOT send money to UPI: ${upi}.` : ''} Guaranteed profit, OTP requests and urgency pressure are fraud signs. If you already sent money, call 1930 immediately or report at cybercrime.gov.in — the first hour matters most!`,
    whatsapp: `🚨 *மோசடி எச்சரிக்கை / FRAUD ALERT* 🚨\n${cluster.size} போலி sites: ${cluster.domains.slice(0, 4).join(', ')}\n${upi ? `❌ UPI: ${upi} — பணம் அனுப்பாதீங்க!\n` : ''}பணம் போச்சா? உடனே 📞 *1930* / cybercrime.gov.in\n— TN Cyber Crime Wing (Valai)`,
    domains: cluster.domains, fraudType: type, complaints: recs.reduce((a, r) => a + r.complaintCount, 0),
  };
}
module.exports = { noticeText, evidencePacketHtml, awarenessPoster };
