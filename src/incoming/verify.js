'use strict';
// Netra v6.8 — verify-before-pay callback protocol.
// 1-Jan-2027 add: fake recovery agent, fake RBI compensation claim,
// fake SIM-binding verification (in-app only, graded transition).
// Research 31 Dec 2026: New Year greeting APK police warnings (30-31 Dec);
// PIB Fact Check fake PM Rs2,500 payout; bank cyber-incident scare calls.
// Research 30 Dec 2026: CERT-In AI-phishing advisory 28 Dec 2026 (verify via
// separate channel); I4C deepfake free-money ads 27 Dec 2026; fake New Year
// passes (Telangana/Karnataka police, Dec 2026); pension-helper face/voice
// recording for AI impersonation (Telangana, 22-23 Dec 2026).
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
  sebi_institutional_impersonation: {
    scenario: 'Closed stock-tips group / institutional trading account',
    steps: [
      'Do not transfer to any third-party/personal account for trading. SEBI (PR 76/2026, 23 Nov 2026): impersonator groups push victims to unauthorised platforms and third-party bank accounts.',
      'Verify the intermediary registration on sebi.gov.in typed by you, and trade only through your own demat/broker account in your name.',
      'Free tips plus a special app or IPO quota guarantee is the lure — screenshot the group/admin before leaving.',
    ],
  },
  fake_temple_booking: {
    scenario: 'Temple room / darshan booking or refund link',
    steps: [
      'Book only on the official temple/trust website you type yourself — not a search-ad, WhatsApp number or look-alike domain.',
      'A refund never needs a link, QR scan or PIN. Check status inside the official booking account only.',
      'If you paid a fake site, save the domain, UPI ID and UTR and call 1930 immediately.',
    ],
  },
  romance_gift_parcel: {
    scenario: 'Online friend gift parcel / customs clearance fee',
    steps: [
      'Stop paying clearance/customs fees. A gift parcel from abroad followed by a customs demand is a documented fraud script.',
      'Real customs duty is assessed through official channels, never UPI to a personal account over WhatsApp.',
      'Preserve the profile, chat and every UTR; tell a family member and call 1930.',
    ],
  },
  prepaid_task_escalation: {
    scenario: 'Prepaid task / part-time job deposit',
    steps: [
      'Stop depositing. Small like/review earnings followed by prepaid tasks is an escalation ladder, not a job.',
      'A genuine employer pays you; it never requires a deposit, recharge or security fee to unlock commission.',
      'Screenshot the group, admin and deposits, then call 1930 — do not pay a final amount to withdraw.',
    ],
  },
  deepfake_celebrity_investment: {
    scenario: 'Deepfake minister/celebrity investment or free-money ad',
    steps: [
      'Do not deposit. I4C (27 Dec 2026): manipulated videos of public figures promise free money — the face is imitated, however real it looks.',
      'Check the claim on PIB / the ministry or SEBI site typed by you. A government-backed platform is never sold through a social-media ad form.',
      'If a manager calls on WhatsApp after the form, treat that as part of the script; screenshot the ad, landing page and number.',
    ],
  },
  ai_personalised_phishing: {
    scenario: 'Personalised AI phishing message (knows your job/service)',
    steps: [
      'Do nothing inside the message — every button/link in it belongs to the sender (CERT-In, 28 Dec 2026).',
      'Verify through a separate trusted channel: official app opened by you, saved number, or branch. Not a reply in the same chat.',
      'Urgency is the warning sign; a genuine bank/service can wait ten minutes while you check. Never share OTP/PIN/password.',
    ],
  },
  fake_new_year_event: {
    scenario: 'New Year party pass / resort / strangers-party booking',
    steps: [
      'Call the venue on the number from its own website/Google Maps — never from the ad — and ask: is this event happening, and who sells tickets?',
      'Check the seller page age/name changes and the UPI payee name; half-price VIP/couple passes sold only by DM are the documented pattern.',
      'Do not share photos/ID for a strangers/singles party registration, and never install an APK to download a pass or greeting.',
    ],
  },
  pension_life_certificate: {
    scenario: 'Pension will stop / life-certificate helper',
    steps: [
      'Hang up. Pension/life certificate is never done over a caller\u2019s link, OTP or fee.',
      'Use only the paying bank/post office or jeevanpramaan.gov.in typed by you (official Jeevan Pramaan face app from Play/App Store).',
      'Do not let a stranger record your face/voice for pension or app help — short clips are used for AI impersonation.',
    ],
  },
  new_year_greeting_apk: {
    scenario: 'New Year greeting / gift that needs an app or claim link',
    steps: [
      'Do not install. A greeting never needs an app — police warned 30-31 Dec 2026 about files like "Happy New Year.apk".',
      'Call the sender on their saved number and ask if they sent it; a known contact\u2019s account may be hijacked.',
      'If already installed: flight mode on, uninstall the app, call your bank from another phone to block UPI/cards, then 1930.',
    ],
  },
  fake_government_payout: {
    scenario: 'PM/government free-money payout claim link',
    steps: [
      'Do not claim. PIB Fact Check: no PM Rs2,500 New Year payout scheme exists.',
      'Check any government scheme only on *.gov.in / PIB typed by you — never a forwarded link, and never pay a fee or share OTP to receive benefits.',
      'Report the forward on Chakshu (sancharsaathi.gov.in) and warn the group it is fake instead of forwarding it.',
    ],
  },
  bank_incident_impersonation: {
    scenario: 'Bank hacked / cyber-incident scare call',
    steps: [
      'Hang up. No bank or RBI officer needs OTP/PIN/screen-share, and none asks you to move money to a safe account — even during a real bank cyber incident.',
      'Open the official bank app yourself (or the *.bank.in site typed by you), check the last 2 weeks of transactions, and confirm alerts reach your number/email.',
      'Unknown debit? Call the number on your card, then 1930, and keep the complaint reference. Preserve the caller number for Chakshu.',
    ],
  },
  fake_recovery_agent: {
    scenario: 'Someone offers to recover your lost money for a fee',
    steps: [
      'Stop. A fee/tax/deposit to release recovered money is the second scam — whoever really holds the money can deduct a fee, so demanding payment first proves they hold nothing.',
      'Real routes are free: 1930, cybercrime.gov.in, your bank dispute, police, RBI Ombudsman at cms.rbi.org.in. RBI has no recovery agents and holds no individual accounts.',
      'Knowing your name/loss amount is not proof of office — victim lists are sold between gangs. Preserve the chat/number and report it on Chakshu as a new fraud.',
    ],
  },
  fake_rbi_compensation_claim: {
    scenario: 'RBI Rs25,000 compensation claim link/agent',
    steps: [
      'Do not use the link or pay the agent. Reported RBI compensation (from 1 Jan 2027) is decided by your own bank, not claimed from RBI directly.',
      'Report to your bank in writing AND to 1930/cybercrime.gov.in within 5 calendar days of the fraud; keep both acknowledgements — that window protects eligibility.',
      'If the bank rejects/delays, escalate free to the RBI Ombudsman at cms.rbi.org.in typed by you. Never share OTP/PIN to receive compensation.',
    ],
  },
  sim_binding_verification: {
    scenario: 'WhatsApp/Telegram SIM-binding re-verification message',
    steps: [
      'Do not tap the link or share any code. Legitimate SIM-binding prompts appear only inside the official app; existing accounts get a graded transition, not a sudden block.',
      'Open WhatsApp/Telegram yourself, keep the registered SIM in this phone, and follow only in-app Settings > Account guidance.',
      'Report the sender/link on Chakshu (sancharsaathi.gov.in). A code shared with anyone can hand over the account.',
    ],
  },
  ussd_call_forwarding: {
    scenario: 'Delivery agent asks you to dial a code to confirm a parcel',
    steps: [
      'Do not dial anything. No courier needs a USSD code from you — codes beginning *21*/*61*/*67* switch on call forwarding to the number inside the code (I4C / TN Police Cyber Crime Wing advisory).',
      'If a parcel is genuinely expected, check tracking inside the courier app/site you open yourself, or call the courier on its official number.',
      'Already dialled it? Dial ##002# to cancel all forwarding, verify with *#21#, then change banking and WhatsApp/Telegram passwords and watch for unknown debits. Money moved = 1930 immediately.',
    ],
  },
  sim_box_recruitment: {
    scenario: 'Commission offered for SIMs, accounts or keeping a SIM box/device',
    steps: [
      'Refuse. TN Cyber Crime Wing dismantled 44 SIM boxes routing digital-arrest calls and warns against commission for accounts, SIM boxes or transporting gadgets — the SIM/account holder is who police trace first.',
      'Do not hand over SIMs, ID copies or OTPs for "bulk activation", and do not keep an unknown box/device plugged in at home.',
      'Check SIMs issued in your name on sancharsaathi.gov.in and report the recruiter number on Chakshu; preserve the chat and commission offer as evidence.',
    ],
  },
  fake_housing_allotment: {
    scenario: 'Government housing allotment promised by an agent for advance payment',
    steps: [
      'Do not pay the agent. Chennai CCB case (30 Dec 2026): about 100 people allegedly lost over Rs3.21 crore on promised Slum Clearance Board allotments.',
      'Verify at the housing board office itself or on a *.gov.in site typed by you: is there an open application, is your name on a waitlist, what is the official payment route?',
      'Pay only against an official challan/receipt in the board\u2019s name — never cash/UPI to a personal account, and never for a "quota" confirmation.',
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
