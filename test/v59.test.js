'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const html = read('public/index.html');
const css = read('public/style.css');
const js = read('public/app.js');

test('v5.9 phone shell: viewport-fit, theme, manifest, icon', () => {
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /name="theme-color" content="#14324f"/);
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  assert.match(html, /rel="icon" href="icon\.svg"/);
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.strictEqual(manifest.short_name, 'Netra');
  assert.strictEqual(manifest.display, 'standalone');
  assert.ok(fs.existsSync(path.join(root, 'public/icon.svg')));
});

test('v5.9 mobile CSS: bottom nav, safe area, touch targets, no iOS zoom', () => {
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /\.flow-cards\{position:fixed;left:0;right:0;bottom:0/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
  assert.match(css, /button,\.btn\{min-height:48px\}/);
  assert.match(css, /textarea,input,select\{font-size:16px\}/);
  assert.match(css, /\.quick-grid\{grid-template-columns:1fr 1fr/);
  assert.match(css, /overflow-x:clip/);
  assert.match(css, /@media\(hover:none\)/);
});

test('v5.9 mobile JS: paste button, result scroll, service worker', () => {
  assert.match(html, /id="btn-paste"/);
  assert.match(js, /navigator\.clipboard\.readText\(\)/);
  assert.match(js, /scrollToEl\(\$\('#verdict'\)\)/);
  assert.match(js, /serviceWorker.*register\('\/sw\.js'\)/s);
  const sw = read('public/sw.js');
  assert.match(sw, /startsWith\('\/api\/'\)/); // API never cached
  assert.match(sw, /netra-shell-v59/);
});

test('v5.9 exactly 3 flows remain, phone inputs are tel/search', () => {
  assert.strictEqual((html.match(/class="flow-card[ "]/g) || []).length, 3);
  assert.match(html, /id="oc-number" type="tel"/);
  assert.match(html, /id="search" type="search"/);
});
