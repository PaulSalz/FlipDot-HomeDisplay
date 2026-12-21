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
eval(fs.readFileSync('/tmp/flipdot-card.new5.min.js', 'utf8'));
const ok = (n, c) => { console.log((c?'PASS':'FAIL')+': '+n); if(!c) bad++; };
let bad = 0;
const calls = [];
// Migrationstest: altes alarm-Element in flipdot-elements
localStorage.setItem('flipdot-elements', JSON.stringify([{ t: 'text', text: 'Hi', x: 0, y: 0, s: 7 }, { t: 'alert', text: '! 180 !', count: 9, speed: 400 }]));
const el = document.createElement('flipdot-card');
el.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(el);
el.hass = { states: {
  'sensor.flip_klein_display_info': { state: '28x16' },
  'update.esp_flip_klein_firmware': { state: 'off', attributes: {} },
  'switch.flip_klein_display_clock': { state: 'off' },
  'switch.flip_klein_display_blink': { state: 'off' },
  'number.flip_klein_display_update_interval': { state: '5' },
  'number.flip_klein_alert_count': { state: '5' },
  'number.flip_klein_alert_speed': { state: '600' },
}, callService: (d, s, data) => calls.push([d, s, data]), connection: { subscribeMessage: async () => () => {} } };
await new Promise((r) => setTimeout(r, 400));
ok('Alarm-Element aus Liste migriert/entfernt', !el._elements.some(e => e.t === 'alert'));
ok('Kein Alarm-Block in Elemente-Liste', ![...el.querySelectorAll('.fd-elem')].some(r => r.textContent.trim().startsWith('Alarm')));
// Layout-Liste hat festen Eintrag "Alarm"
const laySel = [...el.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'Alarm'));
ok('Fester Eintrag "Alarm" in Layout-Liste', !!laySel);
// Einstellungen: Blink-Steuerung neben dem !180!-Button
const alarmBtn = [...el.querySelectorAll('.fd-btn')].find(b => b.textContent === '!180!');
ok('Alarm-Button vorhanden', !!alarmBtn);
const nums = [...alarmBtn.closest('.fd-flex').querySelectorAll('input[type=number]')];
ok('Anzahl+Speed neben Button', nums.length === 2 && nums[0].value === '5' && nums[1].value === '600');
// Count aendern -> number.set_value + localStorage
nums[0].value = '12';
nums[0].dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 100));
ok('Alert Count 12 gesetzt', calls.some(([d,s,dt]) => d==='number' && s==='set_value' && dt.entity_id==='number.flip_klein_alert_count' && dt.value===12));
ok('In localStorage persistiert', JSON.parse(localStorage.getItem('flipdot-alert')).count === 12);
// Auto-Push der Alarm-Bitmap (Vorlage "Alarm" mit Linien + !180 !)
const bmp = calls.find(([d,s]) => d==='esphome' && s==='esp_flip_klein_set_alert_bitmap');
ok('Alarm-Bitmap gepusht', !!bmp && bmp[2].rows[0]==='fffffff0' && bmp[2].rows[15]==='fffffff0');
// Alarm-Button feuert
alarmBtn.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
ok('button.press', calls.some(([d,s,dt]) => d==='button' && s==='press' && dt.entity_id==='button.flip_klein_display_alarm'));
console.log(bad ? 'FEHLER: ' + bad : 'ALLE CHECKS OK');
process.exit(bad ? 1 : 0);
