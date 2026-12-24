'use strict';
// Netra v5 — 2026 scam-trend detectors (v4 + Dec-2026 research) (research-backed, see README sources).
// Rising vectors in India/TN 2025-26 that v3 script markers missed:
//  1. APK malware lures on WhatsApp (wedding invite / RTO e-challan / PM-Kisan /
//     KYC app / reward-points) — installs SMS/OTP-stealing malware.
//  2. Mule-account recruitment ("rent your bank account, 4-6% commission") —
//     TN cases show gangs buying account kits + SIMs to layer victim money.
//  3. Deepfake / family-emergency voice ("amma, naan trouble, new number").
//  4. UPI collect-request / QR "approve to receive money" fraud.
// Deterministic rules; every hit carries a reason + Tanglish public advice.

const TRENDS = [
  { key: 'apk_malware', label: 'APK malware lure (fake app file)',
    re: /\.apk\b|install (this|the) app|app download pann|wedding invitation.*(file|app|download)|shaadi.*\.apk|rto challan|e-?challan.*(app|download|apk)|pm ?kisan.*(app|apk|install)|pm ?awas.*app|reward points.*(redeem|expire).*(app|apk|download)|kyc app|mparivahan.*apk|gas bill app/i,
    points: 45,
    advice: '⚠️ APK file install pannaadheenga! Wedding card / challan / KYC ellaam app file-a varadhu. Install pannirundha: flight mode ON, app uninstall, bank-ku call panni UPI/card block, panam poirundha 1930.',
    collect: 'app file name, sender number, app peru, permission kettaangala' },
  { key: 'mule_recruitment', label: 'Mule-account recruitment (rent your bank account)',
    re: /rent.*(bank )?account|account.*rent|unga account.*use|your account.*commission|commission.*account|account kit|current account.*commission|bank account.*\d+\s*%|sim card.*commission|account.*(kudunga|give).*(commission|salary|monthly)/i,
    points: 30,
    advice: '⚠️ Unga bank account-a rent-ku kudukaadheenga — adhu money-laundering crime, account owner dhaan police kitta maatuvaar. Commission aasai kaatunaalum vendaam.',
    collect: 'commission %, endha bank, account kit kekuraangala, yaaru senior, payment eppadi' },
  { key: 'deepfake_family', label: 'Family-emergency / voice-clone impersonation',
    re: /(amma|appa|mummy|papa).{0,40}(trouble|accident|hospital|police|kidnap|emergency|panam|money|urgent)|new number.*save|en (new|pudhu) number|phone (lost|broken|tholanj)|voice note.*emergency|son.*accident.*money|daughter.*hospital.*pay/i,
    points: 30,
    advice: '⚠️ Family voice maari irundhaalum, pazhaya number-ku call panni confirm pannunga. AI voice clone ippo easy. Confirm pannama panam anupaadheenga.',
    collect: 'endha relation claim, new number, panam evlo, enga anupanum, video call varuvaangala' },
  { key: 'upi_collect', label: 'UPI collect-request / QR approve-to-receive fraud',
    re: /collect request|approve.*(receive|get) (money|payment|amount)|scan.*qr.*(receive|get money)|enter.*pin.*receive|upi pin.*(receive|credit)|request.*accept panna panam varum/i,
    points: 30,
    advice: '⚠️ Panam vaanguradhuku QR scan / PIN / approve theva illa. Approve panna unga account-la irundhu dhaan panam pogum.',
    collect: 'collect request amount, UPI id, QR image, buyer claim peru' },
  { key: 'courier_customs', label: 'Courier / customs parcel (digital-arrest hook)',
    re: /(fedex|dhl|blue ?dart|india post|courier|parcel).{0,60}(drugs|mdma|passport|illegal|customs|seized|held|stopped)|customs.{0,40}(parcel|clearance|seized)|parcel.*(mumbai|delhi) airport/i,
    points: 40,
    advice: '⚠️ Courier company police-ku transfer pannaadhu, fine-um kekkadhu. Parcel drugs nu sonna adhu digital-arrest scam oda first step. Call cut panni 1930.',
    collect: 'courier peru, AWB number claim, endha airport/customs, transfer panna officer peru/badge claim' },
  { key: 'trai_sim', label: 'TRAI / SIM-disconnect threat',
    re: /trai.{0,50}(disconnect|block|deactivate|2 hours|two hours)|sim.{0,30}(disconnect|block).{0,30}(aadhaar|2 hours)|mobile number.*(illegal|terror|crime).*disconnect/i,
    points: 35,
    advice: '⚠️ TRAI unga SIM-a call panni disconnect pannaadhu. Aadhaar crime nu bayamuruthuna scam. Press 9 / video call pogadheenga, 1930 report pannunga.',
    collect: 'IVR press number, claim panna FIR/case number, video call platform, verification account details' },
  { key: 'loan_app_harassment', label: 'Instant loan-app / contact-harvest harassment',
    re: /instant loan.{0,40}(no documents|5 minutes|contacts|photo)|loan app.{0,40}(recovery|contacts|morphed|blackmail)|recovery agent.{0,40}(photo|contacts|family.*call)|processing fee.*loan.*(approve|release)/i,
    points: 30,
    advice: '⚠️ Contacts/photos permission kekura loan app install pannaadheenga — adha vechu blackmail pannuvaanga. RBI-registered lender mattum. Harassment na 1930 / cybercrime.gov.in.',
    collect: 'app peru, lender peru claim, fee amount, permission list, recovery number' },
  { key: 'remote_access_care', label: 'Remote-access / fake customer-care takeover',
    re: /anydesk|teamviewer|quicksupport|screen share.{0,30}(refund|bank|kyc|support)|customer care.{0,40}(screen|anydesk|otp|pin)|refund.{0,30}(screen share|anydesk|app install)/i,
    points: 40,
    advice: '⚠️ Bank/customer-care screen share / AnyDesk kekkave kekkadhu. Code sonna unga phone avanga control-ku pogum. Cut panni official number-ku neengale call pannunga.',
    collect: 'app peru, 9-digit code kettaangala, care number, refund amount claim' },
  { key: 'usdt_layering', label: 'Crypto / USDT conversion layering',
    re: /usdt|binance wallet|convert.*crypto|dollar.*convert.*transfer|crypto.*wallet address/i,
    points: 15,
    advice: '⚠️ Panatha USDT/crypto-va maatha sonna, adhu money trail maraikura velai. Anupaadheenga.',
    collect: 'wallet address, exchange peru, conversion rate claim' },
];

function detectTrends(text) {
  const t = String(text || '');
  return TRENDS.filter((x) => x.re.test(t))
    .map(({ key, label, points, advice, collect }) => ({ key, label, points, advice, collect }));
}

// Catalogue for officer UI / abstract: what is rising + why Netra watches it.
function trendCatalogue() {
  return TRENDS.map(({ key, label, advice, collect }) => ({ key, label, advice, collect }));
}

module.exports = { TRENDS, detectTrends, trendCatalogue };
