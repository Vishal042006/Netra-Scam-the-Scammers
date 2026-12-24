'use strict';
// Netra v5 — Officer Action Pack. Turns extracted identifiers + trends +
// feed verdict into a prioritised, channel-specific next-action list so an
// officer (or judge) sees exactly what to do first, in the golden hour.
// Channels are real public routes: 1930 / cybercrime.gov.in (NCRP),
// Sanchar Saathi Chakshu (suspect number reporting), bank freeze via NCRP,
// Section 79(3)(b) intermediary notice for domains. Leads only — every
// action is officer-approved; Netra never contacts banks/suspects itself.

function officerActions(c = {}, { feedCheck = null, moneyTrailResult = null } = {}) {
  const ids = c.extracted || [];
  const by = (t) => [...new Set(ids.filter((e) => e.type === t).map((e) => e.value))];
  const upis = by('upi'), phones = by('phone'), urls = by('url'),
    wallets = by('crypto_wallet'), banks = [...by('bank_account_claim'), ...by('bank_account')];
  const risk = c.incomingRisk || {};
  const trends = risk.trends || c.script?.trends || [];
  const actions = [];
  const add = (priority, action, target, channel, why) =>
    actions.push({ priority, action, target, channel, why, officerApprovalRequired: true });

  // P1 — money can still be frozen (golden hour)
  for (const u of upis) add(1, 'Freeze / lien request', u,
    '1930 helpline + cybercrime.gov.in (NCRP) -> bank',
    'UPI destination extracted from engagement; early lien is the highest-value step');
  for (const b of banks) add(1, 'Freeze / lien request', b,
    '1930 helpline + cybercrime.gov.in (NCRP) -> bank',
    'Bank account volunteered by scammer; verify holder via bank before action');
  if (moneyTrailResult?.freezeCandidates?.some((n) => n.sightings > 1))
    add(1, 'Prioritise repeat mule hub', moneyTrailResult.freezeCandidates[0].value,
      'NCRP freeze queue (first)', 'Same payment node in multiple cases — likely mule hub, freeze first');

  // P2 — cut the infrastructure
  for (const ph of phones) add(2, 'Report suspect number', ph,
    'Sanchar Saathi — Chakshu (sancharsaathi.gov.in)',
    'Suspect number from engagement; Chakshu routes to telecom for verification/blocking');
  const feedDomains = (feedCheck?.matched || []).map((m) => m.domain);
  for (const d of [...new Set(feedDomains)]) add(2, 'Takedown (feed-listed)', d,
    'Section 79(3)(b) notice to intermediary + I4C',
    'Domain listed in live threat feed (' + (feedCheck.feed?.source || 'feed') + ') — passive match, officer verifies');
  for (const l of feedCheck?.lookalikes || []) add(2, 'Takedown (brand look-alike)', l.domain,
    'Section 79(3)(b) notice to intermediary',
    `Impersonates ${l.brand}; not the official site`);
  for (const u of urls) if (!feedDomains.some((d) => u.includes(d)))
    add(3, 'Verify link, then takedown if confirmed', u,
      'Officer verification -> 79(3)(b) notice', 'Link pushed in engagement; never visited by Netra');

  // P3 — trend-specific + evidence
  if (trends.some((t) => t.key === 'apk_malware'))
    add(2, 'Victim device triage', 'Reporter device',
      'Flight mode -> uninstall APK -> bank/UPI block -> 1930',
      'APK malware can read OTP/SMS; device must be cleaned before credentials are reset');
  if (trends.some((t) => t.key === 'mule_recruitment'))
    add(2, 'Mule-network lead', phones[0] || 'recruiter handle',
      'TN Cyber Crime Wing — account-kit / SIM supply chain',
      'Recruiter is buying mule accounts; upstream supplier is the bigger target');
  for (const w of wallets) add(3, 'Crypto exit trace', w,
    'Exchange compliance request via investigating officer',
    'USDT/crypto wallet is the layering exit; exchange KYC is the lead');
  add(3, 'Preserve evidence packet', c.id || 'case',
    'Netra Police Intelligence Report (SHA-256) + audit log',
    'Transcript, identifiers, timestamps and hash preserved for FIR / court');
  if (risk.verdict === 'danger')
    add(2, 'Public warning (same script)', risk.script?.script || 'scam script',
      'TN Police social / awareness poster from cluster',
      'Same script likely hitting others now; warning cuts fresh victims');

  actions.sort((a, b) => a.priority - b.priority);
  return { caseId: c.id || null, generatedAt: new Date().toISOString(),
    goldenHour: upis.length + banks.length > 0,
    counts: { upis: upis.length, phones: phones.length, urls: urls.length,
      wallets: wallets.length, banks: banks.length, actions: actions.length },
    actions,
    note: 'Prioritised leads for officer decision. Netra contacts nobody and moves no money; officer approves every action.' };
}

module.exports = { officerActions };
