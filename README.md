# Netra

**v5.3 — Give Netra the number, Netra calls.** Citizen submits a reported scammer number instead of calling back; officer approves; Netra calls as a victim persona and collects details. Demo simulation by default (no real call); Twilio/Exotel live connector gated by provider config + `NETRA_ALLOW_REAL_CALLS=1` + lawful authorisation.

**v5.2 — Fully English website UI.** All interface text, verdicts, trend advice
and poster text are in professional English. The Tamil voice option remains
available in the voice demo, labelled in English. (Scammer-facing honeypot
persona conversation is unchanged — it mirrors how victims actually speak.)

 🕸️🪤 — Scam the Scammers

**TN Police Hackathon 2026 · Cyber Crime Wing · Theme 2 + Theme 3 unified**

> **Valai finds the fraud net. Thoon engages the gang. The officer decides.**

One app, one server, one shared identifier graph:

| Tab | Who | What |
|---|---|---|
| 🏠 **Public** | Common people, elders | Paste/forward a doubt message → 🔴/🟠/🟢 verdict in Tanglish + Tamil voice, rescue steps, golden-hour timer, 1930 |
| 👮 **Officer** | Cyber patrolling | NCRP CSV ingest / live feed demo → extraction → risk queue with reasons → triage → Section 79(3)(b) notice + evidence packet → awareness poster, predictive patrol, audit log |
| 🪤 **Thoon Honeypot** | Officer-approved AI | AI poses as an innocent victim (5 backstories), chats with simulated scammer personas, extracts UPI/bank/phone/links/identity live, police intelligence report |
| 🗺️ **Net Map** | Officer / judges | Animated fraud-net graph (domains + identifiers + honeypot cases), gang clusters, TN district heat |


> **v5.1 UI:** clean professional institutional theme — ivory paper, deep navy ink, brass accent; no gradients/glass. All tabs and features unchanged, layout simplified with underline tabs, white cards and calmer animations.

## Why unified is stronger
- **Shared extraction** (`src/shared.js`): patrol indicators, honeypot identifiers and fake-internship fields join one profile graph.
- **Cross-links**: an identifier seen in patrol data *and* extracted by the honeypot is flagged ⚡ for officer verification.
- **Freeze list**: UPI/bank accounts collected by Thoon surface in the shared profile for freeze requests.
- Public forwards become patrol intelligence; patrol clusters become honeypot targets.

## Run
```bash
cd valai-thoon
npm start          # http://localhost:4175  (zero dependencies, Node >= 18)
npm test           # 44 tests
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
- Real public threat feeds (OpenPhish live; URLhaus/PhishTank with free keys), each indicator labelled with source + fetched date.
- Synthetic data is used **only** as a clearly labelled NCRP complaint wrapper around real indicators, and for simulated scammer personas.
- District heat is a demo mapping until a real NCRP district field is supplied.
- Malicious URLs are **never visited** (passive DNS/metadata only). No real suspect is contacted — honeypot demo uses simulated scammers / test accounts only.

## Safety guardrails
- AI never sends money, OTP, password, PIN or credentials — hard gate after LLM output, officer takeover messages are safety-checked too.
- Officer approves before engagement; pause/resume/takeover anytime; append-only audit log.
- Behaviour/infrastructure profiling only — never face, caste, religion or protected traits.
- Shared indicator = investigative lead, not proof. Human officer confirms before any enforcement.

## API (single server)
`GET /api/health` · `GET /api/engine` · `POST /api/extract` (shared) · `GET /api/profile` (shared graph)
Valai: `GET /api/demo|state` · `POST /api/ingest|rescue|triage` · `GET /api/notice|evidence|poster|export.csv|audit`
Thoon: `GET /api/personas` · `GET|POST /api/cases` · `POST /api/cases/:id/approve|pause|resume|takeover|step|report`

## Structure
```
server.js            unified server (PORT env, default 4175)
src/shared.js        shared extraction + suspect profile graph
src/valai/           patrol pipeline (extract/feeds/score/cluster/notice/data)
src/thoon/           honeypot (core/agent/internship)
public/              premium tabbed UI (aurora glass, Tamil-first public mode)
data/feeds-cache.json  dated real OpenPhish snapshot (offline fallback)
eval/scenarios.json  honeypot eval scenarios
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
