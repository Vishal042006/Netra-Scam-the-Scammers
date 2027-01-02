'use strict';
// Netra v6.8 — scam-trend detectors (v4-v6.7 + 1-Jan-2027 research).
// 1-Jan add: RBI revised liability/compensation live for transactions on/after
// 1 Jan 2027 (85% capped Rs25,000, loss <=Rs50,000, report bank + 1930/portal
// within 5 calendar days, once-in-lifetime pilot — NDTV/Business Standard
// reporting of RBI directions) creates a fake 'compensation claim agent'
// opening; recovery-agent second scam (caller knows the loss, demands fee/tax
// to release frozen money — official 1930/bank/RBI Ombudsman routes are free);
// DoT SIM-binding for WhatsApp/Telegram etc live 1 Jan 2027 with graded
// transition for existing accounts (PIB 12 Dec 2026 via press; legitimate
// prompt is in-app only, never an SMS/forwarded verification link/code).
// 31-Dec add: Suryapet/Dhanbad/Telangana police (30-31 Dec 2026) 'Happy New
// Year.apk' greeting + gift-link warnings (a greeting never needs an app);
// PIB Fact Check via Outlook Money (Dec 2026) — no PM Rs2,500 New Year payout
// scheme exists; late-Dec bank cyber incidents (Axis 27 Dec, Saraswat 26-27
// Dec, Jio Payments vendor 30 Dec; Hindu 30 Dec 2026) exploited by fake
// 'bank security team' calls asking OTP / move-to-safe-account.
// 30-Dec add: CERT-In AI-Powered Phishing advisory (28 Dec 2026) — clean,
// personalised AI messages using job/service/recent activity, verify via a
// separate channel, urgency is the warning; I4C/PIB (27 Dec 2026) deepfake
// ads of public figures promising free money (66 lakh+ complaints, ~Rs55,000cr
// losses in 5 years, NCRB via MeitY); Telangana/Karnataka police Dec-2026 fake
// New Year passes/resort/singles strangers-party (ad fraud +32% festive);
// pension/Jeevan Pramaan life-certificate helpers recording face/voice for AI
// impersonation (Telangana, 22-23 Dec 2026) + pension-will-stop OTP calls.
// 29-Dec add: SEBI PR 76/2026 (23 Nov 2026) closed groups impersonating
// SEBI-registered intermediaries, fake institutional trading accounts,
// third-party bank accounts; Dec-2026 cases: fake Tirumala room-booking
// site + refund link (Rs1.86L), London gift-parcel + fake customs officer
// (Ahmedabad Rs6.44L, 2 Dec 2026), prepaid task escalation after small
// like/review payments (MHA/NCRP pattern).
// 28-Dec add: Tiruchy senior-citizen digital arrest (Rs7.6cr in 2026, Tamil-first,
// forged warrant/Aadhaar on video, moved to Signal, week-long grooming — NIE
// 28 Dec 2026); NPCI ended person-to-person UPI collect requests 1 Oct 2025, so
// gangs shifted to merchant-style collect/QR/payment-link refunds (Business
// Standard 24 Dec 2026); fake QR stickers pasted over shop QR codes (same).
// 27-Dec add: TN Cyber Crime Wing BGMI gaming-ID sale warning (1 Dec 2026),
// AI voice-clone family-emergency warning (TN, 16 Dec 2026), CERT-In
// CIAD-2026-0062 beneficiary/approval-record payment fraud (20 Nov 2026).
// Rising vectors in India/TN 2025-26 that v3 script markers missed:
//  1. APK malware lures on WhatsApp (wedding invite / RTO e-challan / PM-Kisan /
//     KYC app / reward-points) — installs SMS/OTP-stealing malware.
//  2. Mule-account recruitment ("rent your bank account, 4-6% commission") —
//     TN cases show gangs buying account kits + SIMs to layer victim money.
//  3. Deepfake / family-emergency voice ("amma, naan trouble, new number").
//  4. UPI collect-request / QR "approve to receive money" fraud.
// Deterministic rules; every hit carries a reason and plain-English public advice.

const TRENDS = [
  { key: 'apk_malware', label: 'APK malware lure (fake app file)',
    re: /\.apk\b|install (this|the) app|app download pann|wedding invitation.*(file|app|download)|shaadi.*\.apk|rto challan|e-?challan.*(app|download|apk)|pm ?kisan.*(app|apk|install)|pm ?awas.*app|reward points.*(redeem|expire).*(app|apk|download)|kyc app|mparivahan.*apk|gas bill app/i,
    points: 45,
    advice: '⚠️ Do not install APK files! Wedding cards, challans and KYC never arrive as app files. If you installed one: turn on flight mode, uninstall the app, call your bank to block UPI/cards, and call 1930 if money was lost.',
    collect: 'app file name, sender number, app name, permissions requested' },
  { key: 'mule_recruitment', label: 'Mule-account recruitment (rent your bank account)',
    re: /rent.*(bank )?account|account.*rent|unga account.*use|your account.*commission|commission.*account|account kit|current account.*commission|bank account.*\d+\s*%|sim card.*commission|account.*(kudunga|give).*(commission|salary|monthly)/i,
    points: 30,
    advice: '⚠️ Never rent out your bank account — that is money laundering, and the account owner is the one the police will catch. Refuse, however attractive the commission.',
    collect: 'commission %, which bank, whether an account kit is requested, who the senior is, how payment is made' },
  { key: 'deepfake_family', label: 'Family-emergency / voice-clone impersonation',
    re: /(amma|appa|mummy|papa).{0,40}(trouble|accident|hospital|police|kidnap|emergency|panam|money|urgent)|new number.*save|en (new|pudhu) number|phone (lost|broken|tholanj)|voice note.*emergency|son.*accident.*money|daughter.*hospital.*pay|(son|daughter|amma|appa).{0,50}(unknown number|new number).{0,50}(money|urgent|help)|do not tell (anyone|amma|appa).{0,40}(money|transfer|pay)|voice.{0,30}(sounds like|clone).{0,40}(money|urgent)/i,
    points: 30,
    advice: '⚠️ Even if the voice sounds like family, call the old number to confirm. AI voice cloning is easy now. Never send money without confirming.',
    collect: 'claimed relation, new number, amount requested, where to send it, whether they will video-call' },
  { key: 'upi_collect', label: 'UPI collect-request / QR approve-to-receive fraud',
    re: /collect request|approve.*(receive|get) (money|payment|amount)|scan.*qr.*(receive|get money)|enter.*pin.*receive|upi pin.*(receive|credit)|request.*accept panna panam varum/i,
    points: 30,
    advice: '⚠️ Receiving money never requires scanning a QR code, entering a PIN or approving a request. Approving sends money out of your account.',
    collect: 'collect-request amount, UPI ID, QR image, claimed buyer name' },
  { key: 'courier_customs', label: 'Courier / customs parcel (digital-arrest hook)',
    re: /(fedex|dhl|blue ?dart|india post|courier|parcel).{0,60}(drugs|mdma|passport|illegal|customs|seized|held|stopped)|customs.{0,40}(parcel|clearance|seized)|parcel.*(mumbai|delhi) airport/i,
    points: 40,
    advice: '⚠️ Courier companies do not transfer you to the police or demand fines. A parcel-with-drugs claim is the first step of a digital-arrest scam. Hang up and call 1930.',
    collect: 'courier name, claimed AWB number, which airport/customs, claimed officer name/badge' },
  { key: 'trai_sim', label: 'TRAI / SIM-disconnect threat',
    re: /trai.{0,50}(disconnect|block|deactivate|2 hours|two hours)|sim.{0,30}(disconnect|block).{0,30}(aadhaar|2 hours)|mobile number.*(illegal|terror|crime).*disconnect/i,
    points: 35,
    advice: '⚠️ TRAI does not call to disconnect your SIM. Threats about Aadhaar crime are a scam. Do not press 9 or join a video call; report it on 1930.',
    collect: 'IVR number to press, claimed FIR/case number, video-call platform, verification account details' },
  { key: 'loan_app_harassment', label: 'Instant loan-app / contact-harvest harassment',
    re: /instant loan.{0,40}(no documents|5 minutes|contacts|photo)|loan app.{0,40}(recovery|contacts|morphed|blackmail)|recovery agent.{0,40}(photo|contacts|family.*call)|processing fee.*loan.*(approve|release)/i,
    points: 30,
    advice: '⚠️ Do not install loan apps that ask for contacts/photos permission — they use them for blackmail. Use only RBI-registered lenders. Report harassment on 1930 / cybercrime.gov.in.',
    collect: 'app name, claimed lender name, fee amount, permission list, recovery number' },
  { key: 'remote_access_care', label: 'Remote-access / fake customer-care takeover',
    re: /anydesk|teamviewer|quicksupport|screen share.{0,30}(refund|bank|kyc|support)|customer care.{0,40}(screen|anydesk|otp|pin)|refund.{0,30}(screen share|anydesk|app install)/i,
    points: 40,
    advice: '⚠️ Banks and customer care never ask for screen sharing or AnyDesk. Sharing the code hands them control of your phone. Hang up and call the official number yourself.',
    collect: 'app name, whether a 9-digit code was requested, care number, claimed refund amount' },
  { key: 'account_kit', label: 'Account-kit sale (SIM + net-banking + passbook bundle)',
    re: /account kit|sim.*(net ?banking|passbook|atm card)|passbook.*(sim|atm|cheque)|full kit.*account|kit.*(sim|passbook|net ?banking)/i,
    points: 35,
    advice: '⚠️ Selling your bank account kit (SIM, passbook, net-banking login) lets gangs launder victim money in your name. You become the accused. Refuse and report on 1930.',
    collect: 'kit price/commission %, which bank, items requested, buyer handle/number, senior contact' },
  { key: 'layering_instruction', label: 'Split-and-layer money movement instruction',
    re: /split.*(small|amount|multiple account)|multiple accounts.*(transfer|move)|convert.*(usdt|dollar|crypto).*(transfer|send)|withdraw.*cash.*(give|hand)/i,
    points: 30,
    advice: '⚠️ Being told to split money across accounts or convert it to USDT is money laundering. Stop, do not move it, and call 1930 — the golden hour matters for freezing.',
    collect: 'split amounts, destination accounts/UPI, wallet address, commission %, who gives instructions' },
  { key: 'ghost_pairing', label: 'WhatsApp GhostPairing / device-link hijack',
    re: /pairing code|linked device|link (a |your )?device|enter (your )?(mobile )?number.{0,40}(view|see).{0,20}(photo|image|video)|verify.{0,30}(view|see).{0,20}(photo|image)|view (the )?photo.{0,40}(verify|number|code)/i,
    points: 45,
    advice: '⚠️ Do not enter your number or a pairing code to view a photo — that links the scammer\'s device to your WhatsApp (CERT-In GhostPairing pattern). Open WhatsApp Settings → Linked devices and log out anything you do not recognise.',
    collect: 'sender number, lure link domain, whether a pairing code was entered, linked-device list screenshot' },
  { key: 'boss_scam_zip', label: 'Boss scam / ZIP bank-statement malware',
    re: /(\.zip|\.rar)\b.{0,80}(bank statement|rbi|mca|ministry of corporate|statement|notice)|(bank statement|rbi|mca).{0,80}(\.zip|\.rar)\b|(boss|sir|md|director|ceo).{0,60}(transfer|pay).{0,40}(urgent|immediately|confidential|vendor|account)/i,
    points: 45,
    advice: '⚠️ I4C "Boss Scam": regulators never send ZIP bank statements on WhatsApp, and a boss ordering an urgent confidential transfer may be a hijacked account. Do not open the ZIP. Call the boss on a known number and verify before any payment.',
    collect: 'ZIP file name, claimed sender, beneficiary account/UPI, claimed boss number, whether finance was instructed' },
  { key: 'investment_withdrawal_trap', label: 'Fake trading / investment withdrawal-fee trap',
    re: /withdraw(al)?.{0,50}(fee|tax|charge|pay|deposit).{0,40}(release|unlock|before|first)|(pay|deposit).{0,30}(tax|fee).{0,40}(withdraw|release (your )?(profit|funds|money))|guaranteed.{0,30}(double|profit|return)|double (your )?money.{0,40}(invest|trading|telegram|group)|trading (group|app).{0,60}(profit|guaranteed|withdraw)/i,
    points: 40,
    advice: '⚠️ Stop paying. A small first "profit" then a fee/tax to withdraw is the fake-trading trap — investment scams are the largest loss category in India. The balance on their app may not exist. Screenshot everything, call 1930, and tell your bank about each transfer.',
    collect: 'app/group name, admin handle/number, beneficiary accounts per transfer, amounts + UTRs, withdrawal-fee demand' },
  { key: 'gaming_id_sale', label: 'Gaming ID / UC sale scam (BGMI-type)',
    re: /(bgmi|pubg|free ?fire).{0,50}(id|account|uc|skin).{0,40}(sale|sell|cheap|price|buy)|(id|account) for sale.{0,40}(bgmi|pubg|free ?fire|gaming)|gaming id.{0,30}(sale|sell)|uc (cheap|sale|discount).{0,30}(pay|upi)/i,
    points: 35,
    advice: '⚠️ TN Cyber Crime Wing warning (1 Dec 2026): fake BGMI ID sale ads on Instagram take payment, then the seller disappears without delivering the ID. Do not pay in advance to a DM seller.',
    collect: 'seller handle, profile link, UPI ID, amount, chat screenshots' },
  { key: 'beneficiary_change', label: 'Beneficiary / vendor account-change fraud',
    re: /(beneficiary|vendor|supplier).{0,50}(bank )?(account|details).{0,30}(changed|change|updated|update|new)|(update|change).{0,30}(beneficiary|vendor|payee).{0,30}(account|details)|pay (to )?(this|the) new account.{0,40}(vendor|invoice|payment)|account details (have )?changed.{0,40}(pay|payment|invoice)/i,
    points: 40,
    advice: '⚠️ CERT-In CIAD-2026-0062: attackers alter beneficiary/approval records so the real payment system pays the wrong account. Hold the payment and verify the change by calling the vendor on the number from the original contract — never a number in the request.',
    collect: 'old vs new account/IFSC, who requested the change, approval trail, vendor contact used for verification' },
  { key: 'digital_arrest_senior', label: 'Digital arrest — senior-citizen grooming (Signal switch / forged warrant)',
    re: /digital arrest|move (to|this to) signal|signal app.{0,40}(investigation|officer|police|case)|install signal.{0,40}(police|officer|investigation)|(arrest warrant|aadhaar card).{0,40}(video call|shown|screen)|stay on (the )?(video )?call.{0,40}(surveillance|investigation|do not disconnect)|do not tell (your )?(family|wife|husband|son|daughter).{0,50}(investigation|arrest|case|police)|retired.{0,60}(money laundering|drugs|human trafficking).{0,60}(officer|police|video)/i,
    points: 50,
    advice: '⚠️ No police, CBI, ED or court arrests anyone over a video call, and no real officer moves you to Signal or shows a warrant on screen. Tiruchy seniors lost Rs7.6 crore to this in 2026. Hang up, tell a family member, call 1930.',
    collect: 'claimed agency/officer, app they moved you to, documents shown on video, days in contact, secrecy demand' },
  { key: 'merchant_collect_refund', label: 'Merchant-style collect / QR / payment-link refund fraud',
    re: /(refund|cashback|reward).{0,60}(approve|accept).{0,40}(request|payment)|approve.{0,40}(refund|cashback).{0,30}(pin|request)|(refund|cashback).{0,50}(scan|qr code|payment link).{0,40}(receive|claim|credit)|payment link.{0,40}(refund|cashback|receive money)|merchant request.{0,40}(refund|receive)/i,
    points: 40,
    advice: '⚠️ NPCI stopped person-to-person collect requests on 1 Oct 2025 — gangs now send merchant-style requests, QR codes and payment links dressed as refunds/cashback. Receiving money never needs a PIN, QR scan or approval; approving pays them.',
    collect: 'request type (collect/QR/link), amount, UPI ID shown, claimed refund source, seller/buyer handle' },
  { key: 'fake_qr_sticker', label: 'Fake QR sticker over shop QR code',
    re: /(sticker|pasted|stuck).{0,40}(over|on).{0,30}(qr|upi)|(qr|upi).{0,40}(sticker|changed|replaced|different name)|scan.{0,30}shop qr.{0,50}(different|personal|unknown) name|payment (went|going) to.{0,40}(different|unknown|personal) (name|account).{0,40}qr/i,
    points: 35,
    advice: '⚠️ A sticker pasted over a shop QR sends customer money to the fraudster. Shopkeepers: check the QR daily and confirm the payee name matches your shop before handing over goods.',
    collect: 'shop location, name shown on scan, photo of QR/sticker, when first noticed, amounts diverted' },
  { key: 'sebi_institutional_impersonation', label: 'SEBI-intermediary impersonation / fake institutional trading account',
    re: /institutional (trading )?account|sebi[- ]registered.{0,50}(group|tips|trading|join)|(closed|private|vip) (whatsapp |telegram )?group.{0,60}(stock tips|trading|sebi|broker)|free stock tips.{0,60}(app|account|deposit|group)|transfer.{0,40}third[- ]party (bank )?account.{0,40}(trading|investment|stock)|ipo quota.{0,40}(guaranteed|allotment|deposit)/i,
    points: 45,
    advice: '\u26a0\ufe0f SEBI warned 23 Nov 2026 (PR 76/2026): closed social-media groups impersonate SEBI-registered intermediaries, give free tips, then push you to unauthorised platforms and third-party bank accounts. A real broker never takes trading money into a personal/third-party account. Check registration on sebi.gov.in yourself.',
    collect: 'group name/admin handle, claimed SEBI registration no., app name, third-party beneficiary account/UPI, tip screenshots' },
  { key: 'fake_temple_booking', label: 'Fake temple / darshan / room booking site + refund link',
    re: /(tirumala|tirupati|ttd|temple|darshan|vaishno devi|shirdi|sabarimala).{0,60}(room booking|booking|darshan ticket|seva).{0,60}(link|pay|refund|upi|whatsapp)|(room|darshan|temple) booking.{0,50}(refund link|pay now|upi id|whatsapp number)/i,
    points: 40,
    advice: '\u26a0\ufe0f Fake temple booking sites take room/darshan money, then send a "refund link" that drains more (Dec 2026 Tirumala case: Rs1.86 lakh). Book only on the official temple/trust site you type yourself; a refund never needs a link, QR or PIN.',
    collect: 'booking site domain, WhatsApp number, UPI ID, refund-link domain, amount + UTR' },
  { key: 'romance_gift_parcel', label: 'Romance / gift-parcel from abroad + customs fee',
    re: /(gift|parcel|package).{0,50}(london|uk|usa|dubai|abroad|foreign).{0,80}(customs|clearance|fee|pay|held)|sending you a (gift|parcel).{0,80}(customs|clearance fee)|customs officer.{0,60}(gift|parcel).{0,40}(fee|pay|clearance)|met (online|on facebook|on instagram).{0,80}(gift|parcel|customs)/i,
    points: 40,
    advice: '\u26a0\ufe0f A new online friend sending a "gift parcel from London" then a customs officer demanding clearance fee is a known fraud (Ahmedabad, 2 Dec 2026: Rs6.44 lakh). Real customs does not collect fees over WhatsApp/UPI to personal accounts. Stop paying.',
    collect: 'sender profile/handle, claimed country, customs caller number, fee amounts, beneficiary UPI/account' },
  { key: 'prepaid_task_escalation', label: 'Prepaid task / part-time job deposit escalation',
    re: /(like|review|rating) (videos|posts|hotels).{0,60}(earn|payment|commission)|prepaid task|task.{0,40}(deposit|recharge).{0,50}(earn|commission|withdraw|unlock)|part[- ]time job.{0,60}(deposit|prepaid|recharge|security fee)|complete (the )?task.{0,50}(deposit|pay).{0,40}(next|bigger|commission)/i,
    points: 40,
    advice: '\u26a0\ufe0f Small payments for liking videos/reviews, then "prepaid tasks" needing bigger and bigger deposits, is the task-scam ladder (MHA/NCRP). A real job never asks you to deposit to earn. Stop — the next deposit will be larger and withdrawal will be blocked.',
    collect: 'task platform/group, admin handle, deposit amounts + UTRs, promised commission, beneficiary accounts' },
  { key: 'deepfake_celebrity_investment', label: 'Deepfake celebrity/minister investment or free-money ad',
    re: /(finance minister|prime minister|chief minister|celebrity|industrialist|tv anchor|famous (actor|personality)).{0,80}(video|ad|announc).{0,80}(invest|free money|earn|platform|return|medicine)|government[- ]backed (investment )?platform|deepfake.{0,40}(invest|free money|ad)|video ad.{0,50}(free money|guaranteed return|invest)/i,
    points: 45,
    advice: '\u26a0\ufe0f I4C warned 27 Dec 2026: manipulated videos of public figures promise free money / government-backed investment. Ministers and celebrities do not sell investment schemes in ads. Leave the form/chat, check PIB/official sites typed by you, and never deposit to a manager who calls afterwards.',
    collect: 'person impersonated, ad platform + link, landing domain, manager number, first deposit demanded' },
  { key: 'ai_personalised_phishing', label: 'AI-personalised phishing (clean grammar, knows your details)',
    re: /(based on your|your recent|your job|your subscription|as a valued).{0,80}(verify|reset|confirm).{0,40}(account|password|payment|details)|verify your (bank )?account.{0,50}(urgent|immediately|within|link|click)|reset your password.{0,50}(urgent|immediately|link|click)/i,
    points: 40,
    advice: '\u26a0\ufe0f CERT-In (28 Dec 2026): AI phishing now reads cleanly and mentions your name, job or a service you use — correct grammar proves nothing, and urgency itself is the warning. Do nothing inside the message; verify through a separate trusted channel (official app / saved number) and never share OTP/PIN/password.',
    collect: 'sender, personal detail used to personalise, claimed service, link domain, urgency deadline' },
  { key: 'fake_new_year_event', label: 'Fake New Year party pass / resort / strangers-party booking',
    re: /(new year|new year\u2019s eve|dec 31|31st december).{0,80}(pass|ticket|party|vip|couple entry|resort|villa).{0,80}(half price|discount|upi|pay|only \d+ left|offer)|strangers'? party|singles party.{0,60}(registration|fee|life partner)|half[- ]price.{0,40}(vip|couple) (pass|entry)/i,
    points: 35,
    advice: '\u26a0\ufe0f Telangana/Karnataka police (Dec 2026): fake New Year VIP/couple passes, resort deals and AI-video singles/strangers parties take UPI advance, then vanish; photos shared for registration can be used for blackmail. Call the venue on its own site/Maps number and ask if the event and seller are real before paying.',
    collect: 'seller handle/page age, venue claimed, UPI payee name, pass price vs venue price, poster/video link' },
  { key: 'pension_life_certificate', label: 'Pension / Jeevan Pramaan life-certificate helper fraud',
    re: /(pension|jeevan pramaan|life certificate).{0,80}(will stop|stopped|update now|otp|fee|face scan|record|apk|pay)|(life certificate|pension).{0,40}(helper|agent).{0,60}(face|voice|record|otp)|record your (face|voice).{0,50}(pension|verification|app help)/i,
    points: 40,
    advice: '\u26a0\ufe0f No pension office calls to say pension will stop unless you share OTP/pay a fee, and strangers offering pension/app help have recorded faces/voices for AI impersonation (Telangana, Dec 2026). Give the life certificate only at the paying bank/post office or via jeevanpramaan.gov.in typed by you; never let a stranger film your face.',
    collect: 'caller number, claimed office/bank, PPO/Aadhaar asked, fee/OTP demanded, whether face/voice was recorded' },
  { key: 'new_year_greeting_apk', label: 'New Year greeting / e-card / gift APK or link',
    re: /(happy new year|new year greeting|new year e-?card|new year gift).{0,80}(\.apk|install|download (the )?app|tap to (see|open|claim)|link|claim your gift)|(\.apk).{0,40}(new year|greeting|e-?card)|install.{0,40}(see|view|open).{0,30}(greeting|card|wish)/i,
    points: 45,
    advice: '\u26a0\ufe0f Police warned 30-31 Dec 2026 (Suryapet, Dhanbad, Telangana): a real New Year wish is text/photo/video inside WhatsApp — it never needs an app. A file like "Happy New Year.apk" or a gift-claim link can steal OTPs/banking details, even if it looks like it came from a known contact (call the sender first). If installed: flight mode on, uninstall, call bank from another phone, then 1930.',
    collect: 'file name, sender number, link domain, permissions requested, whether sender account may be hijacked' },
  { key: 'fake_government_payout', label: 'Fake PM/government cash payout (e.g. Rs2,500 New Year claim)',
    re: /(prime minister|pm narendra|pm modi|government).{0,80}(giving|giving away|rs\.? ?2,?500|2500 rupees|free money|new year (gift|payout|bonus)).{0,80}(claim|link|register|every (citizen|resident)|all citizens)|claim.{0,40}(rs\.? ?2,?500|2500).{0,40}(new year|government|pm)/i,
    points: 45,
    advice: '\u26a0\ufe0f PIB Fact Check: there is no PM Rs2,500 New Year payout for every citizen — the forwarded claim is fake. Government money never arrives through a forwarded claim link asking bank details/OTP/fee. Check PIB/official *.gov.in typed by you; report the message on Chakshu and do not forward it.',
    collect: 'forward text, claim-link domain, details/fee asked, sender number/group' },
  { key: 'bank_incident_impersonation', label: 'Bank cyber-incident scare call (move money / share OTP to protect)',
    re: /(bank|axis|saraswat|jio payments).{0,60}(hacked|cyber (attack|incident|security)|data (leak|breach)|system breach).{0,100}(otp|pin|move|transfer|safe account|verify|screen)|(cyber security team|bank security).{0,80}(account (is )?(affected|compromised)|otp|move your money|safe account)|move (your )?money.{0,50}(safe account|protect).{0,50}(bank|hacked|incident)/i,
    points: 50,
    advice: '\u26a0\ufe0f Several banks reported cyber incidents in late Dec 2026 (Axis 27 Dec, Saraswat, Jio Payments vendor 30 Dec) — no bank/RBI has asked customers to move money or share OTP to "protect" an account. Hang up, open the official bank app yourself (or *.bank.in typed by you), check recent transactions, and call the number on your card if a debit is unknown. Then 1930.',
    collect: 'caller number, bank named, incident detail quoted, safe-account/UPI given, OTP/screen-share asked' },
  { key: 'fake_recovery_agent', label: 'Fake recovery agent / cyber-cell officer (second scam after a loss)',
    re: /(recover(y|ed)? (agent|department|team|officer)|fund recovery|money recovery (agent|service)|cyber (cell|crime) officer.{0,80}(recovered|frozen|release)|we (have )?recovered your (money|funds|amount)|your (money|amount|funds).{0,40}(recovered|frozen).{0,80}(pay|fee|charge|tax|deposit)|recover your (lost )?(money|funds).{0,80}(fee|upfront|%|processing|deposit)|release (your )?(frozen )?(money|funds).{0,60}(fee|charge|tax|pay first))/i,
    points: 50,
    advice: '\u26a0\ufe0f This is the second scam that follows the first. Nobody who really holds your money needs more money to release it: 1930, cybercrime.gov.in, your bank, police and the RBI Ombudsman (cms.rbi.org.in) are free, and RBI holds no individual accounts or recovery agents. Knowing your loss amount proves nothing — victim details are sold between gangs and scraped from public posts. Stop paying, preserve the chat, and report this contact on 1930/Chakshu as a new fraud.',
    collect: 'claimed agency/officer name, how they knew the loss amount, fee/tax demanded, beneficiary UPI/account, fake court/RBI document shown' },
  { key: 'fake_rbi_compensation_claim', label: 'Fake RBI Rs25,000 fraud-compensation claim agent/link',
    re: /(rbi|reserve bank).{0,80}(compensation|rs\.? ?25,?000|25000|85%).{0,100}(claim (here|now|link)|apply (here|now|through)|processing fee|agent|register|pay|otp|form link)|claim your (rbi )?(fraud )?compensation.{0,60}(link|fee|agent|apply|register)|compensation of (rs\.? ?25,?000|25000).{0,80}(claim|apply|fee|link)/i,
    points: 50,
    advice: '\u26a0\ufe0f The RBI compensation reported from 1 Jan 2027 (85% of net loss, capped Rs25,000, gross loss up to Rs50,000, once in a lifetime) is claimed through YOUR OWN BANK after reporting to the bank and 1930/cybercrime.gov.in within 5 calendar days — there is no RBI claim link, agent or processing fee, and RBI does not contact individuals to pay compensation. File the written dispute with your bank today and keep the acknowledgement; anyone charging to file it is scamming you again.',
    collect: 'claim-link domain, agent number/handle, fee demanded, bank details/OTP asked, fake RBI letter shown' },
  { key: 'sim_binding_verification', label: 'Fake SIM-binding / WhatsApp re-verification link or code',
    re: /((sim binding|sim check).{0,60}(verify|verification|link|code|otp|blocked|deactivat|will stop)|re-?verify (your )?sim|sim verification|whatsapp.{0,50}(sim|verify|verification).{0,60}(link|code|otp|will (stop|be blocked|be deactivated)|blocked)|telegram.{0,50}(sim|verify).{0,60}(link|code|otp|blocked)|verify your sim.{0,60}(link|click|code|otp)|(whatsapp|telegram|signal) will (stop|be blocked|be deactivated).{0,80}(verify|link|code|click|sim))/i,
    points: 45,
    advice: '\u26a0\ufe0f SIM binding is real from 1 Jan 2027, but existing WhatsApp/Telegram accounts move through a graded transition — no sudden switch-off, and the legitimate check appears only INSIDE the official app. Never verify through an SMS/forwarded link, never share the registration code/OTP, and never pay anyone to keep WhatsApp working. Keep your registered SIM in the phone; if a prompt appears, open the app yourself and follow Settings > Account guidance there.',
    collect: 'sender number, verification-link domain, code/OTP asked, app named, deadline/block threat quoted' },
  { key: 'ussd_call_forwarding', label: 'USSD call-forwarding trap (fake delivery agent asks you to dial a code)',
    re: /(\*21\*|\*61\*|\*67\*|dial.{0,30}(\*|#).{0,20}(code|number)|call forwarding.{0,60}(delivery|courier|parcel|activate|enable)|(delivery|courier) (agent|boy|executive).{0,80}(dial|code|forward)|forward your calls.{0,60}(delivery|parcel|confirm))/i,
    points: 50,
    advice: '\u26a0\ufe0f No delivery company needs you to dial a code to confirm a parcel. I4C and the TN Police Cyber Crime Wing warned about this play: a fake delivery agent gets you to dial a code beginning *21* (or *61*/*67*) followed by the fraudster\u2019s number, which switches on call forwarding on YOUR phone — bank verification calls and WhatsApp/Telegram authentication calls then land on the fraudster\u2019s handset. Never dial a code a caller gives you. If you already did: dial ##002# to cancel all forwarding, check with *#21#, change banking/messaging passwords, and call 1930 if money moved.',
    collect: 'caller number, exact code asked to dial, number inside the code, claimed courier/parcel, whether forwarding was activated' },
  { key: 'sim_box_recruitment', label: 'SIM-box / rented-SIM commission recruitment',
    re: /(sim ?box|signal box|sim cards?.{0,50}(rent|commission|per month|earn|bulk|in your name)|rent.{0,30}(your )?sim|commission.{0,60}(sim|opening (bank )?accounts?|transport.{0,30}(gadget|device|sim))|(earn|income).{0,60}(sim cards?|sim ?box)|keep.{0,30}(device|box).{0,50}(sim|commission|rent))/i,
    points: 50,
    advice: '\u26a0\ufe0f The TN Police Cyber Crime Wing dismantled 44 SIM boxes in two months (reported Dec 2026) — automated calling machines using Indian SIMs to route digital-arrest scam calls from abroad. Their advisory is explicit: do not be carried away by commission for opening bank accounts, operating SIM boxes, or transporting SIM boxes/gadgets. A SIM in your name used for scam calls makes you the accused the police reach first. Refuse, keep the recruiter\u2019s number/chat, and report it on Chakshu (sancharsaathi.gov.in); check SIMs issued in your name there too.',
    collect: 'recruiter number/handle, commission offered, number of SIMs/accounts asked, device/box description, pickup/drop location claimed' },
  { key: 'fake_housing_allotment', label: 'Fake government housing allotment (board flat/house for cash)',
    re: /((slum clearance|housing board|tnhb|tnuhdb|urban habitat).{0,80}(allotment|house|flat|plot).{0,80}(pay|advance|cash|agent|confirm|book)|(allotment|house|flat).{0,60}(slum clearance|housing board|government quota).{0,80}(pay|advance|agent|cash)|government (house|flat|housing) allotment.{0,80}(agent|advance|pay|cash|confirm your))/i,
    points: 45,
    advice: '\u26a0\ufe0f Chennai Central Crime Branch arrested a woman on 30 Dec 2026 for allegedly cheating about 100 people of over Rs3.21 crore by promising housing allotments under the Tamil Nadu Slum Clearance Board (reported 1 Jan 2027). Government housing is allotted through the board\u2019s own application/waitlist process — no agent, broker or "quota" contact can confirm a house for cash or UPI advance. Verify only at the board office or on a *.gov.in site typed by you, pay only against an official receipt/challan in the board\u2019s name, and never to a personal account.',
    collect: 'agent name/number, board/scheme claimed, amount demanded, receipt/allotment letter shown, beneficiary UPI/account' },
  { key: 'usdt_layering', label: 'Crypto / USDT conversion layering',
    re: /usdt|binance wallet|convert.*crypto|dollar.*convert.*transfer|crypto.*wallet address/i,
    points: 15,
    advice: '⚠️ Being asked to convert money to USDT/crypto is how gangs hide the money trail. Do not send it.',
    collect: 'wallet address, exchange name, claimed conversion rate' },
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
