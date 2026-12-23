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
eval(fs.readFileSync(new URL('../dist/flipdot-card.min.js', import.meta.url), 'utf8'));
const ok = (n, c) => { console.log((c?'PASS':'FAIL')+': '+n); if(!c) bad++; };
let bad = 0;
const svc = [];

// ---- Cloud-Sync-Simulation ----
// WS-Fake: Dashboard "flipdot-store" existiert mit einem Cloud-Stand
let storeCfg = { title: 'Flipdot Sync', views: [], _flipdot: {
  elements: [{ t: 'text', text: 'VOM HANDY', x: 0, y: 0, s: 7 }],
  layouts: { Alarm: { els: [{ t: 'text', text: '! 42 !', x: 0, y: 4, s: 7 }], paint: [] }, Test: { els: [], paint: [] } },
  bmps: {}, alert: { count: 7, speed: 400 }, ts: 1700000000000 } };
const wsCalls = [];
const fakeHass = () => ({
  states: {
    'sensor.flip_klein_display_info': { state: '28x16' },
    'update.esp_flip_klein_firmware': { state: 'off', attributes: {} },
    'switch.flip_klein_display_clock': { state: 'off' },
    'switch.flip_klein_display_blink': { state: 'off' },
    'number.flip_klein_display_update_interval': { state: '5' },
    'number.flip_klein_alert_count': { state: '5' },
    'number.flip_klein_alert_speed': { state: '600' },
  },
  callService: (d, s, data) => svc.push([d, s, data]),
  callWS: async (msg) => {
    wsCalls.push(msg.type);
    if (msg.type === 'lovelace/config') return JSON.parse(JSON.stringify(storeCfg));
    if (msg.type === 'lovelace/config/save') { storeCfg = JSON.parse(JSON.stringify(msg.config)); return {}; }
    if (msg.type === 'lovelace/dashboards/create') { storeCfg = { title: 'Flipdot Sync', views: [] }; return {}; }
    throw new Error('unknown ws');
  },
  connection: { subscribeMessage: async () => () => {} },
});

// 1) Geraet A (Handy): Cloud-Stand wird geladen und angewendet
const a = document.createElement('flipdot-card');
a.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(a);
a.hass = fakeHass();
await new Promise((r) => setTimeout(r, 300));
ok('Cloud-Stand geladen (Element ersetzt)', a._elements.length === 1 && a._elements[0].text === 'VOM HANDY');
ok('Cloud-Layouts angewendet', a._loadLS('flipdot-layouts', {}).Test !== undefined);
ok('Alarm-Layout aus Cloud (migriert zu Action 1)', a._loadLS('flipdot-layouts', {})['Action 1'].els[0].text === '! 42 !');
ok('Alert-Cfg aus Cloud', a._alertCfg.count === 7 && a._alertCfg.speed === 400);
ok('WS lovelace/config wurde gerufen', wsCalls.includes('lovelace/config'));

// 2) Geraet A aendert etwas -> _saveLS triggert entprellten Cloud-Save
a._saveLS('flipdot-layouts', Object.assign(a._loadLS('flipdot-layouts', {}), { Neues: { els: [{ t: 'text', text: 'X', x: 0, y: 0, s: 7 }], paint: [] } }));
await new Promise((r) => setTimeout(r, 1800));  // Debounce 1200ms
ok('Cloud-Save nach Aenderung (lovelace/config/save)', storeCfg._flipdot.layouts.Neues !== undefined);
ok('Cloud-Save behaelt Elemente', storeCfg._flipdot.elements[0].text === 'VOM HANDY');
ok('Nach Save kein erneutes Anwenden (ts gleich)', a._appliedTs === storeCfg._flipdot.ts);

// 3) Geraet B (Laptop, leerer localStorage) sieht denselben Stand
const b = document.createElement('flipdot-card');
b.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(b);
b.hass = fakeHass();
await new Promise((r) => setTimeout(r, 300));
ok('Geraet B erhaelt Layout "Neues"', b._loadLS('flipdot-layouts', {}).Neues !== undefined);
ok('Geraet B erhaelt Element', b._elements[0].text === 'VOM HANDY');

// 4) Ohne bestehendes Dashboard: Auto-Create + Upload des lokalen Stands
storeCfg = null;
let created = false;
const fakeHass2 = () => { const h = fakeHass(); h.callWS = async (msg) => {
  wsCalls.push(msg.type);
  if (msg.type === 'lovelace/config') { if (!storeCfg) throw new Error('config_not_found'); return { config: storeCfg }; }
  if (msg.type === 'lovelace/dashboards/create') { created = true; storeCfg = { title: 'Flipdot Sync', views: [] }; return {}; }
  if (msg.type === 'lovelace/config/save') { storeCfg = msg.config; return {}; }
  throw new Error('unknown ws');
}; return h; };
localStorage.removeItem('flipdot-elements');
localStorage.removeItem('flipdot-layouts');
const c = document.createElement('flipdot-card');
c.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(c);
c.hass = fakeHass2();
await new Promise((r) => setTimeout(r, 100));
const elCount = document.querySelectorAll('flipdot-card').length;
await new Promise((r) => setTimeout(r, 1800));
ok('Dashboard automatisch angelegt', created === true);
ok('Lokaler Stand hochgeladen', storeCfg && storeCfg._flipdot && Array.isArray(storeCfg._flipdot.elements) && storeCfg._flipdot.layouts && storeCfg._flipdot.layouts['Action 1']);

console.log(bad === 0 ? 'ALLE CHECKS PASS' : bad + ' FAIL');
process.exit(bad === 0 ? 0 : 1);
