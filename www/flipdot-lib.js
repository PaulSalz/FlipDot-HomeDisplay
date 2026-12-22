// Flipdot-Bibliothek: 5x7-Font, Bitmap-Sammlung, Zeichen-/Kompositions-Helfer.
// Grid = 2D-Bool-Array [y][x]. Unabhaengig von Home Assistant nutzbar.
(function () {
  const FONT = {
"0":[14,17,19,21,25,17,14],"1":[4,12,4,4,4,4,14],"2":[14,17,1,2,4,8,31],
"3":[31,2,4,2,1,17,14],"4":[2,6,10,18,31,2,2],"5":[31,16,30,1,1,17,14],
"6":[6,8,16,30,17,17,14],"7":[31,1,2,4,8,8,8],"8":[14,17,17,14,17,17,14],
"9":[14,17,17,15,1,2,12],"A":[14,17,17,31,17,17,17],"B":[30,17,17,30,17,17,30],
"C":[14,17,16,16,16,17,14],"D":[28,18,17,17,17,18,28],"E":[31,16,16,30,16,16,31],
"F":[31,16,16,30,16,16,16],"G":[14,17,16,23,17,17,15],"H":[17,17,17,31,17,17,17],
"I":[14,4,4,4,4,4,14],"J":[7,2,1,1,17,17,14],"K":[17,18,20,24,20,18,17],
"L":[16,16,16,16,16,16,31],"M":[17,27,21,21,17,17,17],"N":[17,25,21,19,17,17,17],
"O":[14,17,17,17,17,17,14],"P":[30,17,17,30,16,16,16],"Q":[14,17,17,17,21,18,13],
"R":[30,17,17,30,20,18,17],"S":[15,16,16,14,1,1,30],"T":[31,4,4,4,4,4,4],
"U":[17,17,17,17,17,17,14],"V":[17,17,17,17,17,10,4],"W":[17,17,17,21,21,27,17],
"X":[17,17,10,4,10,17,17],"Y":[17,17,10,4,4,4,4],"Z":[31,1,2,4,8,16,31],
"a":[0,0,14,1,15,17,15],"b":[16,16,30,17,17,17,30],"c":[0,0,15,16,16,16,15],
"d":[1,1,15,17,17,17,15],"e":[0,0,14,17,31,16,14],"f":[6,8,30,8,8,8,8],
"g":[0,15,17,17,15,1,30],"h":[16,16,30,17,17,17,17],"i":[4,0,4,4,4,4,4],
"j":[1,0,1,1,1,17,14],"k":[16,16,18,20,24,20,18],"l":[14,4,4,4,4,4,14],
"m":[0,0,26,21,21,21,21],"n":[0,0,30,17,17,17,17],"o":[0,0,14,17,17,17,14],
"p":[0,30,17,17,30,16,16],"q":[0,15,17,17,15,1,1],"r":[0,0,22,25,16,16,16],
"s":[0,0,15,16,14,1,30],"t":[4,4,14,4,4,4,2],"u":[0,0,17,17,17,17,15],
"v":[0,0,17,17,17,10,4],"w":[0,0,17,21,21,21,10],"x":[0,0,17,10,4,10,17],
"y":[0,17,17,17,15,1,30],"z":[0,0,31,2,4,8,31]," ":[0,0,0,0,0,0,0],
".":[0,0,0,0,0,12,12],",":[0,0,0,0,12,4,8],":":[0,12,12,0,12,12,0],
"-":[0,0,0,31,0,0,0],"+":[0,4,4,31,4,4,0],"_":[0,0,0,0,0,0,31],
"/":[0,1,2,4,8,16,0],"%":[25,26,2,4,8,11,19],"!":[4,4,4,4,4,0,4],
"?":[14,17,1,2,4,0,4],"*":[0,21,14,4,14,21,0],'"':[10,10,0,0,0,0,0],
"'":[4,4,0,0,0,0,0],"(":[2,4,8,8,8,4,2],")":[8,4,2,2,2,4,8],
"[":[14,8,8,8,8,8,14],"]":[14,2,2,2,2,2,14],"<":[2,4,8,16,8,4,2],
">":[8,4,2,1,2,4,8],"=":[0,0,31,0,31,0,0],"|":[4,4,4,4,4,4,4],
"~":[0,8,21,2,0,0,0]};

  const BITMAPS = {
    "Smiley": ["................","....########....","...##########...","..############..",".##############.",".##############.","################","##..########..##","##..########..##","################","####.######.####","###.########.###","##............##",".##..........##.","..############..","................"],
    "Weihnachtsbaum": ["................",".......#........",".......##.......","......####......","......####......",".....######.....",".....######.....","....########....","....########....","...##########...","...##########...","..############..","......####......","......####......",".....######.....","................"],
    "Herz": ["..............","..####..####..",".############.",".#############",".#############",".#############","..###########.","...#########..","....#######...",".....#####....","......###.....",".......#......","..............",".............."],
    "Pac-Man": ["................","....########....","...##########...","..############..",".#####..........","#####...........","####............","####............","####............","####............","####............","#####...........",".#####..........","..############..","...##########...","....########...."],
  };

  const narrow = (ch) => ".,:'".indexOf(ch) >= 0;

  // Nur zwei native Groessen: 5px (eigener Zeichensatz) und 7px (5x7-Font
  // 1:1). Alles andere wird auf die naechste erlaubte Groesse geclampt,
  // weil Skalierung auf der begrenzten Aufloesung unleserlich ist.
  function clampH(h) {
    h = Math.max(2, Math.min(16, Math.round(h || 7)));
    return h < 7 ? 5 : 7;
  }

  function glyphGeom(h, bold) {
    h = clampH(h);
    return { h, w: Math.max(2, Math.round(5 * h / 7)), bold };
  }

  // Tinten-Spalten eines Glyphen (min/max belegte Spalte)
  function glyphInk(g) {
    let minC = 5, maxC = -1;
    for (let r = 0; r < 7; r++)
      for (let b = 0; b < 5; b++)
        if ((g[r] >> (4 - b)) & 1) { if (b < minC) minC = b; if (b > maxC) maxC = b; }
    if (maxC < 0) return null;
    return { minC, inkW: maxC - minC + 1 };
  }

  // ---- 5px-Zeichensatz: handgezeichnete 3px-Glyphen ----
  // Bit (2-c) = Spalte c. Ziffern, Grossbuchstaben und Satzzeichen sind
  // fuer die 5px-Hoehe neu gezeichnet (Skalierung aus 7px bleibt unleser-
  // lich). Kleinbuchstaben und Uebrige werden stattdessen als exakter
  // 1:1-Tintenausschnitt aus dem 5x7-Font uebernommen (ihre Koerper sind
  // ohnehin nur 5 Zeilen hoch) - siehe glyphPlan.
  const SMALL5 = { "0":[7,5,5,5,7],"1":[1,3,1,1,1],"2":[7,1,6,4,7],"3":[7,1,7,1,7],
    "4":[5,5,7,1,1],"5":[7,4,7,1,7],"6":[7,4,7,5,7],"7":[7,1,2,2,2],"8":[7,5,7,5,7],
    "9":[7,5,7,1,7],"A":[7,5,7,5,5],"B":[6,5,6,5,6],"C":[7,4,4,4,7],"D":[6,5,5,5,6],
    "E":[7,4,6,4,7],"F":[7,4,6,4,4],"G":[7,4,5,5,7],"H":[5,5,7,5,5],"I":[7,2,2,2,7],
    "J":[1,1,1,5,7],"K":[5,5,6,5,5],"L":[4,4,4,4,7],"M":[5,7,5,5,5],"N":[6,5,5,5,5],
    "O":[7,5,5,5,7],"P":[7,5,7,4,4],"Q":[7,5,5,7,1],"R":[6,5,6,5,5],"S":[7,4,7,1,7],
    "T":[7,2,2,2,2],"U":[5,5,5,5,7],"V":[5,5,5,5,2],"W":[5,5,5,7,5],"X":[5,5,2,5,5],
    "Y":[5,5,2,2,2],"Z":[7,1,2,4,7],".":[0,0,0,0,2],",":[0,0,0,2,4],":":[0,2,0,2,0],
    "-":[0,0,6,0,0],"+":[0,2,7,2,0],"_":[0,0,0,0,6],"/":[1,1,2,4,4],"%":[4,1,2,4,5],
    "!":[2,2,2,0,2],"?":[7,1,2,0,2],"*":[0,5,2,5,0],'"':[2,2,0,0,0],"'":[2,2,0,0,0],
    "(":[1,2,2,2,1],")":[4,2,2,2,4],"[":[6,4,4,4,6],"]":[6,1,1,1,6],"<":[1,2,4,2,1],
    ">":[4,2,1,2,4],"=":[0,7,0,7,0],"|":[2,2,2,2,2],"t":[2,7,2,2,2],"~":[0,6,5,0,0] };
  function smallInk(rows) {
    let minC = 3, maxC = -1;
    for (let r = 0; r < rows.length; r++)
      for (let b = 0; b < 3; b++)
        if ((rows[r] >> (2 - b)) & 1) { if (b < minC) minC = b; if (b > maxC) maxC = b; }
    if (maxC < 0) return null;
    return { minC, inkW: maxC - minC + 1 };
  }

  // Render-Plan eines Zeichens (h ist bereits auf 5/7 geclampt).
  // h=5: hand (SMALL5-Tabelle) oder one = exakter 1:1-Tintenausschnitt
  //       aus dem 5x7-Glyphen (Kleinbuchstaben-Koerper sind bereits 5
  //       Zeilen hoch; laengere Glyphen verlieren die aeusserste Reihe).
  // h=7: 5x7-Glyph 1:1 (Box-Filter mit ganzzahligen Grenzen = exakt).
  // null: unbekanntes Zeichen / Leerzeichen -> Fallback-Breite.
  function glyphPlan(ch, h, full) {
    const g = FONT[ch];
    if (!g) return null;
    if (h === 5) {
      const rows = SMALL5[ch];
      if (rows) {
        const ink = smallInk(rows);
        if (!ink) return null;
        return { hand: rows, gw: ink.inkW, minC: ink.minC };
      }
    }
    let first = 0, last = 6;
    if (h === 5) {
      first = 7; last = -1;
      for (let r = 0; r < 7; r++) {
        let has = false;
        for (let b = 0; b < 5; b++) if ((g[r] >> (4 - b)) & 1) { has = true; break; }
        if (has) { if (r < first) first = r; last = r; }
      }
      if (last < 0) return null;
      const ink = glyphInk(g);
      if (!ink) return null;
      // Zeilenauswahl: exakte 1:1-Uebernahme, keine Skalierung.
      // Laengere Glyphen (Ober-/Unterlaenger, i-Punkt) verlieren nur
      // angrenzende Duplikat-Zeilen (Stamm-Wiederholungen) - der Rest
      // bleibt pixelgenau erhalten. Unten ausgerichtet.
      const srcRows = [];
      for (let r = first; r <= last; r++) srcRows.push(r);
      while (srcRows.length > 5) {
        let di = -1;
        for (let k = 1; k < srcRows.length; k++)
          if (g[srcRows[k]] === g[srcRows[k - 1]]) { di = k; break; }
        if (di >= 0) srcRows.splice(di, 1);
        else srcRows.pop();
      }
      return { g, one: true, minC: ink.minC, gw: ink.inkW,
        srcRows, outY0: 5 - srcRows.length, outH: srcRows.length };
    }
    const ink = glyphInk(g);
    if (!ink) return null;
    return { g, minC: ink.minC, inkW: ink.inkW,
      gw: Math.max(1, Math.round(ink.inkW * full / 5)),
      first, last, outY0: 0, outH: h };
  }

  function planAdv(plan, full, bold) {
    if (!plan) return Math.max(2, Math.round(full * 0.5)) + 1;
    return plan.gw + (bold ? 1 : 0) + 1;
  }

  function planPixel(p, tx, ty) {
    const g = p.g, oh = p.outH, span = p.last + 1 - p.first;
    const y0 = p.first + ty * span / oh, y1 = p.first + (ty + 1) * span / oh;
    const x0 = p.minC + tx * p.inkW / p.gw, x1 = p.minC + (tx + 1) * p.inkW / p.gw;
    let sum = 0, area = 0;
    for (let sy = Math.floor(y0); sy < y1; sy++) {
      if (sy < p.first || sy > p.last) continue;
      const ry = Math.min(y1, sy + 1) - Math.max(y0, sy);
      for (let sx = Math.floor(x0); sx < Math.ceil(x1) && sx <= x0 + p.inkW; sx++) {
        if (sx < 0 || sx > 4) continue;
        const rx = Math.min(x1, sx + 1) - Math.max(x0, sx);
        if (rx <= 0) continue;
        sum += ry * rx * ((g[sy] >> (4 - sx)) & 1);
        area += ry * rx;
      }
    }
    return area > 0 && (sum / area) >= 0.45;
  }

  function textWidth(text, h, bold) {
    h = clampH(h);
    const full = Math.max(2, Math.round(5 * h / 7));
    let w = 0;
    for (const ch of String(text)) w += planAdv(glyphPlan(ch, h, full), full, bold);
    return Math.max(0, w - 1);
  }

  // Uhr-Text: um den Doppelpunkt verankert zeichnen, damit die Uhr nicht
  // hin und her wandert, wenn Ziffern ueber den Tag unterschiedlich breit
  // sind. Der Doppelpunkt bleibt fest an x sitzen; die Ziffern davor
  // erweitern sich rechtsbuendig nach links, die dahinter normal nach rechts.
  // Ohne Doppelpunkt im Text: normales drawText an x.
  function drawClock(grid, cols, rows, text, ox, oy, h, invert, bold) {
    const t = String(text);
    const ci = t.indexOf(":");
    let x = ox;
    if (ci > 0) x = ox - textWidth(t.slice(0, ci), h, bold) - 1;
    return drawText(grid, cols, rows, t, x, oy, h, invert, bold);
  }

  function fill(grid, cols, rows, x, y, on) {
    if (x >= 0 && x < cols && y >= 0 && y < rows) grid[y][x] = on;
  }

  function fillRect(grid, cols, rows, x, y, w, h, on) {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) fill(grid, cols, rows, xx, yy, on);
  }

  // Text mit Zielhoehe h (2..16 Dots), optional bold; Abstand zwischen
  // Zeichen exakt 1 px. invert: Block mit 1 px Rand um den Text.
  // h<7 nutzt handgezeichnete Kleinschrift bzw. Tinten-Ausschnitt (oben).
  function drawText(grid, cols, rows, text, ox, oy, h, invert, bold) {
    h = clampH(h);
    const full = Math.max(2, Math.round(5 * h / 7));
    text = String(text);
    const plans = [];
    const advs = [];
    for (const ch of text) {
      const p = glyphPlan(ch, h, full);
      plans.push(p);
      advs.push(planAdv(p, full, bold));
    }
    const total = advs.reduce((a, b) => a + b, 0) - (text.length ? 1 : 0);
    // Invert-Hintergrund: 1 px Rand rundum
    if (invert) fillRect(grid, cols, rows, ox - 1, oy - 1, total + 2, h + 2, true);
    let cx = ox;
    for (let i = 0; i < text.length; i++) {
      const p = plans[i];
      if (p) {
        if (p.hand) {
          for (let ty = 0; ty < Math.min(h, p.hand.length); ty++)
            for (let tx = 0; tx < p.gw; tx++)
              if ((p.hand[ty] >> (2 - (p.minC + tx))) & 1) {
                fill(grid, cols, rows, cx + tx, oy + ty, !invert);
                if (bold) fill(grid, cols, rows, cx + tx + 1, oy + ty, !invert);
              }
        } else if (p.one) {
          // 1:1-Tintenausschnitt: keine Skalierung, kein Filter
          for (let ty = 0; ty < p.outH; ty++)
            for (let tx = 0; tx < p.gw; tx++)
              if ((p.g[p.srcRows[ty]] >> (4 - (p.minC + tx))) & 1) {
                fill(grid, cols, rows, cx + tx, oy + p.outY0 + ty, !invert);
                if (bold) fill(grid, cols, rows, cx + tx + 1, oy + p.outY0 + ty, !invert);
              }
        } else {
          for (let ty = 0; ty < p.outH; ty++)
            for (let tx = 0; tx < p.gw; tx++)
              if (planPixel(p, tx, ty)) {
                fill(grid, cols, rows, cx + tx, oy + p.outY0 + ty, !invert);
                if (bold) fill(grid, cols, rows, cx + tx + 1, oy + p.outY0 + ty, !invert);
              }
        }
      }
      cx += advs[i];
      if (cx >= cols + full) break;
    }
  }

  function drawBmp(grid, cols, rows, name, ox, oy, scale, invert) {
    const art = BITMAPS[name];
    if (!art) return;
    scale = scale || 1;
    for (let r = 0; r < art.length; r++)
      for (let c = 0; c < art[r].length; c++) {
        const on = (art[r][c] === "#") !== !!invert;
        fillRect(grid, cols, rows, ox + c * scale, oy + r * scale, scale, scale, on);
      }
  }

  function bmpSize(name, scale) {
    const art = BITMAPS[name];
    if (!art) return null;
    return { w: art[0].length * (scale || 1), h: art.length * (scale || 1) };
  }

  function hexRows(grid, cols, rows) {
    const out = [];
    for (let y = 0; y < rows; y++) {
      let v = 0;
      for (let x = 0; x < cols; x++) if (grid[y][x]) v |= 1 << (31 - x);
      out.push((v >>> 0).toString(16).padStart(8, "0"));
    }
    return out;
  }

  function parseHex(hexRowsIn, cols, rows) {
    const grid = [];
    for (let y = 0; y < rows; y++) {
      const row = new Array(cols).fill(false);
      const v = parseInt(hexRowsIn[y] || "0", 16) >>> 0;
      for (let x = 0; x < cols; x++) if (v & (1 << (31 - x))) row[x] = true;
      grid.push(row);
    }
    return grid;
  }

  function formatClock(fmt, date) {
    const d = date || new Date();
    const p = (n) => String(n).padStart(2, "0");
    return String(fmt || "%H:%M")
      .replace("%H", p(d.getHours())).replace("%M", p(d.getMinutes()))
      .replace("%S", p(d.getSeconds())).replace("%d", p(d.getDate()))
      .replace("%m", p(d.getMonth() + 1));
  }

  window.FLIPDOT_LIB = {
    FONT, BITMAPS, textWidth, drawText, drawClock, drawBmp, bmpSize, glyphGeom,
    hexRows, parseHex, formatClock,
  };
})();
