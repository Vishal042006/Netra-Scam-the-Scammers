'use strict';
// Netra v7.0 — Money Guard: explainable pre-payment decision engine.
// FirstCheq Money track core: most scam losses happen in the 60 seconds
// before a payment. Money Guard scores THAT moment — amount vs the user's
// own usual amount, first-time payee, pressure/secrecy language, payment
// method reversibility, official-name-on-personal-handle, collect/refund
// framing — and returns a decision (STOP / PAUSE & VERIFY / PROCEED WITH
// CHECKS) with every factor's point contribution shown. No black box:
// judges and users see exactly why. Passive: nothing is paid, no payee is
// contacted, no identifier leaves the request.
const { parseUpi } = require('./daily');
const { detectTrends } = require('./trends');

const PRESSURE = /\b(urgent|immediately|right now|within \d+ (min|hour)|last chance|account (will be )?(blocked|suspended|frozen)|arrest|legal action|don'?t tell|keep (it )?secret|do not (call|inform)|hurry|expires? (today|in))\b/i;
const RECEIVE_TRAP = /\b(refund|cashback|prize|lottery|reward|claim|receive|credited|release (your )?(money|funds|profit)|withdrawal fee|processing fee|verification fee|pay .* to (receive|get|unlock))\b/i;
const SECRET_ASK = /\b(otp|pin|cvv|password|screen ?shar|anydesk|teamviewer|remote access|install (this|the) app|\.apk)\b/i;
const OFFICIAL_CLAIM = /\b(police|court|cbi|income tax|gst|customs|trai|rbi|sebi|government|govt|ministry|electricity|tangedco|bank)\b/i;
// Reversibility by rail: how hard it is to get money back once sent.
const RAILS = {
  upi: { label: 'UPI', reversibility: 'very low — settles in seconds, reversal needs payee-bank cooperation', points: 10 },
  imps: { label: 'IMPS', reversibility: 'very low — instant settlement', points: 10 },
  neft: { label: 'NEFT', reversibility: 'low — batch settlement, recall window is short', points: 6 },
  rtgs: { label: 'RTGS', reversibility: 'very low — real-time, final', points: 10 },
  card: { label: 'Card', reversibility: 'medium — chargeback exists but takes weeks', points: 4 },
  wallet: { label: 'Wallet', reversibility: 'low — depends on provider freeze speed', points: 7 },
  cash: { label: 'Cash / in person', reversibility: 'none once handed over', points: 8 },
  crypto: { label: 'Crypto / USDT', reversibility: 'none — irreversible by design', points: 15 },
};

function num(v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; }

function moneyGuard(input = {}) {
  const text = String(input.text || '');
  const amount = num(input.amountInr) ?? (parseUpi(text)?.amount || null);
  const usual = num(input.usualAmountInr);
  const method = String(input.method || 'upi').toLowerCase();
  const rail = RAILS[method] || RAILS.upi;
  const factors = [];
  const add = (key, label, points, detail) => factors.push({ key, label, points, detail });

  // Amount anomaly vs the user's own baseline (their number, not invented).
  if (amount && usual) {
    const ratio = amount / usual;
    if (ratio >= 10) add('amount_anomaly', 'Amount is far above your usual payment', 25,
      `Rs ${amount.toLocaleString('en-IN')} is ${ratio.toFixed(1)}x your usual Rs ${usual.toLocaleString('en-IN')}. Scammers escalate amounts; your own baseline is the best alarm.`);
    else if (ratio >= 3) add('amount_anomaly', 'Amount is well above your usual payment', 15,
      `Rs ${amount.toLocaleString('en-IN')} is ${ratio.toFixed(1)}x your usual Rs ${usual.toLocaleString('en-IN')}.`);
    else if (ratio >= 1.5) add('amount_anomaly', 'Amount is above your usual payment', 7,
      `Rs ${amount.toLocaleString('en-IN')} vs your usual Rs ${usual.toLocaleString('en-IN')}.`);
  } else if (amount && amount >= 50000) {
    add('large_amount', 'Large amount', 12, `Rs ${amount.toLocaleString('en-IN')} in one payment. Split or verify in person first.`);
  }
  if (input.firstTimePayee) add('first_time_payee', 'First-time payee', 15,
    'You have never paid this person/account before. Most scam losses go to first-time payees — verify on a number you already trust, not one in the message.');
  if (PRESSURE.test(text)) add('pressure', 'Urgency / secrecy pressure', 20,
    'The message pushes you to act now or keep it secret. Real banks, courts and family can wait 10 minutes; scammers cannot.');
  if (RECEIVE_TRAP.test(text)) add('receive_trap', 'Pay-to-receive framing', 22,
    'Refund/prize/release language: receiving money never needs a payment, a QR scan, a PIN or an approval. Paying to receive is the trap itself.');
  if (SECRET_ASK.test(text)) add('secret_ask', 'Asks for OTP/PIN/remote access', 30,
    'OTP, PIN, CVV, screen-sharing or an APK install is never part of a genuine payment. Stop here.');
  const upi = parseUpi(text);
  if (upi && upi.risk === 'high') add('upi_trap', 'UPI/QR trap markers', 20, upi.warnings.filter((w) => w.level === 'high').map((w) => w.text).join(' '));
  else if (upi && upi.risk === 'medium') add('upi_trap', 'UPI payee mismatch', 10, upi.warnings.map((w) => w.text).join(' '));
  if (OFFICIAL_CLAIM.test(text) && upi && !/gov|nic|bank/.test(upi.handle || '')) add('official_personal', 'Official claim, personal payee', 18,
    'The message claims an official body but the money goes to a personal-style UPI ID. Government and banks do not collect to personal IDs.');
  const trends = detectTrends(text);
  if (trends.length) add('known_pattern', `Matches known scam pattern: ${trends[0].label}`, 18, trends[0].advice);
  add('rail', `${rail.label} reversibility`, rail.points, `If this is wrong, getting it back is ${rail.reversibility}.`);

  const raw = factors.reduce((s, f) => s + f.points, 0);
  const score = Math.min(100, raw);
  const decision = score >= 55 ? 'STOP — do not pay'
    : score >= 30 ? 'PAUSE — verify before paying'
    : 'PROCEED WITH CHECKS';
  const checks = [
    'Call the person/office on a number you already have saved — never the number in the message.',
    'Read the payee name your app shows and match it to who you mean to pay, letter by letter.',
    ...(amount ? [`Say the amount out loud before the PIN: "I am sending Rs ${amount.toLocaleString('en-IN')}." If it sounds wrong, stop.`] : []),
    ...(input.firstTimePayee && amount && amount > 1000 ? ['For a first-time payee, send Rs 1 first and confirm receipt on a known channel before the full amount.'] : []),
    'A 10-minute pause defeats most pressure scripts. Genuine payments survive the pause.',
  ];
  return {
    score, decision, amountInr: amount, usualAmountInr: usual,
    amountRatio: amount && usual ? Math.round((amount / usual) * 10) / 10 : null,
    method: rail.label, reversibility: rail.reversibility,
    factors: factors.sort((a, b) => b.points - a.points),
    checks,
    safeAlternative: score >= 55
      ? 'Do not pay. Forward the message to Netra Check, call 1930 if money already went, and warn family with the family-warning generator.'
      : score >= 30
        ? 'Verify on a trusted channel first. If you must pay today, use the Rs 1 test and a lower amount.'
        : 'No strong trap markers. Still do the checks — they take 30 seconds.',
    note: 'Explainable rule engine: every point above is shown. Amounts are citizen-stated; Netra never initiates or blocks a real payment.',
  };
}

module.exports = { moneyGuard, RAILS };
