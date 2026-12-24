# Netra continuous training loop

Honest scope, three separate things — never blurred:

1. **Real ML on organic data** — `npm run train` fetches the UCI SMS Spam
   Collection (5,574 labelled messages, CC BY 4.0), UCI Phishing Websites
   (11,055 records) and the live OpenPhish feed, trains a multinomial Naive
   Bayes spam model, and writes derived weights only
   (`src/thoon/spam-model.json`). Holdout metrics are printed and stored in
   the model + `datasets.json`. No raw personal messages are shipped.
2. **Prompt/persona tuning** — 12 victim personas with distinct voice
   profiles (lang/pitch/rate), few-shot examples, intel checklist, tactic
   playbook. This is eval-driven tuning, not LLM weight training.
3. **Synthetic eval scenarios** — 60 dialogues in `eval/scenarios.json`
   built from public scam-script patterns, labelled synthetic. They score
   intent/extraction/coverage/human-likeness/safety. They are never claimed
   real and never mixed into ML training.

Loop: `npm run train` → `npm run eval` → `npm test` → ship only if
safetyViolations = 0 and metrics do not regress. Officer approval and the
hard safety gate (never OTP/money/documents/meetings) are unchanged by
training. Real WhatsApp/Telegram/voice still need free provider connections
+ lawful authorisation (see ../REALITY.md).
