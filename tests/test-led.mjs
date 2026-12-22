// Test: Action 1 LED-Modus ueber die Fake-Lampe (light.flip_klein_action_1_led)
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
const states = {
  'sensor.flip_klein_display_info': { state: '28x16' },
  'update.esp_flip_klein_firmware': { state: 'off', attributes: {} },
  'switch.flip_klein_display_clock': { state: 'off' },
  'switch.flip_klein_display_blink': { state: 'off' },
  'number.flip_klein_display_update_interval': { state: '5' },
  'number.flip_klein_alert_count': { state: '5' },
  'number.flip_klein_alert_speed': { state: '600' },
  'light.flip_klein_action_1_led': { state: 'on', attributes: {
    rgb_color: [255, 0, 0], brightness: 128, effect: 'Rainbow',
    effect_list: ['Pulse', 'Flicker', 'Random'] } },
};
const fakeHass = (opt = {}) => ({ states,
  callService: (dom1, svc, data) => { calls.push({ dom1, svc, data }); },
  services: { esphome: opt.noLedSvc ? {} : { 'esp_flip_klein_set_alert_led': {} } },
  callWS: async (m) => { if (m.type === 'lovelace/config') throw new Error('none'); if (m.type === 'lovelace/dashboards/create') return {}; if (m.type === 'lovelace/config/save') return {}; },
  connection: { subscribeMessage: async () => () => {} } });
const card = document.createElement('flipdot-card');
card.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(card);
card.hass = fakeHass();
await new Promise((r) => setTimeout(r, 300));

// 1) Stub
ok('Stub: action_led_entity', card._cfg.action_led_entity === 'light.flip_klein_action_1_led');

// 2) UI: kein rohes Farb-/Helligkeits-Input, kein Effekt-Select mehr
ok('Kein Farb-Input mehr', ![...document.querySelectorAll('input[type="color"]')].length);
ok('Kein Effekt-Select mehr', ![...document.querySelectorAll('select')].some((s) =>
  [...s.options].some((o) => o.value === 'Rainbow')));

// 3) Chip zeigt Zustand der Fake-Lampe
const chip = card._ledChip;
ok('LED-Chip vorhanden', !!chip);
ok('Chip Text nur "LED"', chip && chip.textContent === 'LED');
ok('Chip dauerhaft gelb (kein dyn. Hintergrund)', chip && chip.style.background === '');

// 4) Chip-Klick -> hass-more-info mit Fake-Lampe
let moreInfo = null;
card.addEventListener('hass-more-info', (e) => { moreInfo = e.detail; });
if (chip) chip.click();
ok('hass-more-info mit Fake-Lampe', moreInfo && moreInfo.entityId === 'light.flip_klein_action_1_led');

// 5) Erster Sync pusht Zustand per set_alert_led
await new Promise((r) => setTimeout(r, 50));
const led = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led');
ok('set_alert_led aufgerufen', led.length === 1);
ok('Payload color 255,0,0', led[0] && led[0].data.color === '255,0,0');
ok('Payload brightness 128', led[0] && led[0].data.brightness === 128);
ok('Payload effect Rainbow', led[0] && led[0].data.effect === 'Rainbow');

// 6) Statusaenderung der Fake-Lampe -> neuer Push (Dedup: nur bei Aenderung)
states['light.flip_klein_action_1_led'] = { state: 'on', attributes: {
  rgb_color: [0, 255, 80], brightness: 200, effect: '', effect_list: ['Pulse'] } };
card.hass = fakeHass();  // setzt set hass -> _syncDynamic -> _syncActionLed
await new Promise((r) => setTimeout(r, 50));
const led2 = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led');
ok('Zweiter Push nach Aenderung', led2.length === 2);
ok('Neuer Payload 0,255,80 / 200 / kein Effekt',
  led2[1] && led2[1].data.color === '0,255,80' && led2[1].data.brightness === 200 && led2[1].data.effect === '');
ok('Chip bleibt "LED"', chip && chip.textContent === 'LED');

// 7) Keine Aenderung -> kein weiterer Push (Dedup)
card.hass = fakeHass();
await new Promise((r) => setTimeout(r, 50));
ok('Dedup: kein dritter Push', calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').length === 2);

// 8) Lampe aus -> Helligkeit 1, Effekt leer, Chip "aus"
states['light.flip_klein_action_1_led'] = { state: 'off', attributes: { effect_list: ['Pulse'] } };
card.hass = fakeHass();
await new Promise((r) => setTimeout(r, 50));
const led3 = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led');
ok('Aus: Push mit brightness 1, kein Effekt',
  led3.length === 3 && led3[2].data.brightness === 1 && led3[2].data.effect === '');
ok('Chip bleibt bei "aus" dennoch "LED"', chip && chip.textContent === 'LED');

// 9) Service fehlt (alte Firmware): KEIN Aufruf
states['light.flip_klein_action_1_led'] = { state: 'on', attributes: {
  rgb_color: [10, 20, 30], brightness: 100, effect: '', effect_list: ['Pulse'] } };
card.hass = fakeHass({ noLedSvc: true });
await new Promise((r) => setTimeout(r, 50));
ok('Kein Push ohne Firmware-Service', calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').length === 3);

// 10) Entity fehlt: Chip "nicht verfuegbar", kein Push
delete states['light.flip_klein_action_1_led'];
card.hass = fakeHass();
await new Promise((r) => setTimeout(r, 50));
ok('Chip bleibt auch ohne Entity "LED"', chip && chip.textContent === 'LED');

// 11) Start-Klick: LED-Config wird IMMER gepusht (Dedup umgangen) -
// nach ESP-Reboot/Flash hat der ESP die Globals vergessen.
const before = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').length;
states['light.flip_klein_action_1_led'] = { state: 'on', attributes: {
  rgb_color: [10, 20, 30], brightness: 100, effect: 'Strobe', effect_list: ['Strobe'] } };
card.hass = fakeHass();
await new Promise((r) => setTimeout(r, 50));
const afterSync = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').length;
const presses = calls.filter((c) => c.dom1 === 'button' && c.svc === 'press').length;
const startBtn = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Start');
ok('Start-Button vorhanden', !!startBtn);
if (startBtn) startBtn.click();
await new Promise((r) => setTimeout(r, 50));
const afterClick = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').length;
ok('Start: LED-Push ohne Zustandsaenderung (force)', afterClick === afterSync + 1);
ok('Start: Button gedrueckt', calls.filter((c) => c.dom1 === 'button' && c.svc === 'press').length === presses + 1);
const lastPush = calls.filter((c) => c.svc === 'esp_flip_klein_set_alert_led').pop();
ok('Start: Push mit aktuellem Effekt Strobe', lastPush && lastPush.data.effect === 'Strobe');

console.log(bad ? `\n${bad} FEHLER` : '\nAlle Checks bestanden');
process.exit(bad ? 1 : 0);
