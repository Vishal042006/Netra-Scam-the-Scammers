'use strict';
// Netra AI Spy connectors — WhatsApp (main) + Telegram.
// Real sending only when env keys are set AND officer approved the case.
// Without keys everything runs in demo mode (simulated incoming messages).

// ---------- WhatsApp Cloud API ----------
function whatsappConfig(env = process.env) {
  return {
    token: env.WHATSAPP_TOKEN || '',
    phoneId: env.WHATSAPP_PHONE_ID || '',
    verifyToken: env.WHATSAPP_VERIFY_TOKEN || env.VERIFY_TOKEN || '',
    apiVersion: env.WHATSAPP_API_VERSION || 'v21.0',
  };
}
function whatsappConfigured(env = process.env) {
  const c = whatsappConfig(env); return !!(c.token && c.phoneId);
}
// GET /webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
function verifyWhatsAppWebhook(query, env = process.env) {
  const c = whatsappConfig(env);
  if (query['hub.mode'] === 'subscribe' && c.verifyToken &&
      query['hub.verify_token'] === c.verifyToken) {
    return { ok: true, challenge: String(query['hub.challenge'] || '') };
  }
  return { ok: false };
}
// Normalise Meta webhook payload -> [{from, name, text, messageId, timestamp}]
function parseWhatsAppWebhook(body) {
  const out = [];
  for (const entry of body?.entry || []) {
    for (const change of entry.changes || []) {
      const v = change.value || {};
      const names = {};
      for (const ct of v.contacts || []) names[ct.wa_id] = ct.profile?.name || '';
      for (const m of v.messages || []) {
        const text = m.text?.body || m.button?.text || m.interactive?.button_reply?.title || '';
        if (m.from && text) out.push({ channel: 'whatsapp', from: String(m.from),
          name: names[m.from] || '', text, messageId: m.id || '', timestamp: m.timestamp || '' });
      }
    }
  }
  return out;
}
async function sendWhatsApp(to, text, env = process.env, fetchFn = fetch) {
  const c = whatsappConfig(env);
  if (!whatsappConfigured(env)) return { sent: false, mode: 'demo', reason: 'WHATSAPP_TOKEN/WHATSAPP_PHONE_ID not set' };
  const digits = String(to).replace(/\D/g, '');
  const r = await fetchFn(`https://graph.facebook.com/${c.apiVersion}/${c.phoneId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.token },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual',
      to: digits, type: 'text', text: { body: String(text).slice(0, 4096) } }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) return { sent: false, mode: 'whatsapp', error: data?.error?.message || ('WhatsApp API ' + r.status) };
  return { sent: true, mode: 'whatsapp', messageId: data?.messages?.[0]?.id || '' };
}

// ---------- Telegram Bot API ----------
function telegramConfig(env = process.env) {
  return { token: env.TELEGRAM_BOT_TOKEN || '', polling: env.TELEGRAM_POLLING === '1' };
}
function telegramConfigured(env = process.env) { return !!telegramConfig(env).token; }
function parseTelegramUpdate(body) {
  const m = body?.message || body?.edited_message;
  if (!m?.chat?.id || !m.text) return [];
  return [{ channel: 'telegram', from: String(m.chat.id),
    name: [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ') || m.from?.username || '',
    text: m.text, messageId: String(m.message_id || ''), timestamp: m.date || '' }];
}
async function sendTelegram(chatId, text, env = process.env, fetchFn = fetch) {
  const c = telegramConfig(env);
  if (!c.token) return { sent: false, mode: 'demo', reason: 'TELEGRAM_BOT_TOKEN not set' };
  const r = await fetchFn(`https://api.telegram.org/bot${c.token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: String(text).slice(0, 4096) }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.ok === false) return { sent: false, mode: 'telegram', error: data.description || ('Telegram API ' + r.status) };
  return { sent: true, mode: 'telegram', messageId: String(data.result?.message_id || '') };
}
// Long-polling alternative to webhook (local dev / no public URL).
function startTelegramPolling(onMessage, env = process.env, fetchFn = fetch) {
  const c = telegramConfig(env);
  if (!c.token) return null;
  let offset = 0, stopped = false;
  (async () => {
    while (!stopped) {
      try {
        const r = await fetchFn(`https://api.telegram.org/bot${c.token}/getUpdates?timeout=25&offset=${offset}`);
        const d = await r.json().catch(() => ({}));
        for (const u of d.result || []) {
          offset = u.update_id + 1;
          for (const msg of parseTelegramUpdate(u)) await onMessage(msg);
        }
      } catch { await new Promise((res) => setTimeout(res, 3000)); }
    }
  })();
  return () => { stopped = true; };
}

function connectorStatus(env = process.env) {
  return {
    whatsapp: { configured: whatsappConfigured(env),
      verifyTokenSet: !!whatsappConfig(env).verifyToken,
      webhookPath: '/webhooks/whatsapp',
      mode: whatsappConfigured(env) ? 'live' : 'demo (set WHATSAPP_TOKEN + WHATSAPP_PHONE_ID)' },
    telegram: { configured: telegramConfigured(env), polling: telegramConfig(env).polling,
      webhookPath: '/webhooks/telegram',
      mode: telegramConfigured(env) ? 'live' : 'demo (set TELEGRAM_BOT_TOKEN)' },
    warning: 'Test / consenting numbers only. Real operations need officer + legal authorisation.',
  };
}
module.exports = { whatsappConfig, whatsappConfigured, verifyWhatsAppWebhook,
  parseWhatsAppWebhook, sendWhatsApp, telegramConfig, telegramConfigured,
  parseTelegramUpdate, sendTelegram, startTelegramPolling, connectorStatus };
