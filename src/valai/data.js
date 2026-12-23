'use strict';
// Local intelligence lists + demo complaint wrapper.
// IMPORTANT (data honesty): indicators (URLs/domains) in demo mode are REAL,
// from public threat feeds (see feeds.js). The NCRP-style complaint text
// wrapped around them is SYNTHETIC demo text, clearly labelled in the UI,
// because real NCRP complaint data is not public. UPI/phone/handles in the
// wrapper are invented for demo and marked synthetic.
const WHITELIST = new Set(['sbi.co.in', 'onlinesbi.sbi', 'hdfcbank.com', 'icicibank.com', 'tnpolice.gov.in', 'cybercrime.gov.in', 'rbi.org.in', 'uidai.gov.in', 'irctc.co.in', 'amazon.in', 'flipkart.com', 'google.com', 'microsoft.com', 'apple.com', 'netflix.com', 'whatsapp.com', 'telegram.org', 'instagram.com', 'facebook.com', 'roblox.com']);
const BLACKLIST = new Set(['growwealth-trade.in', 'sbi-kyc-update.xyz', 'digitalarrest-cbi.online']);

const DISTRICTS = ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Vellore', 'Erode', 'Thanjavur', 'Kanchipuram', 'Tiruppur', 'Dindigul'];
// Deterministic pseudo-random from string (stable demo heatmap per domain).
function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return Math.abs(h); }
function districtFor(domain) { return DISTRICTS[hashStr(domain) % DISTRICTS.length]; }

// Synthetic NCRP-style wrapper around REAL feed indicators. First group shares
// one synthetic UPI + Telegram + script (planted gang) so clustering/profile
// demo works; the rest get varied wrappers. Every record is labelled.
function wrapIndicators(indicators) {
  const scripts = [
    'Sir madam, guaranteed returns 30 percent monthly. Invest now, limited seats. Join telegram group for daily trading tips. Deposit to UPI to activate account. Withdrawal fee pay first.',
    'Your bank account will be blocked. KYC update expire today. Click link and enter OTP to verify. Urgent.',
    'CBI digital arrest warrant. Money laundering in your account. Stay on call, transfer to safe account immediately.',
    'Work from home earn 5000 per day. Simple task job. Deposit minimum amount to start earning.',
    'Congratulations winner lottery prize. Pay processing fee via UPI QR code scan pay to claim.',
    'Free game currency, login verify account password to claim reward. Hurry limited time offer.',
  ];
  const channels = ['Telegram', 'WhatsApp', 'SMS', 'Instagram', 'Phone call', 'WhatsApp'];
  return indicators.map((ind, i) => {
    const gang = i < 6; // planted cluster wrapper (synthetic linkage, real URLs)
    const script = gang ? scripts[0] : scripts[i % scripts.length];
    const hour = gang ? 21 + (i % 3) : (hashStr(ind.url) % 14) + 8;
    const upi = gang ? 'growwealth.pay@okaxis' : `pay${hashStr(ind.url) % 9000 + 1000}@okhdfcbank`;
    const tg = gang ? '@growwealth_tips' : `@tips_${hashStr(ind.url) % 900 + 100}`;
    return {
      complaint_id: 'DEMO-' + (1000 + i),
      date: new Date(Date.now() - (i % 5) * 864e5).toISOString().slice(0, 10),
      hour,
      channel: gang ? 'Telegram' : channels[i % channels.length],
      amount: String((hashStr(ind.url) % 90 + 5) * 1000),
      text: `${script} Link: ${ind.url} Pay to ${upi} contact ${tg} phone 98${String(hashStr(ind.url) % 1e8).padStart(8, '0')}`,
      source: ind.source, fetchedAt: ind.fetchedAt, cached: !!ind.cached,
      wrapper: 'synthetic-demo',
    };
  });
}
// A couple of clearly-labelled synthetic-only examples showing obfuscation
// handling + whitelist behaviour (domains are fictional / official).
const EXTRA_DEMO = [
  { complaint_id: 'DEMO-OBF1', date: new Date().toISOString().slice(0, 10), hour: 22, channel: 'WhatsApp', amount: '45000',
    text: 'Invest double your money guaranteed profit. Open hxxp://grow wealth trade . in and pay growwealth.pay@okaxis telegram @growwealth_tips',
    source: 'Synthetic demo (obfuscation example)', wrapper: 'synthetic-demo' },
  { complaint_id: 'DEMO-BENIGN', date: new Date().toISOString().slice(0, 10), hour: 11, channel: 'SMS', amount: '0',
    text: 'I checked my balance on https://sbi.co.in official website, no issue, reporting to confirm.',
    source: 'Synthetic demo (whitelist example)', wrapper: 'synthetic-demo' },
];
module.exports = { WHITELIST, BLACKLIST, DISTRICTS, districtFor, wrapIndicators, EXTRA_DEMO, hashStr };
