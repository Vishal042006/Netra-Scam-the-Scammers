'use strict';
// Extraction Agent: deterministic indicator extraction with de-obfuscation.
// Handles hxxp, [.] / (dot), spaced domains ("grow wealth . in"), zero-width chars.
const TLDS = 'in|com|net|org|io|co|dev|app|site|online|xyz|top|click|live|pro|info|biz|me|cc|ru|su|tk|ml|ga|cf|gq|pw|club|shop|store|tech|digital|finance|money|trade|invest|capital|fund|bank|gov|nic|ac|edu';

function deobfuscate(text) {
  let t = String(text || '').replace(/[\u200b-\u200d\ufeff]/g, '');
  t = t.replace(/hxxps?/gi, (m) => m.toLowerCase().replace('hxx', 'htt'));
  t = t.replace(/\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\)/gi, '.');
  t = t.replace(/\s+dot\s+/gi, '.');
  // spaced words before a dot-tld: "grow wealth trade . in"
  t = t.replace(new RegExp(`\\b([a-z0-9]+(?:\\s+[a-z0-9]+){1,3})\\s+\\.\\s+(${TLDS})\\b`, 'gi'),
    (m, a, b) => a.replace(/\s+/g, '') + '.' + b);
  // spaced domain: word . word . tld  -> joined (only when final part is a known TLD)
  t = t.replace(new RegExp(`\\b([a-z0-9-]+(?:\\s+\\.\\s+[a-z0-9-]+)+)\\b`, 'gi'),
    (m) => { const j = m.replace(/\s+/g, ''); return new RegExp(`\\.(?:${TLDS})$`, 'i').test(j) ? j : m; });
  return t;
}

function domainOf(url) {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); }
  catch { return String(url).toLowerCase().replace(/^https?:\/\//, '').split(/[/?#]/)[0].replace(/^www\./, ''); }
}

function extractIndicators(rawText) {
  const text = deobfuscate(rawText);
  const found = { urls: [], domains: [], upis: [], phones: [], emails: [], telegram: [], whatsapp: [], instagram: [] };
  const push = (arr, v) => { if (v && !arr.includes(v)) arr.push(v); };

  for (const m of text.matchAll(/https?:\/\/[^\s<>"')\]]+/gi)) push(found.urls, m[0].replace(/[.,;]+$/, ''));
  const urlDomains = new Set(found.urls.map(domainOf));
  // Identifiers are read from the message around a link, never from inside a
  // URL path/query: long tracking numbers in a link are not phone numbers,
  // and a host suffix inside another host is not a second domain.
  const prose = text.replace(/https?:\/\/[^\s<>"')\]]+/gi, ' ');
  const domRe = new RegExp(`\\b(?:[a-z0-9-]+\\.)+(?:${TLDS})\\b(?:\\/[^\\s<>"')\\]]*)?`, 'gi');
  for (const m of prose.matchAll(domRe)) {
    const d = domainOf(m[0]);
    if (!urlDomains.has(d) && !/@/.test(m[0])) push(found.domains, d);
  }
  for (const d of urlDomains) push(found.domains, d);

  // UPI: name@bankhandle (exclude email-like with .com etc.)
  for (const m of prose.matchAll(/\b[a-z0-9._-]{2,}@[a-z]{2,}(?:bank|pay|axis|sbi|hdfc|icici|kotak|pnb|bob|upi|ok\w*|ybl|ibl|axl|paytm|gpay|phonepe|freecharge|airtel|jio|apl|rapl|waicici|wahdfcbank|okhdfcbank|okaxis|oksbi|okicici)\b/gi))
    push(found.upis, m[0].toLowerCase());
  for (const m of prose.matchAll(/\b[\w.+-]+@[\w-]+\.[a-z]{2,}\b/gi))
    if (!found.upis.includes(m[0].toLowerCase())) push(found.emails, m[0].toLowerCase());

  for (const m of prose.matchAll(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g)) {
    const digits = m[0].replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (digits.length === 10) push(found.phones, digits);
  }
  for (const m of text.matchAll(/(?:t\.me\/|telegram[:\s@]+@?)([a-z0-9_]{4,})/gi)) push(found.telegram, '@' + m[1].toLowerCase());
  for (const m of text.matchAll(/(?:wa\.me\/|whatsapp[:\s]+)(?:\+?91)?([6-9]\d{9})/gi)) push(found.whatsapp, m[1]);
  for (const m of text.matchAll(/(?:instagram\.com\/|insta[:\s@]+@?)([a-z0-9._]{3,})/gi)) push(found.instagram, '@' + m[1].toLowerCase());
  return found;
}

// Minimal CSV parser (quoted fields, commas/newlines inside quotes).
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  const s = String(text || '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); cur = ''; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some((x) => x.trim())) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const looksHeader = head.some((h) => /id|date|time|crime|info|description|suspect|amount|text|complaint/.test(h));
  if (!looksHeader) return rows.map((r, i) => ({ complaint_id: 'C' + (i + 1), text: r.join(' ') }));
  return rows.slice(1).map((r) => {
    const o = {};
    head.forEach((h, i) => { o[h] = (r[i] || '').trim(); });
    const pick = (...keys) => { for (const k of keys) { const hit = Object.keys(o).find((h) => h.includes(k)); if (hit && o[hit]) return o[hit]; } return ''; };
    return {
      complaint_id: pick('complaint_id', 'acknowledgement', 'id') || '',
      date: pick('date', 'time'),
      text: [pick('crime additional', 'additional information', 'description', 'details', 'text', 'information'),
             pick('suspect')].filter(Boolean).join(' | '),
      amount: pick('amount', 'loss'),
      raw: o,
    };
  }).filter((r) => r.text);
}
module.exports = { deobfuscate, domainOf, extractIndicators, parseCSV };
