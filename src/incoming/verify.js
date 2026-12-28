'use strict';
// Netra v6.3 — verify-before-pay callback protocol.
// Research 27 Dec 2026: TN Cyber Crime Wing warned 16 Dec 2026 about AI
// voice-clone calls sounding like a son/daughter asking urgent money from an
// unknown number (advice: hang up, call back on the saved number); TN Police /
// Cyber Crime Wing warned 1 Dec 2026 about BGMI gaming-ID sale ads on
// Instagram (pay, then seller disappears); CERT-In CIAD-2026-0062 (20 Nov
// 2026) — attackers alter beneficiary/approval records so legitimate payment
// systems pay the wrong account (advice: independently verify payee changes).
// Netra only sequences the human verification. It contacts nobody, moves no
// money, and never asks for OTP/PIN/password.
const crypto = require('crypto');
const { detectTrends } = require('./trends');

const PROTOCOLS = {
  deepfake_family: {
    scenario: 'Family emergency / possible AI voice clone',
    steps: [
      'Hang up. Do not transfer on the strength of a familiar voice — voices can be cloned from short clips.',
      'Call the family member back on the number already saved in your phone, not the number that called you.',
      'Ask a question only they would know, or use a family code word agreed in advance. Secrecy pressure ("do not tell anyone") is a fraud sign.',
      'If you cannot reach them, call another family member or the hospital/police station named, on a number you find yourself.',
    ],
  },
  boss_scam_zip: {
    scenario: 'Boss / senior officer ordering an urgent transfer',
    steps: [
      'Pause the payment. Urgency plus confidentiality is the Boss-Scam signature, and the account may be hijacked.',
      'Verify out-of-band: call the boss on a known number or walk to their cabin. Do not reply only in the same chat.',
      'Check the beneficiary against previous payments. A new account needs maker-checker approval by a second person.',
      'Do not open any ZIP/attachment sent with the instruction.',
    ],
  },
  beneficiary_change: {
    scenario: 'Vendor / beneficiary bank-account change',
    steps: [
      'Hold the payment. CERT-In (CIAD-2026-0062) warns attackers rewrite who gets paid inside business tools.',
      'Verify the change by calling the vendor on the number from the original contract/invoice — never a number in the change request.',
      'Require a second approver who did not receive the request, and compare account name, IFSC and past payment history.',
      'Log who requested, who approved and when; review recent payee/approval changes before releasing funds.',
    ],
  },
  gaming_id_sale: {
    scenario: 'Gaming ID / UC / skin sale (BGMI-type)',
    steps: [
      'Do not pay in advance to an Instagram/DM seller — TN Cyber Crime Wing (1 Dec 2026): sellers vanish after payment, no ID delivered.',
      'Account trading also risks a permanent game ban; there is no safe escrow in a DM deal.',
      'If you already paid, screenshot the handle, chat and UPI reference, then call 1930 and report the handle on the platform.',
    ],
  },
  digital_arrest_senior: {
    scenario: 'Digital arrest / officer on video call demanding secrecy',
    steps: [
      'Hang up. No police, CBI, ED, customs or judge arrests anyone over a video call — Tiruchy seniors lost Rs7.6 crore to this in 2026.',
      'Tell a family member immediately. The secrecy demand and the move to Signal are the gang\u2019s control tools, not investigation procedure.',
      'Do not transfer to any "verification" or "safe custody" account. Real agencies never ask for that.',
      'Call 1930 and the local police station on a number you find yourself; preserve the caller number and any documents shown.',
    ],
  },
  merchant_collect_refund: {
    scenario: 'Refund / cashback collect request, QR or payment link',
    steps: [
      'Do not approve, scan or enter a PIN. Receiving money never requires any of these — approving a request pays the sender.',
      'NPCI stopped person-to-person collect requests on 1 Oct 2025; a "refund" request today is merchant-style fraud or a fake QR/link.',
      'Check refunds only inside the official app/order page you open yourself, never through a link or QR sent to you.',
    ],
  },
  investment_withdrawal_trap: {
    scenario: 'Investment / trading withdrawal demand',
    steps: [
      'Stop. A fee/tax demanded to release profit is part of the trap; the app balance may not exist.',
      'Verify the adviser on sebi.gov.in typed by you. SEBI does not run trading groups or guarantee returns.',
      'Screenshot the app, group, admin handle and every transfer UTR before blocking anyone.',
    ],
  },
};

// verifyBeforePay(text) -> protocols matched from trend detectors, or a
// generic pause-and-callback protocol when money pressure is present.
function verifyBeforePay(text = '') {
  const t = String(text || '');
  const keys = detectTrends(t).map((x) => x.key).filter((k) => PROTOCOLS[k]);
  const protocols = keys.map((k) => ({ key: k, ...PROTOCOLS[k] }));
  if (!protocols.length && /\b(pay|transfer|send money|upi|urgent)\b/i.test(t)) {
    protocols.push({
      key: 'generic_payment_pressure',
      scenario: 'Urgent payment request',
      steps: [
        'Pause. Urgency is the scammer\u2019s main tool; a genuine request survives a 10-minute check.',
        'Verify through a channel you already trust: saved number, official app, or branch — not links/numbers in the message.',
        'Never share OTP, PIN or password, and never approve a collect request to "receive" money.',
      ],
    });
  }
  const out = {
    title: 'Netra verify-before-pay protocol (human verification — Netra contacts nobody)',
    generatedAt: new Date().toISOString(),
    protocols,
    decision: protocols.length
      ? 'Do not pay until every step for the matched scenario is done.'
      : 'No known payment-pressure pattern matched. Still verify any new beneficiary out-of-band.',
    safety: 'Guidance only. No suspect is contacted, no money moved, no OTP/PIN requested. Officer verifies before any enforcement.',
  };
  out.sha256 = crypto.createHash('sha256')
    .update(JSON.stringify({ ...out, generatedAt: undefined })).digest('hex');
  return out;
}

module.exports = { verifyBeforePay, PROTOCOLS };
