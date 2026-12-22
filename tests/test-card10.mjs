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
eval(fs.readFileSync('/tmp/flipdot-card.newE.min.js', 'utf8'));
let bad = 0;
const ok = (n, c) => { console.log((c?'PASS':'FAIL')+': '+n); if(!c) bad++; };
let storeCfg = { title: 'Flipdot Sync', views: [], _flipdot: { elements: [], layouts: { Alarm: { els: [], paint: [] }, UHR: { els: [], paint: [] }, Zweite: { els: [], paint: [] } }, bmps: {}, alert: null, ts: 1000 } };
const fakeHass = () => ({ states: {
  'sensor.flip_klein_display_info': { state: '28x16' },
  'update.esp_flip_klein_firmware': { state: 'off', attributes: {} },
  'switch.flip_klein_display_clock': { state: 'off' },
  'switch.flip_klein_display_blink': { state: 'off' },
  'number.flip_klein_display_update_interval': { state: '5' },
  'number.flip_klein_alert_count': { state: '5' },
  'number.flip_klein_alert_speed': { state: '600' },
}, callService: () => {},
  callWS: async (msg) => {
    if (msg.type === 'lovelace/config') return JSON.parse(JSON.stringify(storeCfg));
    if (msg.type === 'lovelace/dashboards/create') { storeCfg = { title: 'Flipdot Sync', views: [] }; return {}; }
    if (msg.type === 'lovelace/config/save') { storeCfg = msg.config; return {}; }
  },
  connection: { subscribeMessage: async () => () => {} } });
const el = document.createElement('flipdot-card');
el.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(el);
el.hass = fakeHass();
await new Promise((r) => setTimeout(r, 300));
const deep = (s, r) => { let o = [...r.querySelectorAll(s)]; for (const e of r.querySelectorAll('*')) e.shadowRoot && (o = o.concat(deep(s, e.shadowRoot))); return o; };
// 1) Dropdown bleibt beim Laden einer anderen Vorlage auf der Auswahl
const sel = [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'Zweite'));
sel.value = 'Zweite';
sel.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
const load = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Laden');
load.click();
await new Promise((r) => setTimeout(r, 100));
const sel2 = [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'Zweite'));
ok('Dropdown bleibt nach Laden auf Auswahl', sel2.value === 'Zweite');
// 2) Loeschen eines Elements + Cloud-Poll revertiert nicht innerhalb 10s
el._elements.push({ t: 'text', text: 'WEG DAMIT', x: 0, y: 0, s: 7 });
el._saveElements();
el._render();
await new Promise((r) => setTimeout(r, 100));
const menuBtn = [...document.querySelectorAll('button')].find((b) => (b.title || '').includes('Element-Men'));
ok('Menue-Button gefunden', !!menuBtn);
menuBtn.click();
const delItem = [...document.querySelectorAll('.fd-mitem')].find((b) => b.textContent === 'L\u00f6schen');
delItem.click();
await new Promise((r) => setTimeout(r, 100));
ok('Element geloescht', !el._elements.some((e) => e.text === 'WEG DAMIT'));
// Guard: letzte lokale Aenderung < 10s -> Poll ueberspringt; Delete wurde in die Cloud gespeichert
ok('Guard aktiv (letzte Aenderung < 10s)', Date.now() - el._lastLocalChange < 10000);
await new Promise((r) => setTimeout(r, 1500));  // Cloud-Sync-Debounce (1200ms) abwarten
ok('Loeschen in Cloud gespeichert (ts gestiegen, Element weg)', storeCfg._flipdot.ts > 1000 && !((storeCfg._flipdot.elements||[]).some((e) => e.text === 'WEG DAMIT')));
console.log(bad === 0 ? 'ALLE CHECKS PASS' : bad + ' FAIL');
process.exit(bad ? 1 : 0);
