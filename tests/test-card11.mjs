import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/bundletest/');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document;
global.customElements = dom.window.customElements; global.HTMLElement = dom.window.HTMLElement;
document.elementFromPoint = (ev) => { const c = document.elementFromPointStatic || null; return null; };
let elp = null;
document.elementFromPoint = (ev) => elp;  // gezielt eine Zelle zurueckgeben
global.localStorage = { _s: {}, getItem(k){ return this._s[k] ?? null; }, setItem(k,v){ this._s[k] = String(v); }, removeItem(k){ delete this._s[k]; } };
eval(fs.readFileSync('/workspace/github__PaulSalz__FlipDot-HomeDisplay/dist/flipdot-lib.min.js', 'utf8'));
eval(fs.readFileSync('/tmp/flipdot-card.newF.min.js', 'utf8'));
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

// 1) Paint-Ebene mit Versatz (alt, aus Sync/LocalStorage) wird beim Laden eingebacken
localStorage.setItem('flipdot-elements', JSON.stringify([
  { t: 'paint', x: 3, y: 2, hex: ['00000000','00000000','00000000','00000000','00000000','00000000','00000000','00000000','00000000','00000000','00000000','00000000','00000000','00000000','00000000','00000000'] },
]));
const card2 = document.createElement('flipdot-card');
card2.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(card2);
card2.hass = fakeHass();
await new Promise((r) => setTimeout(r, 250));
ok('Migration: Versatz eingebacken (x=y=0)', card2._paintEl.x === 0 && card2._paintEl.y === 0);

// 2) Verschieben via X/Y backt Pixel um
const pel = card2._paintEl;
const g0 = L.parseHex(pel.hex, 28, 16);
g0[5][4] = true; pel.hex = L.hexRows(g0, 28, 16); card2._paint = g0.map((r) => r.slice());
card2._bakePaintShift(pel, 2, 1);
const g1 = L.parseHex(pel.hex, 28, 16);
ok('Pixel um (2,1) verschoben', g1[6][6] === true && !g1[5][4]);
ok('Ursprung nach Shift (0,0)', pel.x === 0 && pel.y === 0);

// 3) Jeder Pixel ist bemalbar: _applyPaint am Rand (x=0) funktioniert
const cell = document.createElement('div');
cell.dataset.x = '0'; cell.dataset.y = '0'; cell.dataset.p = '0';
card2._painting = true;
card2._applyPaint(cell);
ok('Pixel (0,0) bemalbar (kein toter Streifen)', card2._paint[0][0] === true);
const cell27 = document.createElement('div');
cell27.dataset.x = '27'; cell27.dataset.y = '15'; cell27.dataset.p = '0';
card2._applyPaint(cell27);
ok('Pixel (27,15) bemalbar', card2._paint[15][27] === true);

// 4) _redrawGrid zeigt den Stand sofort (kein Reload noetig)
card2._redrawGrid();
ok('Grid aktualisiert (Zelle an)', card2._cells[15*28+27].classList.contains('on'));
console.log(bad === 0 ? 'ALLE CHECKS PASS' : bad + ' FAIL');
process.exit(bad ? 1 : 0);
