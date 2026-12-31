'use strict';
// Netra v6.7 — Daily Life Shield: tools a common person uses every day,
// not only after a scam. All checks are passive and local to the text given:
// no link is opened, no number is called, nothing is stored on the server.
// 1) UPI / QR payload check — decode upi://pay text (what a QR really says)
//    before scanning: prefilled amount, payee-name vs VPA mismatch, collect
//    framing, personal handle dressed as a merchant/government payee.
// 2) SMS sender-ID check — Indian DLT headers (VM-HDFCBK, AD-SBIBNK-S):
//    a bank/government claim from a personal mobile number is a red flag;
//    -S/-T/-P/-G suffix meaning; known entity hints.
// 3) Phone-series check — 1600 bank/service, 140 telemarketing, 1800
//    toll-free, 1860, 112/1930 short codes, mobile, landline, international.
// 4) Family warning generator — one forwardable English + Tamil warning a
//    son/daughter can send to parents, with links/numbers defanged so the
//    forward itself cannot hurt anyone.
// 5) Phone-hardening checklist + scam-of-the-day (deterministic by date,
//    from the real trend catalogue — no invented incidents).

const UPI_HANDLES = {
  okhdfcbank: 'HDFC Bank', okicici: 'ICICI Bank', oksbi: 'State Bank of India',
  okaxis: 'Axis Bank', okbizaxis: 'Axis Bank (business)', ybl: 'PhonePe / Yes Bank',
  paytm: 'Paytm Payments Bank', ptyes: 'Paytm / Yes Bank', ptsbi: 'Paytm / SBI',
  ptaxis: 'Paytm / Axis Bank', pthdfc: 'Paytm / HDFC Bank', axl: 'PhonePe / Axis Bank',
  ibl: 'PhonePe / ICICI Bank', apl: 'Amazon Pay / Axis Bank', rapl: 'Amazon Pay',
  waaxis: 'WhatsApp Pay / Axis Bank', wahdfcbank: 'WhatsApp Pay / HDFC Bank',
  waicici: 'WhatsApp Pay / ICICI Bank', wasbi: 'WhatsApp Pay / SBI',
  gpay: 'Google Pay', upi: 'BHIM UPI', bhim: 'BHIM UPI',
  freecharge: 'Freecharge', mobikwik: 'MobiKwik', sliceaxis: 'Slice / Axis Bank',
  jupiteraxis: 'Jupiter / Axis Bank', fi: 'Fi / Federal Bank', fbl: 'Federal Bank',
  cnrb: 'Canara Bank', barodampay: 'Bank of Baroda', unionbank: 'Union Bank',
  indianbank: 'Indian Bank', iob: 'Indian Overseas Bank', kvb: 'Karur Vysya Bank',
  tmb: 'Tamilnad Mercantile Bank', cub: 'City Union Bank', federal: 'Federal Bank',
};
const MERCHANT_HANDLE = /(biz|merchant|store|pay\.|@pay|qr|pos)/i;
const OFFICIAL_CLAIM = /\b(police|court|cbi|ed|income tax|gst|customs|trai|rbi|sebi|government|govt|ministry|pm ?kisan|electricity board|tangedco|tnpdcl|bank of|state bank|hdfc|icici|axis|sbi)\b/i;

function parseUpi(text) {
  const t = String(text || '');
  const payload = t.match(/upi:\/\/pay\?[^\s"'<>]+/i);
  const vpaOnly = t.match(/\b[a-z0-9._-]{2,}@[a-z]{2,}[a-z0-9]*\b/i);
  if (!payload && !vpaOnly) return null;
  const warnings = [];
  let fields = {};
  if (payload) {
    const qs = payload[0].split('?')[1] || '';
    for (const pair of qs.split('&')) {
      const [k, ...rest] = pair.split('=');
      try { fields[k.toLowerCase()] = decodeURIComponent(rest.join('=').replace(/\+/g, ' ')); }
      catch { fields[k.toLowerCase()] = rest.join('='); }
    }
  }
  const vpa = (fields.pa || (vpaOnly && vpaOnly[0]) || '').trim();
  const handle = (vpa.split('@')[1] || '').toLowerCase();
  const local = (vpa.split('@')[0] || '').toLowerCase();
  const payeeName = fields.pn || null;
  const amount = fields.am ? Number(fields.am) : null;
  const note = fields.tn || null;
  const isCollect = /collect/i.test(t) || fields.mode === 'collect';
  if (amount !== null && Number.isFinite(amount) && amount > 0) {
    warnings.push({ level: 'high', text: `This QR/link already has Rs ${amount.toLocaleString('en-IN')} filled in. Scanning and entering your PIN sends that amount out — it never receives money.` });
  }
  if (isCollect) warnings.push({ level: 'high', text: 'This is framed as a collect request. Approving it takes money from your account. Receiving money never needs approval or a PIN.' });
  if (payeeName && OFFICIAL_CLAIM.test(payeeName) && !MERCHANT_HANDLE.test(handle) && !/gov|nic/.test(handle)) {
    warnings.push({ level: 'high', text: `The payee name claims "${payeeName}" but the UPI ID (${vpa}) is a personal-style handle. Government offices and banks do not collect fines or fees to personal UPI IDs.` });
  }
  if (payeeName && local && !/^\d+$/.test(local)) {
    const nameWords = payeeName.toLowerCase().replace(/[^a-z ]/g, '').split(/\s+/).filter((w) => w.length > 2);
    const localClean = local.replace(/[^a-z]/g, '');
    if (nameWords.length && !nameWords.some((w) => localClean.includes(w.slice(0, 4)))) {
      warnings.push({ level: 'medium', text: `The display name "${payeeName}" does not match the UPI ID name "${local}". Anyone can type any display name — trust the ID, and confirm with the person on a known number.` });
    }
  }
  if (/^\d{10}$/.test(local)) warnings.push({ level: 'medium', text: 'The UPI ID is a 10-digit mobile number. Confirm that number belongs to the person you mean to pay — one wrong digit pays a stranger, and UPI payments are hard to reverse.' });
  if (note && /(otp|pin|verify|kyc|refund|prize|lottery|unlock|release|fee to receive)/i.test(note)) {
    warnings.push({ level: 'high', text: `The payment note says "${note}". A note asking for OTP/PIN/verification or promising a refund/prize is a classic collect-request trap.` });
  }
  if (!warnings.length) warnings.push({ level: 'info', text: 'No UPI trap markers found. Still read the name your UPI app shows after scanning, and match it with the person in front of you before entering the PIN.' });
  return {
    found: true, vpa: vpa || null, handle: handle || null,
    handleBank: UPI_HANDLES[handle] || null, payeeName, amount,
    currency: fields.cu || 'INR', note, isCollect,
    risk: warnings.some((w) => w.level === 'high') ? 'high' : warnings.some((w) => w.level === 'medium') ? 'medium' : 'low',
    warnings,
    rule: 'Entering a UPI PIN always sends money out. Receiving money never needs a PIN, a QR scan, or an approval.',
  };
}

const SENDER_ENTITIES = [
  [/HDFCBK|HDFCBN/, 'HDFC Bank'], [/SBI(BNK|INB|UPI|CARD)?/, 'State Bank of India'],
  [/ICICIB|ICICIT/, 'ICICI Bank'], [/AXISBK|AXISBN/, 'Axis Bank'],
  [/KOTAKB|KOTAKM/, 'Kotak Mahindra Bank'], [/PNBSMS|PNBBNK/, 'Punjab National Bank'],
  [/CANBNK|CANARA/, 'Canara Bank'], [/BOIIND|BOBSMS|BARODA/, 'Bank of Baroda / Bank of India'],
  [/INDBNK|INDIAN/, 'Indian Bank'], [/UNIONB|UBOI/, 'Union Bank'],
  [/PAYTM/, 'Paytm'], [/PHONEPE|PHONPE/, 'PhonePe'], [/GPAY|GOOGLE/, 'Google'],
  [/AMAZON|AMZNIN/, 'Amazon'], [/FLPKRT|FLIPK/, 'Flipkart'],
  [/IRCTCS|IRCTC/, 'IRCTC'], [/UIDAI/, 'UIDAI (Aadhaar)'], [/INCOMT|ITDEPT/, 'Income Tax Department'],
  [/CBDT|GSTIND|GSTN/, 'GST / tax authority'], [/EPFOHO|EPFIND/, 'EPFO'],
  [/TANGED|TNEB/, 'TANGEDCO / TN electricity'], [/TNPDCL/, 'TNPDCL'],
  [/BSNL|JIO|VI|VODAFN|AIRTEL/, 'Telecom operator'], [/INDPOST|IPOST/, 'India Post'],
  [/CYBER|NCRP|MHA/, 'Cybercrime / MHA'], [/TRAI/, 'TRAI'],
];
const SUFFIX_MEANING = {
  S: 'Service (account alerts you opted into)', T: 'Transactional (OTP / transaction alerts)',
  P: 'Promotional (marketing — never trust a payment/KYC ask here)', G: 'Government',
};

function checkSenderId(text) {
  const t = String(text || '');
  const header = t.match(/\b([A-Z]{2})-([A-Z0-9]{6})(?:-([STPG]))?\b/);
  const fromMobile = t.match(/(?:from|sender|sent by)\s*:?\s*(\+?91[\s-]?)?([6-9]\d{9})\b/i);
  const claimsBankOrGov = OFFICIAL_CLAIM.test(t) && /(kyc|otp|blocked|suspended|verify|update|account|pan|aadhaar|fine|challan|refund)/i.test(t);
  if (!header && !fromMobile && !claimsBankOrGov) return null;
  const warnings = [];
  let entity = null; let suffix = null; let headerText = null;
  if (header) {
    headerText = header[0]; suffix = header[3] || null;
    const code = header[2];
    const hit = SENDER_ENTITIES.find(([re]) => re.test(code));
    entity = hit ? hit[1] : null;
    if (suffix === 'P' && /(kyc|otp|pay|verify|blocked)/i.test(t)) {
      warnings.push({ level: 'high', text: 'This header ends in -P (Promotional). Marketing headers are never used for KYC, OTP or payment demands — treat the ask as fake.' });
    }
    if (!entity && claimsBankOrGov) {
      warnings.push({ level: 'medium', text: `The sender header "${headerText}" is not a recognised bank/government header, but the message claims to be one. Open the official app yourself instead of using any link or number in the SMS.` });
    }
    if (entity) warnings.push({ level: 'info', text: `Header "${headerText}" matches the registered-style header for ${entity}${suffix ? ` (${suffix} = ${SUFFIX_MEANING[suffix]})` : ''}. A matching header is a good sign, not proof — still never share OTP/PIN, and use the official app for anything about money.` });
  }
  if (fromMobile && claimsBankOrGov) {
    warnings.push({ level: 'high', text: 'A bank/government claim (KYC, blocked account, OTP, fine) arriving from a personal 10-digit mobile number is a red flag. Banks and government offices send SMS from registered headers like VM-HDFCBK, never from a personal mobile.' });
  }
  if (!warnings.length) warnings.push({ level: 'info', text: 'No sender-ID red flags found. Still verify money/KYC claims inside the official app, not through links in the message.' });
  return { found: true, header: headerText, entity, suffix,
    suffixMeaning: suffix ? SUFFIX_MEANING[suffix] : null,
    fromPersonalMobile: !!fromMobile,
    risk: warnings.some((w) => w.level === 'high') ? 'high' : warnings.some((w) => w.level === 'medium') ? 'medium' : 'low',
    warnings };
}

function checkPhoneNumber(input) {
  const raw = String(input || '').trim();
  const digits = raw.replace(/[^\d+]/g, '');
  const national = digits.replace(/^\+91/, '').replace(/^91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
  const bare = digits.replace(/^\+/, '');
  const out = (kind, label, guidance, risk) => ({ input: raw, kind, label, guidance, risk });
  if (!bare) return out('empty', 'No number given', 'Enter the number that called or messaged you.', 'unknown');
  if (['112', '100', '101', '102', '108'].includes(bare)) return out('emergency', 'Emergency number', 'This is a real emergency short code. It will not call you asking for money or OTP.', 'low');
  if (bare === '1930') return out('helpline', 'National cyber helpline 1930', 'Call this yourself if money was lost. 1930 does not call you to ask for OTP, PIN or transfers.', 'low');
  if (/^1600\d{6}$/.test(bare)) return out('bank-service', '1600 series — bank/service calls', 'TRAI allotted the 1600 series for service calls from banks and companies. A genuine 1600 caller still never asks for OTP, PIN, CVV or a transfer to a "safe account". Hang up and call the number on your card if unsure.', 'low');
  if (/^140\d{7}$/.test(bare)) return out('telemarketing', '140 series — telemarketing', 'The 140 series is for promotional/telemarketing calls. A bank, police or government claim from a 140 number is not genuine. You can block and report it as spam.', 'medium');
  if (/^1800\d{6,7}$/.test(bare)) return out('tollfree', '1800 toll-free number', '1800 numbers are free to call and usually belong to companies. Check the number against the official website/card before trusting it — look-alike toll-free numbers are used in fake customer-care scams.', 'low');
  if (/^1860\d{6,7}$/.test(bare)) return out('shared-cost', '1860 customer-care number', '1860 is a shared-cost customer-care series. Verify it on the official website before sharing any account detail.', 'low');
  if (/^[6-9]\d{9}$/.test(national)) return out('mobile', 'Indian mobile number', 'A personal mobile number. Banks, police, TRAI and courts do not run KYC, digital-arrest or account-block processes from personal mobiles. If the caller claims to be an official, hang up and call the official number yourself.', 'medium');
  if (/^0\d{2,4}\d{6,8}$/.test(bare) || /^[1-9]\d{7,10}$/.test(national) && national.length < 10) {
    return out('landline', 'Landline / STD number', 'Landlines can be spoofed through internet calling. A landline display does not prove the caller is a bank or police station. Verify through a number you already trust.', 'medium');
  }
  if (digits.startsWith('+') && !digits.startsWith('+91')) return out('international', 'International number', 'An Indian bank, police station or government office will not call from a foreign number about your account, parcel or arrest. Treat money/OTP asks from abroad as a scam and do not call back (missed-call scams charge heavily).', 'high');
  return out('unknown', 'Unrecognised number format', 'This does not match a standard Indian number series. Do not call back or share details; verify through official channels.', 'medium');
}

function defang(text) {
  return String(text || '')
    .replace(/https?:\/\/([^\s]+)/gi, (m, rest) => rest.replace(/\./g, '[.]'))
    .replace(/\b([6-9]\d{4})(\d{5})\b/g, '$1xxxxx')
    .replace(/\b([a-z0-9._-]{2})[a-z0-9._-]*(@[a-z]{2,})\b/gi, '$1***$2');
}

function familyWarning({ text = '', verdict = 'suspicious', score = null, patternLabel = null } = {}) {
  const snippet = defang(String(text).replace(/\s+/g, ' ').trim()).slice(0, 220);
  const level = verdict === 'danger' ? 'DANGER' : verdict === 'likely-safe' ? 'CHECKED' : 'WARNING';
  const pattern = patternLabel ? ` It matches a known pattern: ${patternLabel}.` : '';
  const english = [
    `*${level} — please do not click or pay*`,
    snippet ? `A message like this is going around: "${snippet}"` : 'A suspicious message is going around.',
    `Netra checked it${score !== null ? ` (risk ${score}/100)` : ''}.${pattern}`,
    'Do not click the link, do not install any app file, and never share OTP, PIN or password with anyone.',
    'If money was already sent, call 1930 immediately and inform your bank.',
    'When in doubt, call me first before paying anything.',
  ].join('\n');
  const tamil = [
    `*${level === 'DANGER' ? 'ஆபத்து' : 'எச்சரிக்கை'} — இணைப்பை அழுத்தாதீர்கள், பணம் அனுப்பாதீர்கள்*`,
    snippet ? `இப்படி ஒரு செய்தி வருகிறது: "${snippet}"` : 'சந்தேகமான செய்தி வருகிறது.',
    'இணைப்பை அழுத்தாதீர்கள். எந்த ஆப் கோப்பையும் நிறுவாதீர்கள். OTP, PIN, கடவுச்சொல்லை யாருக்கும் சொல்லாதீர்கள்.',
    'பணம் ஏற்கனவே அனுப்பியிருந்தால் உடனே 1930 என்ற எண்ணுக்கு அழைத்து, வங்கிக்கும் தெரிவிக்கவும்.',
    'சந்தேகம் இருந்தால், பணம் அனுப்பும் முன் என்னை அழைக்கவும்.',
  ].join('\n');
  return { english, tamil, note: 'Links and numbers are defanged in this warning so forwarding it cannot hurt anyone.' };
}

const HARDENING = [
  { key: 'whatsapp-2step', title: 'WhatsApp two-step verification', steps: 'WhatsApp Settings → Account → Two-step verification → turn on with a PIN only you know. This blocks GhostPairing-style takeover even if a code leaks.' },
  { key: 'linked-devices', title: 'Check WhatsApp linked devices', steps: 'WhatsApp Settings → Linked devices. Log out every device you do not recognise, today and once a month.' },
  { key: 'sim-pin', title: 'SIM PIN', steps: 'Phone Settings → Security → SIM lock. A SIM PIN stops a stolen SIM from receiving your bank OTPs in another phone.' },
  { key: 'upi-limit', title: 'Lower your UPI daily limit', steps: 'In your bank/UPI app, set a daily limit close to your real need. A low limit caps the damage if a phone or PIN is compromised.' },
  { key: 'bank-alerts', title: 'Bank SMS + app alerts on', steps: 'Keep debit alerts on for every transaction, however small. The first small debit is often a test before a big one.' },
  { key: 'call-forwarding', title: 'Check call forwarding', steps: 'Dial *#21# to see if calls are forwarded somewhere you did not set. Scammers use forwarding to intercept bank calls. Cancel unknown forwarding with ##002#.' },
  { key: 'play-protect', title: 'Play Protect / app installs', steps: 'Keep Google Play Protect on and never install APK files from WhatsApp/SMS. Wedding cards, challans and KYC never arrive as app files.' },
  { key: 'family-codeword', title: 'Family code word', steps: 'Agree one code word with parents/children. Any emergency money request — even in a familiar voice — must say the code word, and you still call back on the saved number.' },
  { key: 'screen-lock', title: 'Screen lock + app lock for banking', steps: 'Use a strong screen lock and lock banking/UPI apps separately. A snatched unlocked phone is an open wallet.' },
  { key: 'passwords', title: 'Unique passwords + 2FA for email', steps: 'Your email resets everything else. Give it a unique password and two-factor authentication before anything else.' },
];

function dailyBrief(date = new Date(), catalogue = []) {
  const day = Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 864e5);
  const scam = catalogue.length ? catalogue[day % catalogue.length] : null;
  const tip = HARDENING[day % HARDENING.length];
  return {
    date: date.toISOString().slice(0, 10),
    scamOfTheDay: scam ? { key: scam.key, label: scam.label, advice: scam.advice } : null,
    hardeningTip: tip,
    checklist: HARDENING,
    note: 'Scam of the day rotates through Netra\u2019s researched pattern catalogue. It is a prevention reminder, not a claim that this scam happened today.',
  };
}

function dailyCheck(text) {
  const t = String(text || '');
  const phones = [...new Set((t.match(/\+?\d[\d\s-]{7,14}\d/g) || []).map((x) => x.trim()))].slice(0, 4);
  return {
    upi: parseUpi(t),
    senderId: checkSenderId(t),
    phones: phones.map(checkPhoneNumber),
    familyWarning: familyWarning({ text: t }),
  };
}

module.exports = { parseUpi, checkSenderId, checkPhoneNumber, familyWarning, defang, dailyBrief, dailyCheck, HARDENING };
