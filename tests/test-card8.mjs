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
const el = document.createElement('flipdot-card');
el.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(el);
el.hass = fakeHass();
await new Promise((r) => setTimeout(r, 250));
// Toast-Element existiert nach dem ersten Toast
el._toast('Test');
let t = el._elsStatus.stMsg;
ok('Meldung in Statusleiste', !!t && t.className.includes('fd-stmsg'));
ok('Meldung sichtbar (on)', t.classList.contains('on'));
ok('Meldungs-Text', t.textContent === 'Test');
// Speichern-Button: neue + vorhandene Layouts
const buttons = [...document.querySelectorAll('button')];
const save = buttons.find((b) => b.textContent === 'Speichern');
const nameInp = document.querySelector('input[placeholder="Name"]');
const sel = [...document.querySelectorAll('select')].find((s) => s.className.includes('fd-sl') && [...s.options].some((o) => o.value === 'Action 1'));
ok('Speichern-Button gefunden', !!save && !!nameInp && !!sel);
sel.value = 'Action 1';
save.click();
await new Promise((r) => setTimeout(r, 50));
ok('Action-1-Speichern Meldung', el._elsStatus.stMsg.textContent.includes('Action-1-Vorlage') && el._elsStatus.stMsg.textContent.includes('ESP'));
nameInp.value = 'MeinLayout';
sel.value = 'Action 1';  // ohne Namen waehlt der Code? nein: Name gewinnt
save.click();
await new Promise((r) => setTimeout(r, 50));
ok('Neues Layout: gespeichert', el._elsStatus.stMsg.textContent.includes('gespeichert') && el._elsStatus.stMsg.textContent.includes('MeinLayout'));
save.click();
await new Promise((r) => setTimeout(r, 50));
ok('Vorhandenes Layout: ueberschrieben', el._elsStatus.stMsg.textContent.includes('berschrieben') && el._elsStatus.stMsg.textContent.includes('MeinLayout'));
// Laden-Toast
const load = buttons.find((b) => b.textContent === 'Laden');
sel.value = 'Action 1';
load.click();
await new Promise((r) => setTimeout(r, 50));
ok("Laden Toast", el._elsStatus.stMsg.textContent.includes('geladen'));
// Loeschen-Toast bei Alarm (nicht loeschbar)
const del = buttons.find((b) => b.textContent === 'L\u00f6schen');
sel.value = 'Action 1';
del.click();
await new Promise((r) => setTimeout(r, 50));
ok("Action-1 nicht loeschbar", el._elsStatus.stMsg.textContent.includes('feste Vorlage'));
ok('Action 1 existiert noch', el._loadLS('flipdot-layouts', {})['Action 1'] !== undefined);
console.log(bad === 0 ? 'ALLE CHECKS PASS' : bad + ' FAIL');
process.exit(bad ? 1 : 0);
