# Real vs not-yet-connected (free only)

## Working with real data today
- **Check a link:** live OpenPhish cross-check (300 indicators), scam-pattern rules, identifier extraction, DNS + RDAP domain age/registrar. Links are never opened.
- **Officer feed:** published OpenPhish indicators only, with source and fetch time. No invented complaints, amounts, districts, payment IDs or gang links.
- **Report a number:** real officer queue with validation, rate limit, status timeline, extracted identifiers and police report with SHA-256.
- **Incoming cases:** citizen forwards in the officer workspace; WhatsApp Cloud API and Telegram connectors are built for connected accounts.
- **AI engagement:** Gemini engine when `GEMINI_API_KEY` is set on the host; otherwise tactic-aware template persona. Officer approval is required before any reply is sent; the agent never shares OTP/money/documents (hard safety gate) and only collects identifiers the suspect volunteers.
- **Network trace:** built only from suspect-volunteered identifiers, officer uploads and published feeds — a shared identifier is a lead for officer verification, not proof of identity.

## Honestly not connected yet
- WhatsApp needs a Meta test/business number, token and phone-number ID.
- Telegram needs a BotFather bot token.
- Voice calls need a Twilio or Exotel account, `NETRA_ALLOW_REAL_CALLS=1`, officer approval and lawful authorisation. Until then reports queue and no call is placed or claimed.
- URLhaus and PhishTank need their free keys; OpenPhish needs none.

No paid service is required to start. Provider usage limits and lawful-authorisation requirements still apply.
