import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/bundletest/');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document;
global.customElements = dom.window.customElements; global.HTMLElement = dom.window.HTMLElement;
document.elementFromPoint = () => null;
global.localStorage = { _s: {}, getItem(k){ return this._s[k] ?? null; }, setItem(k,v){ this._s[k] = String(v); }, removeItem(k){ delete this._s[k]; } };
eval(fs.readFileSync('/workspace/github__PaulSalz__FlipDot-HomeDisplay/dist/flipdot-lib.min.js', 'utf8'));
eval(fs.readFileSync('/tmp/flipdot-card.newH.min.js', 'utf8'));
let bad = 0;
const ok = (n, c) => { console.log((c?'PASS':'FAIL')+': '+n); if(!c) bad++; };
const fakeHass = () => ({ states: {
  'sensor.flip_klein_display_info': { state: '28x16' },
  'update.esp_flip_klein_firmware': { state: 'off', attributes: {} },
  'switch.flip_klein_display_clock': { state: 'off' },
  'switch.flip_klein_display_blink': { state: 'off' },
  'number.flip_klein_display_update_interval': { state: '5' },
  'number.flip_klein_alert_count': { state: '5' },
  'number.flip_klein_alert_speed': { state: '600' },
}, callService: () => {},
  callWS: async (m) => { if (m.type === 'lovelace/config') throw new Error('none'); if (m.type === 'lovelace/dashboards/create') return {}; if (m.type === 'lovelace/config/save') return {}; },
  connection: { subscribeMessage: async () => () => {} } });
const card = document.createElement('flipdot-card');
card.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(card);
card.hass = fakeHass();
await new Promise((r) => setTimeout(r, 250));
const L = window.FLIPDOT_LIB;
card._ensurePaintEl();
const pel = card._paintEl;
const g0 = L.parseHex(pel.hex, 28, 16);
g0[5][4] = true;
pel.hex = L.hexRows(g0, 28, 16); card._paint = g0.map((r) => r.slice());
card._render();
await new Promise((r) => setTimeout(r, 100));
// X-Eingabe der Paint-Ebene finden: erstes number-input nach dem "Gemalt"-Label
const inputs = [...document.querySelectorAll('input[type="number"]')];
const xInputs = inputs.filter((i) => i.value === '0');
ok('X-Input gefunden', xInputs.length > 0);
// 1. Schritt: X=2
xInputs[0].value = '2';
xInputs[0].dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 150));
let g1 = L.parseHex(card._paintEl.hex, 28, 16);
ok('Schritt 1: Pixel um +2 (bei 6)', g1[5][6] === true && !g1[5][4]);
// 2. Schritt mit demselben Wert 2 erneut (nach Re-Render zeigt das Feld wieder 0):
const inputs2 = [...document.querySelectorAll('input[type="number"]')];
const x2 = inputs2.filter((i) => i.value === '0');
ok('Feld zeigt nach Schritt wieder 0', x2.length > 0);
x2[0].value = '2';
x2[0].dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 150));
let g2 = L.parseHex(card._paintEl.hex, 28, 16);
ok('Schritt 2: Pixel nochmal +2 (bei 8)', g2[5][8] === true && !g2[5][6]);
console.log(bad === 0 ? 'ALLE CHECKS PASS' : bad + ' FAIL');
process.exit(bad ? 1 : 0);
