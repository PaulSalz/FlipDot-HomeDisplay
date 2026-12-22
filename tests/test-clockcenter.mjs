// Test: Uhr um den Doppelpunkt verankert (wandert nicht bei breiten/schmalen Ziffern)
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('/tmp/bundletest/');
const dom = new (require('jsdom').JSDOM)('<!doctype html><html><body></body></html>', { runScripts: 'outside-only' });
global.window = dom.window; global.document = dom.window.document;
global.customElements = dom.window.customElements; global.HTMLElement = dom.window.HTMLElement;
global.localStorage = { _s: {}, getItem(k){ return this._s[k] ?? null; }, setItem(k,v){ this._s[k] = String(v); }, removeItem(k){ delete this._s[k]; } };
eval(fs.readFileSync(new URL('../dist/flipdot-lib.min.js', import.meta.url), 'utf8'));
const L = window.FLIPDOT_LIB;
const W = 28, H = 16;
const mk = () => { const g = []; for (let y=0;y<H;y++) g.push(new Array(W).fill(false)); return g; };
const colSig = (g, fromX) => { const c = []; for (let x=fromX;x<W;x++){ let v=false; for(let y=0;y<H;y++) if (g[y][x]) v=true; c.push(v);} return c.join(''); };
const leftInk = (g) => { for (let x=0;x<W;x++){ for(let y=0;y<H;y++) if (g[y][x]) return x; } return -1; };
let bad = 0; const ok = (n,c)=>{console.log((c?'PASS':'FAIL')+': '+n); if(!c) bad++;};

// 1) Doppelpunkt + Minuten sitzen pixelgenau fest
const g1 = mk(); L.drawClock(g1, W, H, '10:00', 14, 5, 7, false, false);
const g2 = mk(); L.drawClock(g2, W, H, '9:59',  14, 5, 7, false, false);
ok('Doppelpunkt+Minuten fest an x=14', colSig(g1,14) === colSig(g2,14));
// 2) Breitere Ziffern erweitern sich nach LINKS
ok('linke Kante wandert nach links', leftInk(g1) < leftInk(g2));
// 3) Ohne Doppelpunkt: identisch zu drawText
const g3 = mk(); L.drawClock(g3, W, H, '1231', 5, 5, 7, false, false);
const g4 = mk(); L.drawText(g4, W, H, '1231', 5, 5, 7, false, false);
ok('ohne ":" identisch zu drawText', colSig(g3,0) === colSig(g4,0));
// 4) Bold
const g5 = mk(); L.drawClock(g5, W, H, '12:00', 14, 5, 7, false, true);
const g6 = mk(); L.drawClock(g6, W, H, '1:00',  14, 5, 7, false, true);
ok('Bold: Doppelpunkt+Minuten fest', colSig(g5,14) === colSig(g6,14));
// 5) Invert-Box folgt dem verankerten Text (kein cutoff links)
const g7 = mk(); L.drawClock(g7, W, H, '12:00', 14, 5, 7, true, false);
ok('Invert: Box deckt Text komplett (links bis x<=4)', leftInk(g7) <= 4 && g7[5][14] === true);

// 6) Karte: Uhr-Element-Preview nutzt drawClock
eval(fs.readFileSync(new URL('../dist/flipdot-card.min.js', import.meta.url), 'utf8'));
const card = document.createElement('flipdot-card');
card.setConfig({ type: 'custom:flipdot-card' });
document.body.appendChild(card);
card.hass = { states: { 'sensor.flip_klein_display_info': { state: '28x16' } },
  callService: () => {}, callWS: async () => ({}), connection: { subscribeMessage: async () => () => {} } };
await new Promise((r) => setTimeout(r, 200));
card._elements = [{ t: 'clock', fmt: '%H:%M', x: 14, y: 5, s: 7, inv: false, bold: false, upd: '60s' }];
card._clockDate = () => new Date(2026, 11, 22, 10, 0);
const eg1 = card._elemGrid(false);
card._clockDate = () => new Date(2026, 11, 22, 9, 59);
const eg2 = card._elemGrid(false);
ok('Karte: Uhr-Element um ":" verankert', colSig(eg1,14) === colSig(eg2,14));

console.log(bad ? `\n${bad} FEHLER` : 'Alle Checks bestanden');
process.exit(bad ? 1 : 0);
