# Netra 🕸️🪤 — Scam the Scammers

**TN Police Hackathon 2026 · Cyber Crime Wing · Theme 2 + Theme 3 unified**

> **Valai finds the fraud net. Thoon engages the gang. The officer decides.**

One app, one server, one shared identifier graph:

| Tab | Who | What |
|---|---|---|
| 🏠 **Public** | Common people, elders | Paste/forward a doubt message → 🔴/🟠/🟢 verdict in Tanglish + Tamil voice, rescue steps, golden-hour timer, 1930 |
| 👮 **Officer** | Cyber patrolling | NCRP CSV ingest / live feed demo → extraction → risk queue with reasons → triage → Section 79(3)(b) notice + evidence packet → awareness poster, predictive patrol, audit log |
| 🪤 **Thoon Honeypot** | Officer-approved AI | AI poses as an innocent victim (5 backstories), chats with simulated scammer personas, extracts UPI/bank/phone/links/identity live, police intelligence report |
| 🗺️ **Net Map** | Officer / judges | Animated fraud-net graph (domains + identifiers + honeypot cases), gang clusters, TN district heat |

## Why unified is stronger
- **Shared extraction** (`src/shared.js`): patrol indicators, honeypot identifiers and fake-internship fields join one profile graph.
- **Cross-links**: an identifier seen in patrol data *and* extracted by the honeypot is flagged ⚡ for officer verification.
- **Freeze list**: UPI/bank accounts collected by Thoon surface in the shared profile for freeze requests.
- Public forwards become patrol intelligence; patrol clusters become honeypot targets.

## Run
```bash
cd valai-thoon
npm start          # http://localhost:4175  (zero dependencies, Node >= 18)
npm test           # 24 tests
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
