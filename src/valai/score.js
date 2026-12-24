'use strict';
// Scoring Agent: payment red flags + weighted, explainable risk score.
// Deterministic rules only — every point has a stated reason (no black box).
const PAYMENT_FLAGS = [
  [/guaranteed (returns?|profit)|100% (profit|return)|double your money|2x in/i, 'Guaranteed / unrealistic returns promised', 14],
  [/upi|gpay|google pay|phonepe|paytm/i, 'UPI payment solicited', 8],
  [/personal (account|upi)|transfer to (my|this) account/i, 'Payment to personal account', 12],
  [/crypto|usdt|bitcoin|wallet address/i, 'Crypto payment solicited', 10],
  [/gift card/i, 'Gift-card payment solicited', 12],
  [/advance (fee|payment)|processing fee|withdrawal fee|tax.*before withdrawal/i, 'Advance / withdrawal fee demanded', 14],
  [/bank transfer|neft|imps|rtgs/i, 'Direct bank transfer solicited', 6],
  [/qr code.*(pay|scan)|scan.*pay/i, 'QR-code payment push', 8],
  [/limited (time|seats)|offer ends|hurry|only today/i, 'Urgency pressure', 7],
  [/sebi|irdai|rbi[- ]?(approved|registered|certified)/i, 'Fake regulator-approval claim (verify)', 10],
  [/download (the )?app|apk|install.*app/i, 'Side-loaded app / APK push', 10],
  [/otp|pin|cvv|password.*(share|tell|enter)/i, 'Credential / OTP solicitation', 16],
  [/kyc.*(update|expire|verify).*link|account.*(blocked|suspended).*link/i, 'KYC / account-block phishing lure', 14],
  [/digital arrest|cbi|enforcement directorate|customs.*parcel|money laundering.*your account/i, 'Digital-arrest / authority impersonation', 16],
  [/telegram|whatsapp group.*(tips|trading|investment)/i, 'Off-platform group funnel (Telegram/WhatsApp)', 7],
  [/minimum (deposit|investment)|deposit.*to (start|activate|withdraw)/i, 'Deposit-to-activate / withdraw pattern', 10],
];
function paymentFlags(text) {
  const flags = [];
  for (const [re, label, pts] of PAYMENT_FLAGS) if (re.test(text || '')) flags.push({ label, points: pts });
  return flags;
}
function classify(text, domain) {
  const t = (text || '') + ' ' + (domain || '');
  if (/digital arrest|cbi|customs|parcel|money laundering/i.test(t)) return 'Digital arrest / authority impersonation';
  if (/invest|trading|stock|profit|returns|ipo|mutual/i.test(t)) return 'Fake investment / trading';
  if (/kyc|bank|account.*block|sbi|hdfc|icici/i.test(t)) return 'Banking / KYC phishing';
  if (/job|work from home|earn.*per day|task.*earn/i.test(t)) return 'Fake job / task scam';
  if (/loan|credit card/i.test(t)) return 'Fake loan / card';
  if (/lottery|prize|winner|kbc/i.test(t)) return 'Lottery / prize scam';
  if (/roblox|game|free.*(robux|diamond|uc)/i.test(t)) return 'Gaming lure phishing';
  return 'Phishing / fraud (unclassified)';
}
const SUSPICIOUS_TLD = /\.(xyz|top|click|online|site|live|pw|tk|ml|ga|cf|gq|club|shop|store|digital|finance|money|trade|invest)$/i;
const BRANDS = ['sbi', 'hdfc', 'icici', 'paytm', 'phonepe', 'gpay', 'amazon', 'flipkart', 'irctc', 'uidai', 'aadhaar', 'sebi', 'rbi', 'tnpolice', 'roblox', 'microsoft', 'google', 'apple', 'netflix', 'whatsapp', 'telegram', 'instagram', 'facebook'];
function lookalike(domain) {
  const d = domain.toLowerCase();
  for (const b of BRANDS) {
    if (d.includes(b) && !new RegExp(`(^|\\.)${b}\\.(com|in|co\\.in|gov\\.in|org|net)$`).test(d) && !d.endsWith(b + '.com') && !d.endsWith(b + '.in'))
      return b;
  }
  return null;
}
// rec: {domain, text, feedListed, blacklisted, whitelisted, complaintCount, enrichment}
function riskScore(rec) {
  if (rec.whitelisted) return { score: 0, level: 'Benign (whitelisted)', reasons: ['Domain on whitelist — no action'] };
  let score = 0; const reasons = [];
  const add = (pts, why) => { score += pts; reasons.push({ points: pts, why }); };
  if (rec.feedListed) add(55, `Listed in live threat feed (${rec.feedListed})`);
  if (rec.blacklisted) add(30, 'Matches local blacklist / previously actioned');
  const flags = paymentFlags(rec.text);
  const flagPts = Math.min(35, flags.reduce((a, f) => a + f.points, 0));
  if (flagPts) add(flagPts, `Payment red flags: ${flags.map((f) => f.label).join('; ')}`);
  if (SUSPICIOUS_TLD.test(rec.domain)) add(8, 'High-abuse TLD');
  const brand = lookalike(rec.domain);
  if (brand) add(12, `Brand look-alike in domain (${brand})`);
  if (/\d{4,}/.test(rec.domain)) add(5, 'Long numeric string in domain (auto-generated pattern)');
  if ((rec.domain.match(/-/g) || []).length >= 2) add(4, 'Multiple hyphens in domain');
  if (rec.complaintCount > 1) add(Math.min(12, (rec.complaintCount - 1) * 4), `${rec.complaintCount} complaints reference it`);
  const e = rec.enrichment || {};
  if (e.domainAgeDays != null && e.domainAgeDays < 30) add(10, `Very new domain (${e.domainAgeDays} days)`);
  if (e.dnsStatus === 'nxdomain') add(3, 'Domain no longer resolves (possible takedown / rotation)');
  score = Math.min(100, score);
  const level = score >= 70 ? 'Critical' : score >= 45 ? 'High' : score >= 25 ? 'Medium' : 'Low';
  return { score, level, reasons, paymentFlags: flags, paymentRiskPct: Math.min(100, Math.round(flagPts / 35 * 100)) };
}
module.exports = { paymentFlags, classify, lookalike, riskScore, PAYMENT_FLAGS };
