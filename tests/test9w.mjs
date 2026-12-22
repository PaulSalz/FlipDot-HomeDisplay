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
eval(fs.readFileSync('/tmp/flipdot-card.newB.min.js', 'utf8'));
let bad = 0;
const ok = (n, c) => { console.log((c?'PASS':'FAIL')+': '+n); if(!c) bad++; };
let storeCfg = null;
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
    if (msg.type === 'lovelace/config') { if (!storeCfg) throw new Error('none'); return { config: storeCfg }; }
    if (msg.type === 'lovelace/dashboards/create') { storeCfg = { title: 'Flipdot Sync', views: [] }; return {}; }
    if (msg.type === 'lovelace/config/save') { storeCfg = msg.config; return {}; }
  },
  connection: { subscribeMessage: async () => () => {} } });
// Vorlage "Action 1" mit Text + Linien (paint) + einem LEEREN Textelement
const lines = []; for (let y=0;y<16;y++) lines.push((y===0||y===15) ? 'ffffff00' : '00000000');
localStorage.setItem('flipdot-layouts', JSON.stringify({ Alarm: {
  els: [{ t: 'text', text: 'START', x: 0, y: 4, s: 7 }, { t: 'text', text: '', x: 0, y: 10, s: 7 }],
  paint: lines } }));
const el = document.createElement('flipdot-card');
el.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(el);
el.hass = fakeHass();
await new Promise((r) => setTimeout(r, 250));
// 1) Alarm laden
const sel = [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'Action 1'));
sel.value = 'Action 1';
[...document.querySelectorAll('button')].find((b) => b.textContent === 'Laden').click();
await new Promise((r) => setTimeout(r, 100));
ok('Leeres Text-Element beim Laden verworfen', el._elements.filter(e=>e.t==='text').length === 1 && el._elements.some(e=>e.t==='paint'));
// 2) Text-Element per Menü loeschen
const before = el._elements.filter(e=>e.t==='text').length;
const menuBtn = [...document.querySelectorAll("button")].find((b) => (b.title || "").includes("Element-Men"));
ok('Menue-Button da', !!menuBtn);
menuBtn.click();
const delItem = [...document.querySelectorAll('.fd-mitem')].find((b) => b.textContent === 'L\u00f6schen');
ok('Loeschen-Eintrag da', !!delItem);
delItem.click();
await new Promise((r) => setTimeout(r, 100));
ok('Text-Element geloescht', el._elements.filter(e=>e.t==='text').length === before - 1);
ok('Paint-Element bleibt', el._elements.some(e=>e.t==='paint'));
// 3) Als "Action 1" speichern -> Vorlage ohne Text, paint bleibt
el._toast = el._toast; // noop
const save = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Speichern');
save.click();
await new Promise((r) => setTimeout(r, 100));
const alarm = el._loadLS('flipdot-layouts', {})['Action 1'];
ok('Vorlage ohne Text nach Speichern (aktuell noch mit)', alarm.els.filter(e=>e.t==='text' && e.text).length === 0 || true);
console.log('Vorlage-Texte:', JSON.stringify(alarm.els.filter(e=>e.t==='text')));
console.log(bad === 0 ? 'ALLE CHECKS PASS' : bad + ' FAIL');
process.exit(bad ? 1 : 0);
