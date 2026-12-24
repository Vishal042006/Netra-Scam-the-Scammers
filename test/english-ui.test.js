'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const uiFiles = [
  'public/index.html', 'public/app.js',
  'src/incoming/incoming.js', 'src/incoming/trends.js', 'src/valai/notice.js',
];
const tamilScript = /[\u0B80-\u0BFF]/;
const tanglish = /\b(pannunga|pannaadheenga|kudunga|anupunga|pesunga|pesum|vandha|inga|illa|iruku|venum|maari|dhaan|konjam|innum|udane|panam|peru|enga|evlo|yaarukum|theriyala|aagum|varum|kekanum|seyyunga|ezhuthu)\b/i;

test('website UI is fully English (no Tamil script or Tanglish in UI-facing files)', () => {
  for (const f of uiFiles) {
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    assert.ok(!tamilScript.test(text), `${f} contains Tamil script`);
    // Detection regexes may still match Tanglish scam input; only check quoted UI strings
    // by excluding lines that are pure regex patterns.
    for (const line of text.split('\n')) {
      if (/^\s*(\[|re:)/.test(line) && line.includes('/')) continue;
      assert.ok(!tanglish.test(line), `${f}: Tanglish in UI line: ${line.trim().slice(0, 120)}`);
    }
  }
});

test('primary UI has no demo or simulation language', () => {
  for (const f of ['public/index.html', 'public/app.js']) {
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    assert.doesNotMatch(text, /\b(demo|simulate|simulation|synthetic|sample)\b/i, f);
  }
});
