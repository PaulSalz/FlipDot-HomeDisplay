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
eval(fs.readFileSync('/tmp/flipdot-card.newG.min.js', 'utf8'));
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
// Paint-Ebene mit Pixel am RECHTEN Rand (27,5) und links (0,5)
card._ensurePaintEl();
const pel = card._paintEl;
const g0 = L.parseHex(pel.hex, 28, 16);
g0[5][27] = true; g0[5][0] = true;
pel.hex = L.hexRows(g0, 28, 16); card._paint = g0.map((r) => r.slice());
// 1) +5 nach rechts -> geklemmt auf 0 (rechter Rand bereits erreicht)
card._bakePaintShift(pel, 5, 0);
const g1 = L.parseHex(pel.hex, 28, 16);
ok('Keine Pixel geloescht (27 bleibt)', g1[5][27] === true);
ok('Nicht verschoben (Rand)', g1[5][0] === true && g1[5][27] === true);
// 2) -3 nach links -> Pixel(0) blockt -> geclamped auf 0
const g2 = L.parseHex(pel.hex, 28, 16);
card._bakePaintShift(pel, -3, 0);
const g3 = L.parseHex(pel.hex, 28, 16);
ok('Linker Rand blockt Verschieben', g3[5][0] === true && g3[5][27] === true);
// 3) Freistehendes Pixel-Mittig-Art: +5 klemmt auf max (27-4=... Pixel bei 4 -> max +23? hier +5 ok)
const g4 = L.parseHex(pel.hex, 28, 16); g4[5][0] = false; g4[5][27] = false; g4[8][4] = true;
pel.hex = L.hexRows(g4, 28, 16); card._paint = g4.map((r) => r.slice());
card._bakePaintShift(pel, 5, 0);
const g5 = L.parseHex(pel.hex, 28, 16);
ok('Mittiges Pixel um +5 verschoben', g5[8][9] === true);
console.log(bad === 0 ? 'ALLE CHECKS PASS' : bad + ' FAIL');
process.exit(bad ? 1 : 0);
