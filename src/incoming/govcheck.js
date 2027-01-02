'use strict';
// Netra v6.8 — official-channel verifier (1-Jan-2027: recovery-agent, RBI compensation, SIM-binding claims; 31-Dec: fake PM payout + bank-incident).
// Dec-2026 research: fake e-challan/RTO APK + look-alike Parivahan sites
// (CERT-In Mar-2026 alert; ~Rs133cr APK-lure losses in 2026, MHA via PIB),
// TRAI/courier digital-arrest hooks, PM-Kisan/KYC lures. Rule that citizens
// can actually use: a government claim is only credible on an official
// channel. Netra checks the claim against the domains in the message —
// passive string matching only, links are never opened, no APK is run.
const { extractIndicators } = require('../valai/extract');

// Real official channels citizens should type themselves (never from a link
// in a message). Kept short and verifiable; *.gov.in / *.nic.in also count
// as official government space.
const OFFICIAL = [
  { domain: 'echallan.parivahan.gov.in', service: 'e-Challan (MoRTH)' },
  { domain: 'parivahan.gov.in', service: 'Parivahan (MoRTH)' },
  { domain: 'cybercrime.gov.in', service: 'National Cyber Crime Reporting Portal' },
  { domain: 'tnpolice.gov.in', service: 'Tamil Nadu Police' },
  { domain: 'tn.gov.in', service: 'Government of Tamil Nadu' },
  { domain: 'pmkisan.gov.in', service: 'PM-KISAN' },
  { domain: 'uidai.gov.in', service: 'UIDAI (Aadhaar)' },
  { domain: 'incometax.gov.in', service: 'Income Tax Department' },
  { domain: 'epfindia.gov.in', service: 'EPFO' },
  { domain: 'rbi.org.in', service: 'Reserve Bank of India' },
  { domain: 'cms.rbi.org.in', service: 'RBI Integrated Ombudsman (free complaint route)' },
  { domain: 'cert-in.org.in', service: 'CERT-In' },
  { domain: 'sebi.gov.in', service: 'SEBI' },
  { domain: 'mca.gov.in', service: 'Ministry of Corporate Affairs' },
  { domain: 'jeevanpramaan.gov.in', service: 'Jeevan Pramaan (Digital Life Certificate)' },
  { domain: 'pib.gov.in', service: 'Press Information Bureau / PIB Fact Check' },
  { domain: 'sbi.co.in', service: 'State Bank of India' },
  { domain: 'onlinesbi.sbi', service: 'SBI online banking' },
];

const CLAIMS = [
  { key: 'echallan', label: 'e-Challan / RTO traffic fine',
    re: /e-?challan|rto\b|traffic (fine|challan)|vehicle.*(fine|challan|penalty)|licen[cs]e.*(suspend|block)/i,
    official: 'echallan.parivahan.gov.in',
    advice: 'Real challans are checked only on echallan.parivahan.gov.in (type it yourself) or the official mParivahan app. Traffic police do not send payment links or APK files on WhatsApp/SMS.' },
  { key: 'pmkisan', label: 'PM-KISAN / government scheme benefit',
    re: /pm[ -]?kisan|pm[ -]?awas|government (scheme|benefit|subsidy)|sarkari yojana|free (laptop|ration|money).*(government|scheme)/i,
    official: 'pmkisan.gov.in',
    advice: 'Scheme benefits are never released through a WhatsApp link or app file. Check pmkisan.gov.in yourself; no fee or OTP is needed.' },
  { key: 'kyc_bank', label: 'Bank KYC / account-block threat',
    re: /kyc.*(pending|expire|update|block)|account.*(blocked|freeze|suspend).*(kyc|verify)|bank.*kyc.*(link|app|immediately)/i,
    official: 'your bank branch / official bank app',
    advice: 'Banks never ask for KYC through a message link or APK. Open your official bank app or visit the branch; never share OTP/PIN.' },
  { key: 'bank_service', label: 'Bank service / reward-points / app claim',
    re: /bank.{0,40}(reward points|points expire|app update|verify account|net ?banking.*(link|login))|reward points.{0,40}(expire|redeem|bank)/i,
    official: 'your bank app / *.bank.in site typed by you (service calls come from 1600-series numbers)',
    advice: 'Real bank sites end in .bank.in and bank service/transactional calls come from the 1600 number series. A reward-points or app-update message linking elsewhere, or sending an APK, is phishing — open the official bank app yourself.' },
  { key: 'digital_arrest', label: 'Police / CBI / customs digital-arrest claim',
    re: /digital arrest|cbi\b|narcotics|customs.*(parcel|seized)|police.*(video call|arrest warrant)|money laundering.*(account|aadhaar)/i,
    official: '1930 / cybercrime.gov.in',
    advice: 'No police or agency arrests anyone over a video call. Hang up and call 1930. Real officers never ask you to transfer money to a "safe account".' },
  { key: 'trai', label: 'TRAI / SIM-disconnect threat',
    re: /trai\b|sim.*(disconnect|block|deactivate)/i,
    official: 'your telecom operator store / 1930',
    advice: 'TRAI does not call citizens to disconnect SIMs. Do not press 9 or join a video call; report on 1930.' },
  { key: 'income_tax_epf', label: 'Income-tax refund / EPF claim',
    re: /income tax.*refund|tax refund.*(claim|link)|epf.*(withdraw|update|kyc)|pf.*(claim|refund).*link/i,
    official: 'incometax.gov.in / epfindia.gov.in',
    advice: 'Refunds and PF claims happen only on incometax.gov.in / epfindia.gov.in typed by you — never through a message link asking for card details.' },
  { key: 'sebi_investment', label: 'SEBI / guaranteed-return investment claim',
    re: /sebi\b|guaranteed (profit|return)|stock tips?.*(guaranteed|profit)|trading app.*(profit|withdraw)/i,
    official: 'sebi.gov.in (verify registered intermediary yourself)',
    advice: 'SEBI does not run trading groups or guarantee profits. Verify any adviser/app on sebi.gov.in yourself; a withdrawal fee/tax demand is a fraud sign — stop paying and call 1930.' },
  { key: 'pension_life_certificate', label: 'Pension / Jeevan Pramaan life-certificate claim',
    re: /jeevan pramaan|life certificate|pension.{0,40}(will stop|stop|update|otp|fee)/i,
    official: 'jeevanpramaan.gov.in / pension-paying bank or post office',
    advice: 'Life certificate is given at the paying bank/post office or via jeevanpramaan.gov.in typed by you. No caller needs OTP, Aadhaar details or a fee to keep pension running, and no stranger should record your face/voice.' },
  { key: 'fake_government_payout', label: 'PM / government cash-payout claim',
    re: /(prime minister|pm modi|pm narendra|government).{0,80}(rs\.? ?2,?500|2500|free money|new year (gift|payout|bonus)|giving).{0,60}(claim|link|register|citizen)?/i,
    official: 'pib.gov.in (PIB Fact Check) / *.gov.in typed by you',
    advice: 'PIB Fact Check: no PM Rs2,500 New Year payout exists. Government benefits are never claimed through forwarded links asking bank details, OTP or a fee.' },
  { key: 'bank_incident', label: 'Bank cyber-incident / hacked-account claim',
    re: /(bank|axis|saraswat).{0,60}(hacked|cyber (attack|incident)|data breach)|bank security team.{0,60}(otp|safe account|affected)/i,
    official: 'official bank app / *.bank.in site typed by you / number on your card',
    advice: 'Banks reporting cyber incidents in Dec 2026 did not ask customers to move money or share OTP. Verify inside the official app yourself; unknown debit = card number + 1930.' },
  { key: 'fake_recovery_agent', label: 'Recovery-agent / frozen-money release claim',
    re: /recover(y|ed)? (agent|department|team)|fund recovery|money recovery|release (your )?(frozen )?(money|funds).{0,60}(fee|charge|tax)|cyber (cell|crime) officer.{0,80}(recovered|frozen|release)/i,
    official: '1930 / cybercrime.gov.in / your bank / cms.rbi.org.in (all free)',
    advice: 'No police, court, bank or RBI officer charges a fee to release recovered money, and RBI holds no individual accounts. A recovery fee demand is a second scam \u2014 report it on 1930/Chakshu.' },
  { key: 'fake_rbi_compensation', label: 'RBI fraud-compensation claim',
    re: /(rbi|reserve bank).{0,80}(compensation|rs\.? ?25,?000|25000|85%)|claim your (rbi )?(fraud )?compensation/i,
    official: 'your own bank (written dispute) + 1930/cybercrime.gov.in within 5 days; cms.rbi.org.in to escalate',
    advice: 'Reported RBI compensation from 1 Jan 2027 is decided by your own bank after timely reporting \u2014 there is no RBI claim link, agent or processing fee.' },
  { key: 'sim_binding', label: 'SIM-binding / messaging-app re-verification claim',
    re: /sim binding|sim check|re-?verify (your )?sim|sim verification|verify your sim/i,
    official: 'inside the official WhatsApp/Telegram app only (Settings > Account)',
    advice: 'SIM binding from 1 Jan 2027 uses a graded in-app transition for existing accounts. Verification links/codes sent by SMS or forward are fraud \u2014 never share the registration code.' },
  { key: 'housing_allotment', label: 'Government housing allotment claim',
    re: /(slum clearance|housing board|tnhb|tnuhdb|urban habitat|government (house|flat|housing)).{0,80}(allotment|allotted|quota|advance|agent)/i,
    official: 'Tamil Nadu Housing Board / Urban Habitat Development Board office or *.gov.in typed by you',
    advice: 'Government housing is allotted through the board\u2019s own application/waitlist process. No agent can confirm an allotment for cash/UPI to a personal account — Chennai CCB arrested an alleged allotment fraudster on 30 Dec 2026 (about 100 victims, over Rs3.21 crore). Verify at the board office; pay only against an official challan in the board\u2019s name.' },
  { key: 'rbi_mca_statement', label: 'RBI / MCA statement-or-notice attachment claim',
    re: /(rbi|reserve bank|mca|ministry of corporate affairs).{0,60}(statement|notice|zip|attachment|update)|(bank statement).{0,40}(zip|attachment|download)/i,
    official: 'rbi.org.in / mca.gov.in (typed by you)',
    advice: 'RBI and MCA never send bank statements or software as WhatsApp ZIP attachments (I4C Boss Scam). Do not open or extract it; verify on the official site typed by you.' },
];

function isOfficialDomain(domain) {
  const d = String(domain || '').toLowerCase().replace(/^www\./, '');
  if (/(^|\.)gov\.in$|(^|\.)nic\.in$/.test(d)) return { official: true, service: 'Government of India domain space (*.gov.in / *.nic.in)' };
  if (/(^|\.)bank\.in$/.test(d)) return { official: true, service: 'Indian bank domain space (*.bank.in, RBI-mandated)' };
  const hit = OFFICIAL.find((o) => d === o.domain || d.endsWith('.' + o.domain));
  return hit ? { official: true, service: hit.service } : { official: false, service: null };
}

function dangerousAttachments(text) {
  return [...String(text || '').matchAll(/[\w-]+\.(?:zip|rar|7z|exe|scr|msi|bat|iso)\b/gi)]
    .map((m) => m[0]).filter((v, i, a) => a.indexOf(v) === i).slice(0, 5);
}

function apkFiles(text) {
  return [...String(text || '').matchAll(/(?:[\w-]+\s+){0,2}[\w-]+\.apk\b/gi)]
    .map((m) => m[0].trim().replace(/^(?:install|download|open|the|this)\s+/i, ''))
    .filter((v, i, a) => a.indexOf(v) === i).slice(0, 5);
}

// Verify a message: government/bank claim + channel it arrived on.
function verifyOfficialChannel(text) {
  const t = String(text || '');
  const ind = extractIndicators(t);
  const claims = CLAIMS.filter((c) => c.re.test(t))
    .map(({ key, label, official, advice }) => ({ key, label, official, advice }));
  const domains = ind.domains.map((d) => ({ domain: d, ...isOfficialDomain(d) }));
  const apks = apkFiles(t);
  const attachments = dangerousAttachments(t);
  const unofficial = domains.filter((d) => !d.official);
  const findings = [];
  let impersonationRisk = 0;
  if (claims.length && apks.length) {
    impersonationRisk = Math.max(impersonationRisk, 90);
    findings.push(`Government/bank claim (${claims.map((c) => c.label).join(', ')}) arrived with an APK file (${apks.join(', ')}) — official services never send app files in messages. This is the OTP-stealing malware pattern.`);
  }
  if (claims.length && attachments.length) {
    impersonationRisk = Math.max(impersonationRisk, 90);
    findings.push(`Government/bank claim (${claims.map((c) => c.label).join(', ')}) arrived with a dangerous attachment (${attachments.join(', ')}) — regulators never send ZIP/executable statements in messages. Do not open or extract it.`);
  }
  if (claims.length && unofficial.length) {
    impersonationRisk = Math.max(impersonationRisk, 80);
    findings.push(`Claim mentions ${claims.map((c) => c.label).join(', ')} but links to ${unofficial.map((d) => d.domain).join(', ')}, which is not an official government/bank domain.`);
  }
  if (claims.length && domains.length && !unofficial.length) {
    findings.push('Links in this message point to official government/bank domains. Still type the address yourself instead of tapping the link, and never enter OTP/PIN from a message.');
  }
  if (claims.length && !domains.length && !apks.length && !attachments.length) {
    impersonationRisk = Math.max(impersonationRisk, 35);
    findings.push(`Message makes a ${claims.map((c) => c.label).join(', ')} claim with no official link to verify. Verify only through the official channel named below — do not act on the message itself.`);
  }
  return {
    claims, domains, apkFiles: apks, dangerousAttachments: attachments, impersonationRisk,
    verdict: impersonationRisk >= 70 ? 'impersonation-likely'
      : impersonationRisk >= 30 ? 'unverified-claim' : 'no-gov-claim',
    findings,
    officialChannels: claims.map((c) => ({ claim: c.label, useInstead: c.official, advice: c.advice })),
    note: 'Passive domain/claim matching only — links never opened, APK never run. Officer/citizen verifies on the official channel.',
  };
}

module.exports = { verifyOfficialChannel, isOfficialDomain, apkFiles, dangerousAttachments, OFFICIAL, CLAIMS };
