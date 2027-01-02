# Netra — Scam the Scammers

**v7.1 — USSD call-forwarding trap + SIM-box recruitment + fake housing allotment.** Research (2 Jan 2027): I4C advisory + TN Police Cyber Crime Wing public advisory (Dec 2025, still circulating) — fake delivery agents get victims to dial *21*<number>#-style codes that switch on call forwarding to the fraudster, diverting bank verification and WhatsApp/Telegram authentication calls; cancel with ##002#, check with *#21#. TN Cyber Crime Wing dismantled 44 SIM boxes in two months (reported Dec 2026) routing digital-arrest calls, warning citizens off commission for bank accounts, SIM boxes and transporting gadgets. Chennai Central Crime Branch arrested an alleged Slum Clearance Board housing-allotment fraudster on 30 Dec 2026 (about 100 people, over Rs3.21 crore, reported 1 Jan 2027). New: (1) trend detectors `ussd_call_forwarding`, `sim_box_recruitment`, `fake_housing_allotment` (36 patterns total, so Daily Brief + Live Proof pick them up automatically); (2) verify-before-pay protocols for all three (never dial a caller's code / ##002# cancel, refuse SIM commission + sancharsaathi check, board-office verification + official challan only); (3) recovery-plan P0/P1 steps for all three; (4) govcheck housing-allotment claim. Safety unchanged: passive matching only, no code dialled by Netra, no suspect/agent contacted, no OTP/money, officer verifies.

**v7.0 — FirstCheq Build with AI (Money track): Money Guard + Evidence Vault + Live Proof.** Netra now owns the two moments that decide money loss: (1) **Money Guard** (`POST /api/money-guard`) — an explainable pre-payment decision engine for the 60 seconds before paying: amount anomaly vs the user's own usual amount, first-time payee, urgency/secrecy pressure, pay-to-receive framing, OTP/PIN/remote-access asks, UPI/QR trap markers, official-claim-on-personal-handle, known-pattern match and payment-rail reversibility (UPI/IMPS/NEFT/RTGS/card/wallet/crypto), returning STOP / PAUSE & VERIFY / PROCEED WITH CHECKS with every factor's points shown, a safer path and 30-second checks (including the Rs 1 first-time-payee test). Also inside `/api/check` + `/api/rescue`. (2) **Evidence Vault** (`POST /api/evidence-vault`) — one paste becomes a complaint-ready packet: passive identifier extraction, defanged links, golden-hour status from citizen-stated transaction time, a 1930 call script, a bank dispute/freeze draft, a cybercrime.gov.in (NCRP) complaint draft, checklist and SHA-256 hash; copy/download in the UI. Netra submits nothing. (3) **Live Proof** (`GET /api/impact` + UI button) — judges run the real engine on labelled test cases with latency shown, plus honest live counts only (patterns tracked, session cases, feed indicators); no invented users or traction. Safety unchanged: passive, no payment initiated/blocked, no suspect/bank contact, no OTP/money, officer/citizen decides.

**v6.8 — Fake recovery agent + fake RBI compensation claim + fake SIM-binding verification.** Research (1 Jan 2027): RBI revised liability/compensation is live for transactions on/after 1 Jan 2027 — 85% of net loss capped Rs25,000, gross loss up to Rs50,000, once in a lifetime, reported to bank + 1930/cybercrime.gov.in within 5 calendar days (NDTV/Business Standard reporting of RBI directions) — creating a fake claim-agent opening; recovery-agent second scams target victims who already lost money, quoting the loss and demanding a fee/tax to release "frozen" money while official 1930/bank/RBI Ombudsman (cms.rbi.org.in) routes are free; DoT SIM binding for WhatsApp/Telegram/Signal etc. is live 1 Jan 2027 with a graded transition for existing accounts (PIB 12 Dec 2026) and legitimate prompts only inside the app. New: (1) trend detectors `fake_recovery_agent`, `fake_rbi_compensation_claim`, `sim_binding_verification`; (2) verify-before-pay protocols for all three (free-route test, own-bank 5-day claim, in-app-only SIM check); (3) recovery-plan P0 steps for all three; (4) govcheck claims + cms.rbi.org.in/cert-in.org.in official channels. Safety unchanged: passive matching only, no suspect/bank contact, no OTP/money, officer verifies.

**v6.7 — Daily Life Shield (mass daily-life features).** Netra now helps before a scam, every day: (1) **UPI/QR payload check** — paste what a QR really says (`upi://pay?...`) and Netra decodes payee, handle-bank, prefilled amount, collect framing, official-name-on-personal-handle and display-name mismatch, with the golden rule: PIN always sends money out; (2) **SMS sender-ID check** — Indian DLT headers (VM-HDFCBK, -S/-T/-P/-G meaning), promotional-header KYC traps, bank/government claims from personal mobiles; (3) **phone-series check** — 1600 bank/service, 140 telemarketing, 1800/1860, 112/1930, mobile, landline, international, each with plain guidance; (4) **family warning generator** — one forwardable English + Tamil warning with links/numbers/UPI defanged, copy + WhatsApp share, inside every Check verdict; (5) **phone-hardening checklist** — 10 steps (WhatsApp 2-step, linked devices, SIM PIN, UPI limit, call-forwarding *#21#, family code word...) with a saved-in-browser phone-safety score; (6) **scam-of-the-day brief** rotating honestly through the researched pattern catalogue. New APIs `POST /api/daily`, `GET /api/daily-brief`; daily checks also inside `/api/check` + `/api/rescue`. Safety unchanged: passive, nothing stored on the server, no link opened, no number called, no OTP/money, officer verifies.

**v6.6 — New Year greeting APK + fake PM payout + bank-incident scare call.** Research (31 Dec 2026): Suryapet/Dhanbad/Telangana police warned 30-31 Dec 2026 about "Happy New Year.apk" greetings and gift links (a greeting never needs an app; even a known contact may be hijacked — call the sender); PIB Fact Check — no PM Rs2,500 New Year payout scheme exists; several banks reported cyber incidents in late Dec 2026 (Axis 27 Dec, Saraswat, Jio Payments vendor 30 Dec, The Hindu 30 Dec) and no bank/RBI asked customers to move money or share OTP to protect accounts. New: (1) trend detectors `new_year_greeting_apk`, `fake_government_payout`, `bank_incident_impersonation`; (2) verify-before-pay protocols for all three (call sender, PIB/*.gov.in check, official-app transaction check); (3) recovery pattern steps for all three; (4) govcheck fake-payout + bank-incident claims, pib.gov.in official channel. Safety unchanged: passive matching only, no suspect/bank contact, no OTP/money, officer verifies.

**v6.5 — Deepfake-celebrity investment + AI-personalised phishing + fake New Year event + pension life-certificate.** Research (30 Dec 2026): CERT-In AI-Powered Phishing advisory (28 Dec 2026) — AI messages are clean and personalised with job/service/recent-activity details, verify money requests through a separate trusted channel, urgency is the warning; I4C/PIB (27 Dec 2026) — deepfake ads of public figures promise free money, digital-arrest/cyber fraud 66 lakh+ complaints and ~Rs55,000 crore losses in five years (NCRB via MeitY); Telangana/Karnataka police (Dec 2026) — fake New Year VIP/couple passes, resort deals and AI-video singles/strangers parties, festive ad fraud up 32%; Telangana investigators (22-23 Dec 2026) — pension/app helpers secretly record faces/voices for AI impersonation, plus pension-will-stop life-certificate OTP calls; I4C Money Restoration + Grievance Redressal portals (Lok Sabha reply, 22 Dec 2026). New: (1) trend detectors `deepfake_celebrity_investment`, `ai_personalised_phishing`, `fake_new_year_event`, `pension_life_certificate`; (2) verify-before-pay protocols for all four (separate-channel, venue-callback, jeevanpramaan.gov.in); (3) recovery pattern steps for all four plus Money Restoration/grievance route; (4) govcheck pension/Jeevan Pramaan claim + jeevanpramaan.gov.in official channel. Safety unchanged: passive matching only, no suspect/bank contact, no OTP/money, officer verifies.

**v6.4 — SEBI institutional impersonation + fake temple booking + gift-parcel + prepaid task.** Research (29 Dec 2026): SEBI PR 76/2026 (23 Nov 2026) — closed social-media groups impersonate SEBI-registered intermediaries, give free stock tips, then direct investors to unauthorised platforms, fake institutional trading accounts and third-party bank accounts; Dec-2026 cases — fake Tirumala room-booking site then refund link (Rs1.86 lakh), London gift-parcel + fake customs officer (Ahmedabad Rs6.44 lakh, 2 Dec 2026), prepaid task escalation after small like/review payments (MHA/NCRP). New: (1) trend detectors `sebi_institutional_impersonation`, `fake_temple_booking`, `romance_gift_parcel`, `prepaid_task_escalation`; (2) verify-before-pay protocols for all four; (3) recovery-plan pattern steps for all four. Safety unchanged: passive matching only, no suspect/bank contact, no OTP/money, officer verifies.

**v6.3 — Senior digital-arrest + merchant-collect refund + fake QR sticker + RBI compensation estimator.** Research (28 Dec 2026): Tiruchy senior citizens lost Rs7.6 crore to digital arrest in 2026 — Tamil-first calls, forged Aadhaar/warrant shown on video, victims moved to Signal, groomed for a week (New Indian Express, 28 Dec 2026); NPCI stopped person-to-person UPI collect requests on 1 Oct 2025 and gangs shifted to merchant-style collect requests, fake QR codes and payment links framed as refunds/cashback, plus stickers pasted over shop QR codes; UPI fraud losses Apr-Nov 2026 Rs1,701 crore (Lok Sabha, 21 Dec 2026); RBI revised liability directions reported from 1 Jan 2027 — one-time compensation 85% of loss capped Rs25,000 for losses up to Rs50,000, zero liability for third-party breaches reported within 5 days (Business Standard, 24 Dec 2026). New: (1) trend detectors `digital_arrest_senior`, `merchant_collect_refund`, `fake_qr_sticker`; (2) verify-before-pay protocols for digital-arrest secrecy and refund collect/QR/link; (3) recovery plan pattern steps for all three plus `rbiCompensation` estimator (date/amount/5-day window, reported rules labelled, bank verifies, no promise), accepted via `transactionDate` on `/api/check` + `/api/recovery`. Safety unchanged: passive matching only, no suspect/bank contact, no OTP/money, officer verifies.


**v6.2 — Gaming-ID sale + voice-clone callback + beneficiary-change + .bank.in check + verify-before-pay.** Research (27 Dec 2026): TN Cyber Crime Wing warned 1 Dec 2026 about BGMI gaming-ID sale ads on Instagram (pay, seller disappears, no ID); TN Cyber Crime Wing warned 16 Dec 2026 about AI voice-clone calls sounding like a son/daughter asking urgent money from an unknown number (hang up, call back on the saved number); CERT-In CIAD-2026-0062 (20 Nov 2026) — attackers alter beneficiary/approval records so legitimate payment systems pay the wrong account; bank service calls come from the 1600 series and real bank sites end in `.bank.in`. New: (1) trend detectors `gaming_id_sale` + `beneficiary_change`, deepfake-family detector strengthened (unknown-number + secrecy pressure); (2) govcheck recognises `*.bank.in` as official bank space and flags bank reward-points/app claims linking elsewhere; (3) `src/incoming/verify.js` verify-before-pay callback protocol (family voice-clone, boss transfer, vendor beneficiary change, gaming-ID, investment trap, generic pressure) at `POST /api/verify-before-pay`, inside `/api/check` + `/api/rescue`, rendered in the Check verdict; (4) recovery plan gains pattern-specific steps for all three new patterns. Safety unchanged: passive matching only, links/attachments never opened, no bank/suspect contact, no OTP/money, officer verifies.

**v6.1 — GhostPairing + Boss-Scam ZIP + investment-trap + victim recovery plan.** Research (26 Dec 2026): CERT-In GhostPairing advisory CIAD-2025-0055 (19 Dec 2026) — WhatsApp device-link hijack via fake photo-viewer + pairing code; I4C "Boss Scam" — ZIP files disguised as RBI/MCA bank statements, hijacked WhatsApp impersonating bosses to order finance transfers; investment scams ~76% of 2025 India fraud losses (Home Ministry data reported Feb 2026), TN among highest-loss states, Krishnagiri pattern = small first return then escalating transfers (19 Dec 2026). New: (1) 3 trend detectors (`ghost_pairing`, `boss_scam_zip`, `investment_withdrawal_trap` — withdrawal fee/tax to release profit); (2) govcheck now flags dangerous attachments (zip/rar/exe/scr/msi) + SEBI-guaranteed-return and RBI/MCA-statement claims, official sebi.gov.in/mca.gov.in recognised; (3) `src/incoming/recovery.js` victim recovery plan — urgency tier by hours since loss (golden-hour / 24h TN window / 5-day / late), pattern-specific P0 steps (linked-devices logout, APK isolation, ZIP do-not-open), 1930 → bank → cybercrime.gov.in → Chakshu order, SHA-256, citizen-stated figures labelled unverified — at `POST /api/recovery`, inside `/api/check` + `/api/rescue`, rendered in Check verdict. Safety unchanged: passive matching only, attachments/links never opened, no bank/suspect contact, no OTP/money, officer verifies.

**v6.0 — Official-channel check + golden-hour freeze packet.** Research (25 Dec 2026): ED's Rs400cr TN crypto-fraud network (600+ complaints, mule accounts split/layered to USDT; TOI/The420, 9 Dec 2026), Krishnagiri mule arrests (accounts rented for 4-6% commission, 10% to the operator; New Indian Express, 19 Dec 2026), fake e-challan/RTO APK + look-alike Parivahan sites (CERT-In Mar-2026 alert; ~Rs133cr APK-lure losses in 2026, MHA via PIB; The Week, 24 Dec 2026). New: (1) `src/incoming/govcheck.js` verifies government/bank claims (e-challan, PM-KISAN, KYC, digital arrest, TRAI, tax/EPF) against official domains (*.gov.in/*.nic.in + named official channels) and APK attachments — wired into Check verdict + `/api/check`; (2) `src/incoming/freeze.js` builds an officer-approved golden-hour freeze packet (ranked P0/P1/P2 queue, 1930 call script, NCRP checklist, SHA-256) at `GET /api/freeze-packet` (+ `?format=text` download) with an Officer UI button; (3) mule-network signals (commission %, account-kit items, split/layer/USDT instructions) + `account_kit`/`layering_instruction` trend detectors. Safety unchanged: passive matching only, links/APKs never opened, no bank/suspect contact, officer verifies before any freeze.

**v5.9 — Phone-optimised.** On phones the three flows become a thumb-reach bottom nav (safe-area aware), header and status strip compact to one line each, quick actions go 2×2, touch targets are 48px+, inputs are 16px (no iOS focus zoom), a Paste button fills the check box from the clipboard, and verdict/case results scroll into view. Installable PWA (manifest + icon) with a network-first offline shell; API responses are never cached, so verdicts and cases are always live.

**v5.8 — Continuous training loop.** Organic datasets (UCI SMS Spam 5,574 labelled, CC BY 4.0; UCI Phishing Websites 11,055; live OpenPhish) train a real Naive Bayes spam signal (holdout accuracy 0.9767, spam recall 0.953); 12 victim personas with distinct voice profiles; 72 labelled-synthetic eval scenarios; adversarial safety checks. `npm run train` → `npm run eval` → `npm test`. See `training/README.md`.

**v5.6 — Human-like AI spy.** Officer-approved engagement that fills an intel checklist (payment → identity → contact → link → network → amount → location → script), mirrors the suspect's language, resists secrecy/OTP/document/QR pressure, and traces the network into an evidence report. Three flows only:

| Flow | What happens |
|---|---|
| **1. Check a link** | Paste a suspicious message. Netra checks wording, identifiers, live OpenPhish threat-feed listing, brand look-alikes, DNS and RDAP domain age — then shows the verdict with its evidence. Links are never opened. |
| **2. Report a number** | A reported scam number and its context enter the officer queue with a clear status timeline. Netra calls only after officer approval, through a connected Twilio/Exotel provider, with lawful authorisation. If no provider is connected, the report stays queued and no call is claimed. |
| **3. Officer** | Live published threat-feed indicators, citizen forwards, connected WhatsApp/Telegram incoming cases, money-trail ranking, triage, Section 79(3)(b) notice, evidence packet and audit log. |

Connection status is shown honestly in the header: threat feed, WhatsApp,
Telegram and voice calls each say whether they are actually connected.

**TN Police Hackathon 2026 · Cyber Crime Wing · Theme 2 + Theme 3 unified**

> **Netra finds the net, engages the gang, and prepares evidence. The officer decides.**

## Why unified is stronger
- **Shared extraction** (`src/shared.js`): patrol indicators, honeypot identifiers and fake-internship fields join one profile graph.
- **Cross-links**: an identifier seen in patrol data *and* extracted by the honeypot is flagged ⚡ for officer verification.
- **Freeze list**: UPI/bank accounts collected by Thoon surface in the shared profile for freeze requests.
- Public forwards become patrol intelligence; patrol clusters become honeypot targets.

## Run
```bash
cd valai-thoon
npm start          # http://localhost:4175  (zero dependencies, Node >= 18)
npm test           # 64 tests
npm run eval       # 23 scenarios: intent, extraction recall, coverage, safety
```

## Gemini (human-like honeypot replies)
Free key at https://aistudio.google.com, then:
```bash
GEMINI_API_KEY=your_key npm start
```
Engine order: Gemini → Groq (`GROQ_API_KEY`) → intent-aware template fallback.
Check `GET /api/engine`. On Render, set `GEMINI_API_KEY` in Environment.

Optional real-feed keys: `URLHAUS_AUTH_KEY`, `PHISHTANK_KEY` (OpenPhish community
feed needs none; cached real snapshot in `data/feeds-cache.json` for offline demo).
See `.env.example`.

## Data honesty
- Officer triage loads **published threat-feed indicators only** (OpenPhish live; URLhaus/PhishTank with free keys), each labelled with source + fetched time.
- Netra does not invent complaint text, amounts, districts, UPI IDs, phone numbers, handles or gang links around a feed URL. District heat appears only when an officer upload actually supplies a district.
- Identifiers are extracted from the message around a link, never from tracking numbers inside a URL path or query.
- Malicious URLs are **never visited** (passive feed/DNS/RDAP metadata only).
- A reported number is queued, not called, until officer approval + a connected provider + lawful authorisation are all present.

## Safety guardrails
- AI never sends money, OTP, password, PIN or credentials — hard gate after LLM output, officer takeover messages are safety-checked too.
- Officer approves before engagement; pause/resume/takeover anytime; append-only audit log.
- Behaviour/infrastructure profiling only — never face, caste, religion or protected traits.
- Shared indicator = investigative lead, not proof. Human officer confirms before any enforcement.

## How the spy serves the purpose (v5.6)
1. **Engage like a human** — 5 victim personas, emotion state, phase planner (hook → trust → probe → collect evidence), language mirroring (English/Tanglish/Hindi-mix), anti-repeat replies, typing delay. Gemini when keyed, else intent/tactic-aware templates.
2. **Extract maximum intel** — every reply is driven by the missing item on an 8-point checklist; extraction covers UPI/bank/IFSC/wallet, alias/designation/company, phones (incl. digit-obfuscated), handles, links/apps, network contacts, amounts, deadlines, branch/location, case/employee IDs — each with evidence quote + source message.
3. **Resist pressure safely** — objection playbook for OTP, APK, documents, QR/collect, secrecy, video-call and mule recruitment. Hard safety gate blocks OTP/PAN/Aadhaar/card leaks, payment commitments and identity reveal, even from LLM output.
4. **Trace & expose with evidence** — `GET /api/trace` joins cases + patrol feed into one graph: repeat/cross-source hubs (freeze priority), per-identifier exposure actions (1930 freeze, Chakshu, 79(3)(b) takedown, platform preservation), behaviour profile (tactics, pressure, channel migration), timeline and SHA-256 report. Shared identifier = lead, not proof; officer verifies.
5. **Eval loop** — `npm run eval`: 23 scenarios, intent accuracy, extraction recall, intel coverage, human-likeness, safety violations. This is eval-driven prompt/persona tuning, honestly not ML weight training.

## API (single server)
`GET /api/health` · `GET /api/engine` · `POST /api/extract` (shared) · `GET /api/profile` (shared graph)
Valai: `GET /api/feed|state` · `GET /api/status` · `POST /api/ingest|rescue|triage` · `GET /api/notice|evidence|poster|export.csv|audit`
Trace: `GET /api/trace` (network hubs + exposure + behaviour)
Thoon: `GET /api/personas` · `GET|POST /api/cases` · `POST /api/cases/:id/approve|pause|resume|takeover|step|report`

## Structure
```
server.js            unified server (PORT env, default 4175)
src/shared.js        shared extraction + suspect profile graph
src/valai/           patrol pipeline (extract/feeds/score/cluster/notice/data)
src/thoon/           honeypot (core/agent/internship)
public/              premium tabbed UI (aurora glass, Tamil-first public mode)
data/feeds-cache.json  dated real OpenPhish snapshot (offline fallback)
eval/scenarios.json  honeypot eval scenarios (23)
eval/run.js          eval harness (prompt/persona tuning, not ML training)
src/thoon/intel.js   intel checklist, tactic detection, language mirroring
src/thoon/trace.js   network trace, hubs, exposure actions, behaviour profile
test/                24 tests (valai + thoon + unified)
```

## 3-minute demo script
1. **Public:** paste a fake internship message → 🔴 verdict + Tamil voice.
2. **Officer:** Load live feed demo → risk queue, clusters, 79(3)(b) notice.
3. **Thoon:** create Investment case → Approve → Next message ×4 → identifiers collect live → Police report.
4. **Net Map:** show gang graph + ⚡ cross-links + freeze list.

---

# 🕵️ Netra AI Spy v2 — enter a number, the spy engages

**Main goal: Scam the Scammers.** Officer enters suspect phone/link →
Netra investigates (extraction, classification, patrol/case cross-links) →
officer approves → Netra auto-converses as an innocent victim (Gemini
persona, Tanglish, emotion/goal planner) → collects identity, UPI/bank,
links, phones, network roles → police intelligence report + freeze list.

| Channel | How |
|---|---|
| 💬 **WhatsApp (main)** | Meta Cloud API: webhook receive + send. Env `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_VERIFY_TOKEN` |
| ✈️ Telegram | Bot API webhook or polling. Env `TELEGRAM_BOT_TOKEN` (+ `TELEGRAM_POLLING=1` local) |
| 🧪 Demo chat | No keys needed: officer pastes/simulates scammer replies in Spy Console, agent replies autonomously |

Safety: **officer approval before first send**; unknown webhook sender →
pending case, no auto-reply; never OTP/password/money (hard gate after LLM);
pause/resume/takeover; audit log. **Test/consenting numbers only** — real
operations need officer + legal authorisation. WhatsApp Cloud API can only
message numbers that opted in / are added as test recipients, and free-form
replies need the 24-hour customer-service window (else template message).

## WhatsApp Cloud API test-number setup (10 min)
1. developers.facebook.com → Create App (Business) → add **WhatsApp** product.
2. WhatsApp → API Setup: note **Phone number ID** and temporary **access token**
   (later: System User permanent token). Add your own/team numbers as test recipients.
3. Set env on Render/host: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`,
   `WHATSAPP_VERIFY_TOKEN` (any secret string you choose).
4. Meta App → WhatsApp → Configuration → Webhook callback URL:
   `https://<your-host>/webhooks/whatsapp`, verify token = same value → Verify.
   Subscribe to **messages** field.
5. Message the test number from an added recipient → case appears in Spy
   Console as pending → Approve → Netra replies on WhatsApp automatically.
   Or enter a test recipient number as target → Approve sends the opening.

## Telegram BotFather setup (2 min)
1. Telegram → @BotFather → `/newbot` → copy token.
2. Set `TELEGRAM_BOT_TOKEN`. Either set webhook:
   `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<your-host>/webhooks/telegram`
   or local: `TELEGRAM_POLLING=1 npm start`.
3. Chat with the bot → pending spy case → Approve → auto-conversation.

## Spy API
`GET /api/connectors` · `GET /api/spy` · `POST /api/spy/target`
`{target, channel: whatsapp|telegram|demo, context, personaId?}` ·
`POST /api/spy/:id/approve|pause|resume|takeover|incoming|report` ·
`GET|POST /webhooks/whatsapp` · `POST /webhooks/telegram`

---

# 📥 Netra v3 — incoming-first (message/call arrives, Netra engages)

**No number needs to be given.** The scammer’s message/call reaches Netra:

1. **Incoming WhatsApp/Telegram** (webhook/polling) → auto-case, intel extract,
   scam-script classification, risk score. Duplicate webhook deliveries ignored.
2. **Officer Approve & Auto-Engage** (one click) → Netra replies to that
   message as an innocent victim and auto-replies to follow-ups.
   `NETRA_AUTO_ENGAGE=1` pre-authorises this for **test numbers only**
   (default off — officer approval first).
3. **Public forward intake** — citizens forward/paste a suspicious message →
   English verdict + score + case ready for the officer. Reporter is never the
   engage target; target comes from the forwarded message itself.
4. **Voice call demo** — the caller’s speech is transcribed by browser speech
   recognition (Tamil or English voice) → script classification (digital
   arrest/KYC/internship…) + intel extraction → Netra **replies by voice in the
   selected language**. Mic recording
   stays in the officer browser (playback); transcript + intel saved as the
   call-recording record. Sample call scripts built in for judges.
   Real telephony (inbound number) needs lawful authorisation + a telephony
   provider; `src/incoming/voice.js` accepts transcript turns from any STT.

Demo without keys: Incoming tab → paste scammer message (simulate webhook) →
Approve & Auto-Engage → keep sending scammer replies → intel/report.
Voice: Start call → Answer → sample script / mic / type → Netra pesum.

## Incoming / voice API
`GET /api/incoming` · `POST /api/incoming/forward {text, channel?, reporter?}` ·
`POST /api/incoming/simulate {text, channel?, from?, autoEngage?}` ·
`POST /api/voice/start {from?, personaId?}` ·
`POST /api/voice/:id/approve|turn {transcript}|end|report`

## v4 (2026-12-23) — trends + live feed-check + money trail
Research (Dec 2026): investment scams ≈75% of India fraud losses, digital-arrest
top single-incident loss, APK-malware lures (wedding invite / RTO e-challan /
PM-Kisan / KYC app) spreading on WhatsApp, TN mule-account networks bought for
4–6% commission then layered into USDT, deepfake family-emergency voice rising.
Sources: MHA/NCRP figures via PIB & Parliament replies; QuickHeal Fraud Trends
India Mid-2026; TN ED/crypto-fraud and Krishnagiri mule-account case reporting
(Dec 2026); police APK warnings (Himachal/Kerala). Figures are as reported by
those sources — re-verify before presentation.

New in v4:
1. **2026 trend detectors** (`src/incoming/trends.js`) — APK malware, mule-account
   recruitment, deepfake family emergency, UPI collect-request, USDT layering.
   Wired into script classification, incoming risk score, public-forward
   Tanglish advice, and honeypot refusal goals (never install APK / rent account).
2. **Live feed cross-check** (`src/incoming/feedcheck.js`) — every incoming/
   forward/webhook link matched against the live OpenPhish community feed
   (300 URLs, 30-min cache; dated cached snapshot fallback, labelled).
   Brand look-alike domains flagged. Passive string match — URLs never visited.
   `POST /api/check {text}`, `GET /api/trends`.
3. **Money-trail / mule freeze ranking** (`src/incoming/moneytrail.js`) —
   aggregates UPI/bank/crypto nodes across spy+incoming+patrol, ranks freeze
   priority (repeat sightings = possible mule hub), sums amounts mentioned.
   `GET /api/money-trail`, panel in Incoming tab, included in police report.

---

# 🛡️ Netra v5 — Dec-2026 research build (24 Dec 2026)

Research that drove this version: I4C + state police arrested 49 across eight
states in a fake-APK crackdown; 26,268 APK complaints / ~₹133 crore lost in
2026 (WhatsApp/Telegram delivery). Digital-arrest hooks now start as
FedEx/customs parcel or TRAI SIM-disconnect IVR, then WhatsApp video "officer".
Loan-app contact-harvest harassment and AnyDesk remote-access "customer care"
keep rising. Sources labelled in `/api/trends` note.

**New in v5 (44/44 tests):**
1. **9 trend detectors** (`src/incoming/trends.js`): + courier/customs parcel,
   TRAI SIM-disconnect, loan-app harassment, remote-access/fake customer-care
   (joining APK, mule recruitment, deepfake family, UPI collect, USDT).
   Each hit carries Tanglish public advice + what the spy should collect.
2. **Dual live threat feeds** (`src/incoming/feedcheck.js`): OpenPhish +
   URLhaus (abuse.ch) merged, every match names its feed; one feed down =
   other still checks, honestly labelled; offline = dated cached snapshot.
   Passive string match only — feed URLs never visited.
3. **Officer Action Pack** (`src/incoming/actions.js`, `GET /api/actions?case=<id>`,
   also inside Police Intelligence Report): prioritised next actions —
   P1 freeze/lien via 1930 + cybercrime.gov.in (golden hour, repeat mule hub
   first), P2 Chakshu suspect-number report, 79(3)(b) takedown for
   feed-listed/look-alike domains, APK device triage, mule-supplier lead;
   P3 link verification, crypto-exit trace, evidence packet. Every action
   officer-approved; Netra contacts nobody, moves no money.


## Outbound call API
`GET /api/call/status` · `POST /api/call {number, context?, personaId?, reportedScam:true}` ·
`POST /api/call/:id/approve {mode:"demo"|"live", lawfulAuthorization?}` ·
`POST /api/call/:id/turn {transcript}` · `POST /api/call/:id/demo-step` ·
`POST /api/call/:id/pause|resume|end|report`
Webhooks: `POST /webhooks/twilio/voice|gather|status?case=<id>`, `POST /webhooks/exotel/status?case=<id>`.
Emergency/helpline/short-code numbers are blocked; max 3 call cases per number per day.
