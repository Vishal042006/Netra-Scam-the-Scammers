'use strict';
// Netra v6.6 — victim recovery plan (what to do next, in order).
// 31-Dec add: greeting-APK isolation, fake PM payout, bank-incident scare.
// 30-Dec add: pattern steps for deepfake-celebrity, AI-personalised phishing,
// fake New Year event, pension life-certificate; I4C Money Restoration +
// Grievance Redressal portals (Lok Sabha reply, 22 Dec 2026) for frozen-fund
// release / restricted-account grievance — officer/bank confirms route.
// Research 26 Dec 2026: investment scams are the largest loss category
// (~76% of 2025 losses, Home Ministry data reported Feb 2026; TN among the
// highest-loss states); TN police advise complaint within 24 hours on 1930
// (Krishnagiri case, 19 Dec 2026); CERT-In GhostPairing advisory
// CIAD-2025-0055 (19 Dec 2026) — check linked devices; I4C Boss Scam ZIPs.
// Netra only sequences the victim/officer steps. It contacts nobody,
// moves no money, and never asks for OTP/PIN/password.
const crypto = require('crypto');
const { detectTrends } = require('./trends');
const { verifyOfficialChannel } = require('./govcheck');

function urgency(hours) {
  if (hours === null || hours === undefined || Number.isNaN(Number(hours)))
    return { tier: 'unknown-time', label: 'Time since loss not given — act as if it just happened' };
  const h = Number(hours);
  if (h < 0) return { tier: 'invalid', label: 'Hours since loss cannot be negative' };
  if (h <= 2) return { tier: 'golden-hour', label: 'Golden hour: freeze chance is highest right now' };
  if (h <= 24) return { tier: 'within-24h', label: 'Within 24 hours: TN police window — file today, freeze still possible' };
  if (h <= 120) return { tier: 'within-5-days', label: 'Past 24 hours: still report immediately — holds/restoration may still apply, officer verifies current rules' };
  return { tier: 'late', label: 'Late report: still file — complaint, bank dispute and evidence preservation still matter' };
}

// recoveryPlan({ text, hoursSinceLoss, amountInr })
// text is the message the citizen received (optional); hours/amount are
// citizen-stated, labelled as such, never treated as verified loss.
// RBI revised customer-liability directions reported to apply to transactions
// on/after 1 Jan 2027: one-time compensation of 85% of net loss up to
// Rs25,000 for losses up to Rs50,000; reporting within 5 days = zero
// liability for third-party breaches (Business Standard, 24 Dec 2026).
// Reported rules only — bank/officer verifies eligibility; Netra promises
// no compensation. Citizen-stated amount/date, never verified loss.
function rbiCompensation({ amountInr = null, hoursSinceLoss = null, transactionDate = null } = {}) {
  const amt = amountInr === null || amountInr === undefined ? null : Number(amountInr);
  const hrs = hoursSinceLoss === null || hoursSinceLoss === undefined ? null : Number(hoursSinceLoss);
  const when = transactionDate ? new Date(transactionDate) : null;
  const rulesApply = when && !Number.isNaN(when.getTime()) ? when >= new Date('2027-01-01T00:00:00+05:30') : null;
  const within5Days = hrs === null || Number.isNaN(hrs) ? null : hrs <= 120;
  let estimateInr = null;
  if (rulesApply && amt !== null && !Number.isNaN(amt) && amt > 0 && amt <= 50000)
    estimateInr = Math.min(Math.round(amt * 0.85), 25000);
  return {
    source: 'RBI revised customer-liability directions as reported 24 Dec 2026 (transactions on/after 1 Jan 2027)',
    rulesApply, within5Days, estimateInr,
    note: rulesApply === false
      ? 'Transaction predates 1 Jan 2027, so the reported new compensation may not apply — bank dispute and 1930 freeze still matter.'
      : rulesApply === null
        ? 'Transaction date not given — if it is on/after 1 Jan 2027, reported one-time compensation is 85% of loss up to Rs25,000 for losses up to Rs50,000; reporting within 5 days matters. Bank verifies.'
        : estimateInr !== null
          ? 'Reported one-time compensation estimate: 85% of citizen-stated loss, capped at Rs25,000. Bank verifies eligibility — not a promise.'
          : 'Loss above Rs50,000 or amount not given — reported small-fraud compensation cap may not cover it; bank verifies what applies.',
  };
}

function recoveryPlan({ text = '', hoursSinceLoss = null, amountInr = null, transactionDate = null } = {}) {
  const trends = detectTrends(text);
  const gov = verifyOfficialChannel(text);
  const keys = new Set(trends.map((t) => t.key));
  const u = urgency(hoursSinceLoss);
  const steps = [];
  const add = (priority, action, detail) => steps.push({ order: steps.length + 1, priority, action, detail });

  add('P0', 'Stop paying / stop engaging',
    keys.has('investment_withdrawal_trap')
      ? 'Do not pay any withdrawal fee/tax to "release" profit — that demand is part of the trap. Do not delete the app/group yet; screenshots first.'
      : 'Send no more money, OTP, PIN or documents, however urgent the caller sounds. Do not delete chats yet.');
  if (keys.has('ghost_pairing'))
    add('P0', 'Check WhatsApp linked devices now',
      'WhatsApp Settings → Linked devices → log out anything unrecognised. Warn family/groups that messages from this account may be the scammer.');
  if (keys.has('apk_malware') || gov.apkFiles.length)
    add('P0', 'Isolate the phone with the APK',
      'Flight mode on, uninstall the fake app (Settings → Apps → see all), then call the bank from another phone to block UPI/cards. Change banking passwords only after the app is removed.');
  if (keys.has('boss_scam_zip') || gov.dangerousAttachments.length)
    add('P0', 'Do not open the ZIP; verify the "boss" out-of-band',
      'Do not extract/open the attachment. Call the claimed boss/regulator on a known official number. If finance already paid, treat as golden-hour fraud below.');
  if (keys.has('deepfake_family'))
    add('P0', 'Call family back on the saved number', 'A familiar voice from an unknown number may be an AI voice clone (TN Cyber Crime Wing, 16 Dec 2026). Hang up, call the saved number, and use a family code word before any transfer.');
  if (keys.has('gaming_id_sale'))
    add('P1', 'Report the gaming-ID seller', 'Screenshot the Instagram handle, chat and UPI reference; report the handle on the platform and give the UPI ID to 1930/bank. Do not pay more to "unlock" delivery.');
  if (keys.has('beneficiary_change'))
    add('P0', 'Hold further vendor payments and audit payee changes', 'Freeze the changed beneficiary, verify with the vendor on the contract number, and review recent beneficiary/approval changes with a second approver (CERT-In CIAD-2026-0062).');
  add('P0', 'Call 1930 now',
    'National cybercrime helpline. Give victim account, date-time, amount, UTR/reference and beneficiary UPI/account for each transfer; ask for acknowledgement number and freeze status per account.');
  add('P0', 'Tell the bank(s) that sent the money',
    'Ask for a fraud dispute / hold request on each transaction and note the reference. Banks act on their own rules — officer/citizen verifies what applies; Netra promises no refund.');
  if (keys.has('digital_arrest_senior'))
    add('P0', 'Tell a family member now — secrecy is the weapon', 'Digital-arrest gangs groom seniors for days, show forged warrants/Aadhaar on video and move victims to Signal (Tiruchy: Rs7.6 crore lost in 2026). No agency arrests over video call. Preserve the Signal number/chat before blocking.');
  if (keys.has('merchant_collect_refund') || keys.has('fake_qr_sticker'))
    add('P1', 'Screenshot the collect request / QR payee name', 'NPCI ended person-to-person collect requests on 1 Oct 2025; merchant-style requests, QR codes and payment links are the new refund lure. Save the UPI ID and name shown — the bank/1930 needs them for the freeze.');
  if (keys.has('sebi_institutional_impersonation'))
    add('P0', 'Stop funding the third-party trading account', 'SEBI PR 76/2026: impersonator groups route money to third-party accounts via fake institutional accounts. List every beneficiary account/UTR for 1930/bank freeze and check the claimed registration on sebi.gov.in.');
  if (keys.has('fake_temple_booking'))
    add('P1', 'Save the fake booking domain and refund link', 'Screenshot the site domain, WhatsApp number, UPI ID and refund link without opening the link again. Re-book only on the official temple/trust site; give the domain to 1930 for takedown.');
  if (keys.has('romance_gift_parcel'))
    add('P1', 'Preserve the sender profile before blocking', 'Export the chat/profile and customs caller numbers; fees paid to personal UPI/accounts go to 1930/bank with UTRs. Tell a family member — isolation is part of the script.');
  if (keys.has('prepaid_task_escalation'))
    add('P0', 'Do not pay the next prepaid task', 'Each deposit is larger and withdrawal stays blocked. Screenshot task levels, admin handle and beneficiary accounts; total every deposit/UTR for the 1930 complaint.');
  if (keys.has('deepfake_celebrity_investment'))
    add('P1', 'Preserve the deepfake ad before it is removed', 'Save the ad link, landing domain, impersonated person and manager number/chat. I4C warned 27 Dec 2026 about public-figure free-money deepfakes; report the ad on the platform and give every deposit UTR to 1930/bank.');
  if (keys.has('ai_personalised_phishing'))
    add('P0', 'Treat personal details in the message as leaked', 'CERT-In 28 Dec 2026: AI phishing personalises using job/service/recent activity. Change passwords from the official app (not the message link), revoke sessions, and warn family that follow-up calls may quote the same details.');
  if (keys.has('fake_new_year_event'))
    add('P1', 'Save seller page and pass before it disappears', 'Screenshot seller handle/page, poster, venue claimed, UPI payee name and payment reference, then call the real venue to confirm non-existence for the complaint. Do not pay a QR/link refund — receiving money never needs PIN.');
  if (keys.has('pension_life_certificate'))
    add('P0', 'Block pension-account access and warn family about impersonation', 'Call the pension-paying bank on its official number to block/reset access if OTP/details were shared. If face/voice was recorded, warn family/bank that AI impersonation calls may follow and agree a code word.');
  if (keys.has('new_year_greeting_apk'))
    add('P0', 'Isolate the greeting-APK phone before banking', 'Flight mode on, uninstall the greeting app (Settings > Apps), call the bank from another phone to block UPI/cards, and warn the sender/contact whose account may be hijacked. Change passwords only after removal.');
  if (keys.has('fake_government_payout'))
    add('P1', 'Preserve the fake payout forward', 'Screenshot the PM/government payout claim, claim-link domain and sender/group without opening the link again. PIB Fact Check says no such Rs2,500 scheme exists — give the domain/number to 1930/Chakshu and warn the group.');
  if (keys.has('bank_incident_impersonation'))
    add('P0', 'Check the real account in the official app', 'Do not move money on a caller\u2019s instruction. Open the official bank app yourself, list unknown debits, call the card number to dispute/block, then 1930 with caller number and any safe-account/UPI given.');
  if (keys.has('fake_recovery_agent'))
    add('P0', 'Cut off the recovery agent \u2014 this is a second fraud', 'Do not pay any fee/tax/percentage to release recovered money. 1930, cybercrime.gov.in, your bank and the RBI Ombudsman (cms.rbi.org.in) are free; RBI appoints no recovery agents. Preserve the agent chat/number/beneficiary and report it on 1930/Chakshu as a separate fraud, with any second payment UTRs added to the freeze request.');
  if (keys.has('fake_rbi_compensation_claim'))
    add('P0', 'Claim RBI compensation only through your own bank', 'Reported rules from 1 Jan 2027: 85% of net loss capped at Rs25,000 for gross losses up to Rs50,000, once in a lifetime, if reported to the bank and 1930/cybercrime.gov.in within 5 calendar days. File the written bank dispute today, keep acknowledgements, and escalate free via cms.rbi.org.in if rejected \u2014 no agent or claim link is involved.');
  if (keys.has('sim_binding_verification'))
    add('P0', 'Do not share the SIM/registration code', 'SIM-binding checks are in-app only with a graded transition for existing accounts. If a code was shared, check WhatsApp Settings > Linked devices, log out unknowns, enable two-step verification, and warn contacts the account may be impersonated. Report the sender on Chakshu.');
  if (keys.has('ussd_call_forwarding'))
    add('P0', 'Cancel call forwarding right now', 'Dial ##002# to erase all call forwarding, then check with *#21#. Bank verification and WhatsApp/Telegram authentication calls may have been landing on the fraudster\u2019s phone (I4C / TN Police advisory). Change banking/messaging passwords, check linked devices, and list every unknown debit for the 1930 complaint.');
  if (keys.has('sim_box_recruitment'))
    add('P0', 'Stop the SIMs/accounts before police trace them to you', 'Do not activate more SIMs or move the device. Note every SIM/account handed over, check sancharsaathi.gov.in for connections in your name and request disconnection of unknown ones, and disclose the recruiter chat/commission offer to police — TN Cyber Crime Wing treats SIM-box operators as part of the digital-arrest network.');
  if (keys.has('fake_housing_allotment'))
    add('P1', 'Preserve the allotment promise and every payment', 'Save the agent\u2019s number, fake allotment letter/receipts and each UTR/cash receipt. Verify your real status at the housing board office, then give the agent details to 1930/local police — Chennai CCB\u2019s 30 Dec 2026 case shows these agents collect from many families at once, so other victims\u2019 complaints strengthen the freeze.');
  const rbi = rbiCompensation({ amountInr, hoursSinceLoss, transactionDate });
  add('P1', 'Ask the bank about RBI liability/compensation rules', rbi.note + (rbi.within5Days ? ' You are inside the reported 5-day reporting window — file the written dispute today and keep the acknowledgement.' : ''));
  add('P1', 'File at cybercrime.gov.in',
    'Attach screenshots/message exports with timestamps, beneficiary details, UTRs and the 1930 acknowledgement. Keep originals unchanged.');
  add('P2', 'Ask about I4C Money Restoration / grievance route',
    'I4C runs a Money Restoration Portal for genuine victims to seek release of frozen funds and a Grievance Redressal Portal if your own account was restricted during a probe (Lok Sabha reply, 22 Dec 2026). Ask 1930/bank/officer for the official route and eligibility — never pay an agent to release frozen money.');
  add('P1', 'Report the suspect number on Chakshu',
    'sancharsaathi.gov.in → Chakshu: report the suspect number/handle so it can be blocked. This is a lead, not proof — officer verifies.');
  add('P1', 'Preserve evidence before blocking',
    'Export chat, save sender number/handle, links, app/group name, beneficiary accounts and call recordings. Hash stays with the officer packet; do not edit screenshots.');
  if (keys.has('mule_recruitment') || keys.has('account_kit'))
    add('P1', 'If your account was rented out, tell the officer first',
      'Account owners are treated as accused in mule cases. Stop all movement, keep commission messages, and disclose to police/bank before the gang empties it.');
  add('P2', 'Secure accounts after evidence is saved',
    'Change passwords, revoke unknown sessions/linked devices, enable two-step verification, and watch statements for small test debits.');

  const plan = {
    title: 'Netra victim recovery plan (officer/citizen action — Netra contacts nobody)',
    generatedAt: new Date().toISOString(),
    urgency: u,
    citizenStated: {
      hoursSinceLoss: hoursSinceLoss === null ? null : Number(hoursSinceLoss),
      amountInr: amountInr === null ? null : Number(amountInr),
      note: 'Citizen-stated figures, not verified loss. Officer confirms from bank records/UTRs.',
    },
    patterns: trends.map((t) => ({ key: t.key, label: t.label, collect: t.collect })),
    govVerdict: gov.verdict,
    rbiCompensation: rbi,
    steps,
    neverDo: ['Never share OTP/PIN/password with anyone claiming to recover money',
      'Never pay a "recovery agent" / withdrawal fee / tax to release funds',
      'Never install an APK or open a ZIP sent by the suspect or a "helper"'],
    safety: 'Guidance only. Officer verifies identity, ownership and lawful authority before any freeze, block or takedown. No real suspect is contacted by Netra.',
  };
  plan.sha256 = crypto.createHash('sha256')
    .update(JSON.stringify({ ...plan, generatedAt: undefined })).digest('hex');
  return plan;
}

module.exports = { recoveryPlan, urgency, rbiCompensation };
