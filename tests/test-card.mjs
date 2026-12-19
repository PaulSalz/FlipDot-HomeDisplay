// jsdom-Test fuer die minifizierte Flipdot-Karte.
// Vorbereitung: npm i jsdom terser (in einem leeren Ordner), dann:
//   npx terser www/flipdot-card.js --compress --mangle --format ascii_only=true -o /tmp/flipdot-card.min.js
//   npx terser www/flipdot-lib.js  --compress --mangle --format ascii_only=true -o /tmp/flipdot-lib.min.js
//   node tests/test-card.mjs
// Setzt voraus: /tmp/flipdot-lib.min.js (Build von www/flipdot-lib.js).
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/terserenv/');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
global.window = dom.window;
global.document = dom.window.document;
global.customElements = dom.window.customElements;
global.HTMLElement = dom.window.HTMLElement;
global.localStorage = {
  _s: {},
  getItem(k) { return this._s[k] === undefined ? null : this._s[k]; },
  setItem(k, v) { this._s[k] = String(v); },
  removeItem(k) { delete this._s[k]; },
};

// Lib laden (exportiert window.FLIPDOT_LIB)
eval(fs.readFileSync('/tmp/flipdot-lib.min.js', 'utf8'));
if (!window.FLIPDOT_LIB) { console.error('FAIL: lib not loaded'); process.exit(1); }

// Karte laden
try { eval(fs.readFileSync('process.env.CARD_MIN || "/tmp/flipdot-card.min.js"', 'utf8')); } catch (e) { console.error('CARD EVAL ERROR:', e.name, e.message); process.exit(1); }

const states = {
  'switch.flip_klein_display_blink': { state: 'off', attributes: {} },
  'number.flip_klein_display_update_interval': { state: '5', attributes: {} },
  'sensor.flip_klein_display_info': { state: '28x16', attributes: {} },
  'light.flip_klein_esp_led_strip1': { state: 'off', attributes: {} },
  'update.esp_flip_klein_firmware': { state: 'off', attributes: {} },
  'switch.flip_klein_display_clock': { state: 'off', attributes: {} },
  'number.flip_klein_clock_x': { state: '0', attributes: {} },
  'number.flip_klein_clock_y': { state: '0', attributes: {} },
  'number.flip_klein_clock_size': { state: '7', attributes: {} },
  'text.flip_klein_clock_format': { state: '%H:%M', attributes: {} },
  'switch.flip_klein_clock_invert': { state: 'off', attributes: {} },
  'switch.flip_klein_clock_bold': { state: 'off', attributes: {} },
};
const calls = [];
const hass = {
  states,
  callService: (dom, svc, data) => calls.push([dom, svc, data]),
};

const el = document.createElement('flipdot-card');
el.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(el);
el.hass = hass;
await new Promise((r) => setTimeout(r, 600));

const html = el.shadowRoot ? el.shadowRoot.innerHTML : el.innerHTML;
const all = el.shadowRoot ? el.shadowRoot.textContent : el.textContent;

const checks = [
  ['Karte gerendert', all.length > 100],
  ['Pixel-Editor da', /Pixel-Editor/.test(all)],
  ['Einstellungen da', /Einstellungen/.test(all)],
  ['Font-Dropdown WEG', !/mkRow/.test(all) && !all.includes('Font')],
  ['Update-Interval da', all.includes('Update-Interval')],
  ['Blinken da', all.includes('Blinken')],
  ['LED-Sektion da', all.includes('LED')],
  ['keine font_entity im DOM', !html.includes('flip_klein_display_font')],
  ['Raster 28x16 (aus Display Info)', (el.querySelectorAll ? el.querySelectorAll('.fd-cell') : []).length >= 448 || (el.shadowRoot.querySelectorAll('.fd-cell').length) >= 448],
];
let bad = 0;
for (const [name, ok] of checks) {
  console.log((ok ? 'PASS' : 'FAIL') + ': ' + name);
  if (!ok) bad++;
}
if (bad) { console.error(bad + ' checks failed'); process.exit(1); }
console.log('ALL CHECKS PASSED');
