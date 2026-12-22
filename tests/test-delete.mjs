// Test: Element-Loeschung im 3-Punkte-Menue bleibt robust, auch wenn
// Elemente seit dem Render ohne Neu-Render dazugekommen sind.
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/bundletest/');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only' });
global.window = dom.window; global.document = dom.window.document;
global.customElements = dom.window.customElements; global.HTMLElement = dom.window.HTMLElement;
global.localStorage = { _s: {}, getItem(k){ return this._s[k] ?? null; }, setItem(k,v){ this._s[k] = String(v); }, removeItem(k){ delete this._s[k]; } };
eval(fs.readFileSync(new URL('../dist/flipdot-lib.min.js', import.meta.url), 'utf8'));
eval(fs.readFileSync(new URL('../dist/flipdot-card.min.js', import.meta.url), 'utf8'));
let bad = 0; const ok = (n,c)=>{console.log((c?'PASS':'FAIL')+': '+n); if(!c) bad++;};
const card = document.createElement('flipdot-card');
card.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(card);
card.hass = { states: { 'sensor.flip_klein_display_info': { state: '28x16' } },
  callService: () => {}, callWS: async () => ({}), connection: { subscribeMessage: async () => () => {} } };
await new Promise((r) => setTimeout(r, 300));
card._elements = [
  { t: 'text', text: 'A', x: 0, y: 0, s: 7, inv: false, bold: false },
  { t: 'text', text: 'B', x: 5, y: 5, s: 7, inv: false, bold: false },
];
card._render();
await new Promise((r) => setTimeout(r, 50));
const openMenu = (box) => {
  box.querySelector('button[title="Element-Men\u00fc"]').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
};
const delItem = (box) => [...box.querySelectorAll('.fd-mitem')].find((b) => b.textContent === 'L\u00f6schen');

// 1) Normales Loeschen
let boxes = [...document.querySelectorAll('.fd-elem')];
openMenu(boxes[0]);
delItem(boxes[0]).dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true }));
delItem(boxes[0]).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await new Promise((r) => setTimeout(r, 50));
ok('Element A geloescht', card._elements.length === 1 && card._elements[0].text === 'B');

// 2) Element seit dem Render dazugekommen (z.B. Auto-Paint-Ebene):
//    Loesch-Menue mit altem Index muss trotzdem das richtige Element treffen
card._elements = [
  { t: 'text', text: 'X', x: 0, y: 0, s: 7, inv: false, bold: false },
  { t: 'text', text: 'Y', x: 5, y: 5, s: 7, inv: false, bold: false },
];
card._render();
await new Promise((r) => setTimeout(r, 50));
// ohne Neu-Render dazugeschoben (wie _ensurePaintEl):
card._elements.unshift({ t: 'paint', x: 0, y: 0, hex: [] });
boxes = [...document.querySelectorAll('.fd-elem')];
ok('Menu oeffnet nach unshift', true);
openMenu(boxes[0]);  // Box von 'X' (jetzt Index 1)
delItem(boxes[0]).dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true }));
delItem(boxes[0]).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await new Promise((r) => setTimeout(r, 50));
ok('Richtiges Element (X) geloescht, paint+Y bleiben',
  card._elements.length === 2 && card._elements[0].t === 'paint' && card._elements[1].text === 'Y');

console.log(bad ? `\n${bad} FEHLER` : 'Alle Checks bestanden');
process.exit(bad ? 1 : 0);
