import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/bundletest/');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document;
global.customElements = dom.window.customElements; global.HTMLElement = dom.window.HTMLElement;
global.Element = dom.window.Element; global.MouseEvent = dom.window.MouseEvent;
let curCell = null;
document.elementFromPoint = () => curCell;  // aktuelle Zelle simulieren
global.localStorage = { _s: {}, getItem(k){ return this._s[k] ?? null; }, setItem(k,v){ this._s[k] = String(v); }, removeItem(k){ delete this._s[k]; } };
eval(fs.readFileSync('/workspace/github__PaulSalz__FlipDot-HomeDisplay/dist/flipdot-lib.min.js', 'utf8'));
eval(fs.readFileSync('/workspace/github__PaulSalz__FlipDot-HomeDisplay/dist/flipdot-card.min.js', 'utf8'));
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
await new Promise((r) => setTimeout(r, 300));
const grid = document.querySelector('.fd-grid');
ok('Raster vorhanden', !!grid && card._cells.length === 28*16);
const fire = (type, cell) => { curCell = cell; grid.dispatchEvent(new dom.window.MouseEvent(type, { bubbles: true, cancelable: true })); };
// Zeichnen: pointerdown auf Zelle (5,5), pointermove zu (6,5), (7,5)
const c55 = card._cells[5*28+5];
fire('pointerdown', c55);
ok('Malen aktiv nach pointerdown', card._painting === true);
fire('pointermove', card._cells[5*28+6]);
fire('pointermove', card._cells[5*28+7]);
// pointerenter-Fallback der Zellen (Browser-Pfad beim Hovern):
card._cells[5*28+8].dispatchEvent(new dom.window.MouseEvent('pointerenter', { bubbles: true }));
ok('Pixel (5,5) an', c55.classList.contains('on'));
ok('Pixel (6,5) an', card._cells[5*28+6].classList.contains('on'));
ok('Pixel (7,5) an', card._cells[5*28+7].classList.contains('on'));
ok('Pixel (8,5) an', card._cells[5*28+8].classList.contains('on'));
fire('pointerup', c55);
ok('Malen beendet', card._painting === undefined);
await new Promise((r) => setTimeout(r, 600));  // _savePaintSoon
ok('Strokes in Paint-Ebene gespeichert', window.FLIPDOT_LIB.parseHex(card._paintEl.hex, 28, 16)[5][5] === true);
// Verschieben: X der Paint-Ebene auf 2
const numInputs = [...document.querySelectorAll('input[type="number"]')];
ok('Number-Inputs vorhanden', numInputs.length > 0);
const xInp = numInputs[0];  // X der ersten (Paint-)Ebene
xInp.value = '2';
xInp.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 200));
const g = window.FLIPDOT_LIB.parseHex(card._paintEl.hex, 28, 16);
ok('Versatz gesetzt, Pixel-Daten unveraendert', card._paintEl.x === 2 && g[5][5] === true);
ok('Versatz bleibt (kein Bake)', card._paintEl.x === 2);
// Nach dem Shift wieder malen (Re-Render ist passiert):
const grid2 = document.querySelector('.fd-grid');
const cells2 = card._cells;
curCell = cells2[0*28+0];
grid2.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
ok('Malen nach Shift aktiv', card._painting === true);
curCell = null;
grid2.dispatchEvent(new dom.window.MouseEvent('pointerup', { bubbles: true, cancelable: true }));
console.log(bad === 0 ? 'ALLE CHECKS PASS' : bad + ' FAIL');
process.exit(bad ? 1 : 0);
