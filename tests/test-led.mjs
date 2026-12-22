// Test: Action 1 LED-Modus (Farbe, Helligkeit, Effekt) in der Karte
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/bundletest/');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document;
global.customElements = dom.window.customElements; global.HTMLElement = dom.window.HTMLElement;
global.localStorage = { _s: {}, getItem(k){ return this._s[k] ?? null; }, setItem(k,v){ this._s[k] = String(v); }, removeItem(k){ delete this._s[k]; } };
eval(fs.readFileSync(new URL('../dist/flipdot-lib.min.js', import.meta.url), 'utf8'));
eval(fs.readFileSync(new URL('../dist/flipdot-card.min.js', import.meta.url), 'utf8'));
let bad = 0;
const ok = (n, c) => { console.log((c?'PASS':'FAIL')+': '+n); if(!c) bad++; };
const calls = [];
const fakeHass = () => ({ states: {
  'sensor.flip_klein_display_info': { state: '28x16' },
  'update.esp_flip_klein_firmware': { state: 'off', attributes: {} },
  'switch.flip_klein_display_clock': { state: 'off' },
  'switch.flip_klein_display_blink': { state: 'off' },
  'number.flip_klein_display_update_interval': { state: '5' },
  'number.flip_klein_alert_count': { state: '5' },
  'number.flip_klein_alert_speed': { state: '600' },
  'light.flip_klein_esp_led_strip1': { state: 'on',
    attributes: { effect_list: ['Twinkle', 'Rainbow', 'Pulse'] } },
  }, callService: (dom1, svc, data) => { calls.push({ dom1, svc, data }); },
  services: { esphome: {
    'esp_flip_klein_set_alert_led': {},
    'esp_flip_klein_set_alert_bitmap': {},
    'esp_flip_klein_draw_bitmap': {},
  } },
  callWS: async (m) => { if (m.type === 'lovelace/config') throw new Error('none'); if (m.type === 'lovelace/dashboards/create') return {}; if (m.type === 'lovelace/config/save') return {}; },
  connection: { subscribeMessage: async () => () => {} } });
const card = document.createElement('flipdot-card');
card.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(card);
card.hass = fakeHass();
await new Promise((r) => setTimeout(r, 300));

// 1) Stub-Konfiguration enthält den LED-Service
ok('Stub: action_led_service', card._cfg.action_led_service === 'esp_flip_klein_set_alert_led');

// 2) LED-Defaults
ok('LED-Default rgb 255,0,0', card._alertCfg.led.rgb === '255,0,0');
ok('LED-Default brightness 255', card._alertCfg.led.brightness === 255);
ok('LED-Default effect leer', card._alertCfg.led.effect === '');

// 3) UI in der Action-1-Zeile: Farb-, Helligkeits-Input + Effekt-Select
const colInp = [...document.querySelectorAll('input[type="color"]')][0];
ok('Farb-Input vorhanden', !!colInp);
ok('Farb-Default #ff0000', colInp && colInp.value === '#ff0000');
const nums = [...document.querySelectorAll('input[type="number"]')];
const briInp = nums.find((i) => i.min === '1' && i.max === '255');
ok('Helligkeits-Input (1..255, Wert 255)', briInp && briInp.value === '255');
const fxSel = [...document.querySelectorAll('select')].find((s) =>
  [...s.options].some((o) => o.value === 'Rainbow'));
ok('Effekt-Select mit Effektliste', !!fxSel);
ok('Effekt-Optionen: keiner + 3 Effekte', fxSel && fxSel.options.length === 4);
ok('Effekt-Default (kein Effekt)', fxSel && fxSel.value === '');

// 4) Farbe aendern -> Service-Aufruf + Persistenz
if (colInp) {
  colInp.value = '#00ff80';
  colInp.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
}
const ledCall = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').pop();
ok('set_alert_led mit rgb 0,255,128', ledCall && ledCall.data.rgb === '0,255,128');
ok('Persistenz in flipdot-alert', JSON.parse(localStorage.getItem('flipdot-alert')).led.rgb === '0,255,128');

// 5) Effekt waehlen -> Service mit Effekt
if (fxSel) {
  fxSel.value = 'Rainbow';
  fxSel.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
}
const ledCall2 = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').pop();
ok('set_alert_led mit Effekt Rainbow', ledCall2 && ledCall2.data.effect === 'Rainbow');
ok('Brightness im Payload 255', ledCall2 && ledCall2.data.brightness === 255);

// 6) Helligkeit aendern -> begrenzt + im Payload
if (briInp) {
  briInp.value = '999';
  briInp.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
}
const ledCall3 = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').pop();
ok('Helligkeit auf 255 begrenzt', ledCall3 && ledCall3.data.brightness === 255);

// 7) Cloud-Apply ohne LED-Angabe haelt lokale LED-Config
const ledBefore = JSON.stringify(card._alertCfg.led);
card._cloudApply({ elements: [], layouts: {}, bmps: {},
  alert: { count: 7, speed: 400 }, ts: 1 });
ok('Cloud-Apply uebernimmt LED-Config', JSON.stringify(card._alertCfg.led) === ledBefore);
ok('Cloud-Apply uebernimmt count/speed', card._alertCfg.count === 7 && card._alertCfg.speed === 400);
await new Promise((r) => setTimeout(r, 100));

// 8) Fehlende Firmware (Service nicht registriert): KEIN Aufruf, kein Toast
const before = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').length;
delete card.hass.services.esphome['esp_flip_klein_set_alert_led'];
card._syncAlertCfg();
await new Promise((r) => setTimeout(r, 50));
ok('Kein set_alert_led ohne Firmware-Service', calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').length === before);

console.log(bad ? `\n${bad} FEHLER` : '\nAlle Checks bestanden');
process.exit(bad ? 1 : 0);
