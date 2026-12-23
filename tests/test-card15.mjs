import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/bundletest/');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document;
global.customElements = dom.window.customElements; global.HTMLElement = dom.window.HTMLElement;
let curCell = null;
document.elementFromPoint = () => curCell;
global.localStorage = { _s: {}, getItem(k){ return this._s[k] ?? null; }, setItem(k,v){ this._s[k] = String(v); }, removeItem(k){ delete this._s[k]; } };
eval(fs.readFileSync('/workspace/github__PaulSalz__FlipDot-HomeDisplay/dist/flipdot-lib.min.js', 'utf8'));
eval(fs.readFileSync(new URL('../dist/flipdot-card.min.js', import.meta.url), 'utf8'));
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
const L = window.FLIPDOT_LIB;
const grid = document.querySelector('.fd-grid');
const fire = (type, cell) => { curCell = cell; grid.dispatchEvent(new dom.window.MouseEvent(type, { bubbles: true, cancelable: true })); };
// 1) Pixel zeichnen (0,0) und (5,5)
const c00 = card._cells[0];
fire('pointerdown', c00);
ok('Malen aktiv', card._painting === true);
curCell = card._cells[5*28+5];
grid.dispatchEvent(new dom.window.MouseEvent('pointermove', { bubbles: true }));
fire('pointerup', c00);
await new Promise((r) => setTimeout(r, 600));
ok('Pixel (0,0) und (5,5) an', card._cells[0].classList.contains('on') && card._cells[5*28+5].classList.contains('on'));
// 2) Verschieben der Paint-Ebene um X=2 (Offset, kein Verlust)
const paintEl = card._paintEl;
const hexBefore = paintEl.hex.slice();
const xInp = [...document.querySelectorAll('input[type="number"]')][0];
xInp.value = '2';
xInp.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 100));
ok('Versatz X=2 gesetzt', card._paintEl.x === 2);
ok('Daten unangetastet (kein Bake)', L.parseHex(card._paintEl.hex, 28, 16)[5][5] === true && card._paintEl.hex.length === hexBefore.length);
ok('Pixel (7,5) sichtbar (5+2)', card._cells[5*28+7].classList.contains('on'));
ok('Pixel (2,0) sichtbar', card._cells[0*28+2].classList.contains('on'));
ok('Pixel links der Ebene (0,0) aus', !card._cells[0].classList.contains('on'));
// 3) Malen im freien Streifen links (0,0) -> neue Basis-Ebene wird angelegt
fire('pointerdown', card._cells[0]);
ok('Malen im Streifen aktiv', card._painting === true);
fire('pointerup', card._cells[0]);
await new Promise((r) => setTimeout(r, 200));
const paintEls = card._elements.filter((e) => e.t === 'paint');
ok('Zweite (Basis-)Ebene angelegt', paintEls.length >= 2);
ok('Pixel (0,0) jetzt an', card._cells[0].classList.contains('on'));
ok('Pixel (0,0) in Basis-Ebene', L.parseHex(paintEls[paintEls.length-1].hex, 28, 16)[0][0] === true);
// 4) Verschieben zurueck auf 0: alles wieder an Ort und Stelle
const xInp2 = [...document.querySelectorAll('input[type="number"]')][0];
xInp2.value = '0';
xInp2.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 100));
ok('Pixel (5,5) wieder sichtbar (Versatz 0)', card._cells[5*28+5].classList.contains('on'));
ok('Nichts verloren (0,0) Basis', card._cells[0].classList.contains('on'));
// 5) Loeschen eines Pixels das in beiden Ebenen liegen koennte: (0,0)
fire('pointerdown', card._cells[0]);  // an -> Loeschen
ok('Loesch-Modus', card._painting === false);
fire('pointerup', card._cells[0]);
await new Promise((r) => setTimeout(r, 200));
ok('Pixel (0,0) geloescht (ueberall)', !card._cells[0].classList.contains('on'));
console.log(bad === 0 ? 'ALLE CHECKS PASS' : bad + ' FAIL');
process.exit(bad ? 1 : 0);
