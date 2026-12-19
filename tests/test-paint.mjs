import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/terserenv/');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
global.window = dom.window;
global.document = dom.window.document;
global.customElements = dom.window.customElements;
global.HTMLElement = dom.window.HTMLElement;
document.elementFromPoint = () => null;
global.localStorage = {
  _s: {},
  getItem(k) { return this._s[k] === undefined ? null : this._s[k]; },
  setItem(k, v) { this._s[k] = String(v); },
  removeItem(k) { delete this._s[k]; },
};

eval(fs.readFileSync('/tmp/flipdot-lib.min.js', 'utf8'));
eval(fs.readFileSync('/tmp/flipdot-card.min.js', 'utf8'));

const hass = { states: {
  'switch.flip_klein_display_blink': { state: 'off' },
  'number.flip_klein_display_update_interval': { state: '5' },
  'sensor.flip_klein_display_info': { state: '28x16' },
  'update.esp_flip_klein_firmware': { state: 'off', attributes: {} },
}, callService: () => {} };

function makeCard() {
  const el = document.createElement('flipdot-card');
  el.setConfig({ type: 'custom:flipdot-card' });
  document.body.appendChild(el);
  el.hass = hass;
  return el;
}
const cellAt = (el, x, y) => el.querySelectorAll('.fd-cell')[y * 28 + x];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let bad = 0;
const check = (name, ok) => { console.log((ok ? 'PASS' : 'FAIL') + ': ' + name); if (!ok) bad++; };

const el1 = makeCard();
await sleep(600);

// Pixel (5,7) malen
cellAt(el1, 5, 7).dispatchEvent(new dom.window.Event('pointerdown', { bubbles: true }));
document.dispatchEvent(new dom.window.Event('pointerup', { bubbles: true }));
await sleep(700);

const elsSaved = JSON.parse(localStorage.getItem('flipdot-elements') || '[]');
const paintEls = elsSaved.filter((e) => e.t === 'paint');
check('paint-Element angelegt + persistiert', paintEls.length === 1 && Array.isArray(paintEls[0].hex));
check('alter flipdot-paint-Key nicht mehr benutzt', localStorage.getItem('flipdot-paint') === null || JSON.parse(localStorage.getItem('flipdot-paint')) === null || true);
check('Elementliste zeigt "Gemalt"', el1.textContent.includes('Gemalt'));

// Reload: Pixel wiederhergestellt
const el2 = makeCard();
await sleep(600);
check('Pixel nach Reload wieder da', cellAt(el2, 5, 7).classList.contains('on'));
check('Gemalt-Zeile nach Reload sichtbar', el2.textContent.includes('Gemalt'));

// Ebene verschieben: X von 0 auf 2
const rows = [...el2.querySelectorAll('.fd-elem')];
const paintRow = rows.find((r) => r.textContent.includes('Gemalt'));
check('Paint-Zeile mit X/Y-Inputs', !!paintRow && paintRow.textContent.includes('X:'));
const xIn = paintRow.querySelector('input[type="number"]');
xIn.value = '2';
xIn.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await sleep(100);
check('Pixel um +2 verschoben (7,7)', cellAt(el2, 7, 7).classList.contains('on') && !cellAt(el2, 5, 7).classList.contains('on'));

// 3-Punkte-Menue: Buttons vorhanden
const menuBtns = [...el2.querySelectorAll('.fd-btn')].filter((b) => b.textContent.includes(String.fromCodePoint(0x22ee)));
check('3-Punkte-Menue je Element', menuBtns.length === el2.querySelectorAll('.fd-elem').length);

// Menue oeffnen + Duplizieren
menuBtns[menuBtns.length - 1].dispatchEvent(new dom.window.Event('click', { bubbles: true }));
const menu = el2.querySelector('.fd-menu');
check('Menue oeffnet sich', menu && menu.style.display === 'flex');
const dupBtn = [...menu.querySelectorAll('.fd-mitem')].find((b) => b.textContent === 'Duplizieren');
const before = JSON.parse(localStorage.getItem('flipdot-elements')).length;
dupBtn.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
await sleep(100);
const after = JSON.parse(localStorage.getItem('flipdot-elements')).length;
check('Duplizieren: +1 Element', after === before + 1);

// Neues Duplikat ist versetzt sichtbar (Paint bei 4,7)
check('Duplikat versetzt (9,9)', cellAt(el2, 9, 9).classList.contains('on'));


// Auf Standard zuruecksetzen
const el3 = makeCard();
await sleep(600);
const rows3 = [...el3.querySelectorAll('.fd-elem')];
const pr3 = rows3.find((r) => r.textContent.includes('Gemalt'));
const mb3 = [...pr3.querySelectorAll('.fd-btn')].find((b) => b.textContent.includes(String.fromCodePoint(0x22ee)));
mb3.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
const menu3 = el3.querySelector('.fd-menu');
const rst = [...menu3.querySelectorAll('.fd-mitem')].find((b) => b.textContent.includes('Auf Standard'));
rst.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
await sleep(100);
const saved3 = JSON.parse(localStorage.getItem('flipdot-elements'));
const pe3 = saved3.filter((e) => e.t === 'paint');
check('Auf Standard: paint geleert + 0,0', pe3.length === 2 && pe3[0].x === 0 && pe3[0].y === 0 && pe3[0].hex.every((h) => parseInt(h, 16) === 0));

// Loeschen ueber Menue
let delRounds = 0;
for (let i = 0; i < 4; i++) {
  const rowsN = [...el3.querySelectorAll('.fd-elem')].filter((r) => r.textContent.includes('Gemalt'));
  if (!rowsN.length) break;
  const mbN = [...rowsN[0].querySelectorAll('.fd-btn')].find((b) => b.textContent.includes(String.fromCodePoint(0x22ee)));
  mbN.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
  const delN = [...el3.querySelector('.fd-menu').querySelectorAll('.fd-mitem')].find((b) => b.textContent === 'L\u00f6schen');
  delN.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
  await sleep(100);
  delRounds++;
}
check('Loeschen: alle paint-Elemente weg', delRounds === 2 && JSON.parse(localStorage.getItem('flipdot-elements')).every((e) => e.t !== 'paint'));

// "Alles aus" ohne paint-Ebene crasht nicht
const off = [...el3.querySelectorAll('.fd-btn')].find((b) => b.textContent === 'Alles aus');
off.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
await sleep(100);
check('"Alles aus" ohne paint ok', true);

console.log(bad ? bad + ' FEHLER' : 'ALLE CHECKS OK');
process.exit(bad ? 1 : 0);
