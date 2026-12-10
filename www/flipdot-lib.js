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
"s":[0,0,15,16,14,1,30],"t":[4,4,30,4,4,4,2],"u":[0,0,17,17,17,17,15],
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

  function glyphGeom(h, bold) {
    h = Math.max(2, Math.min(16, Math.round(h || 7)));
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

  // Box-Filter-Sampling: Zielzelle (tx,ty) mittelt ueberlagerte Quellpixel
  // des 5x7-Glyphen. Korrekt auch beim Verkleinern (5px, 6px hoehe).
  function sampleGlyph(g, minC, inkW, gw, h, tx, ty) {
    const y0 = ty * 7 / h, y1 = (ty + 1) * 7 / h;
    const x0 = minC + tx * inkW / gw, x1 = minC + (tx + 1) * inkW / gw;
    let sum = 0, area = 0;
    for (let sy = Math.floor(y0); sy < y1; sy++) {
      if (sy < 0 || sy > 6) continue;
      const ry = Math.min(y1, sy + 1) - Math.max(y0, sy);
      for (let sx = Math.floor(x0); sx < Math.ceil(x1) && sx <= x0 + inkW; sx++) {
        if (sx < 0 || sx > 4) continue;
        const rx = Math.min(x1, sx + 1) - Math.max(x0, sx);
        if (rx <= 0) continue;
        sum += ry * rx * ((g[sy] >> (4 - sx)) & 1);
        area += ry * rx;
      }
    }
    return area > 0 && (sum / area) >= 0.45;
  }

  // Zeichenbreite inkl. genau 1 px Luecke (bold: +1 fuer Strichverstaerkung)
  function charAdv(ch, full, bold) {
    const g = FONT[ch];
    if (!g) return Math.max(2, Math.round(full * 0.5)) + 1; // Leerzeichen
    const ink = glyphInk(g);
    const gw = Math.max(1, Math.round(ink.inkW * full / 5));
    return gw + (bold ? 1 : 0) + 1;
  }

  function textWidth(text, h, bold) {
    const full = Math.max(2, Math.round(5 * Math.max(2, Math.min(16, Math.round(h || 7))) / 7));
    let w = 0;
    for (const ch of String(text)) w += charAdv(ch, full, bold);
    return Math.max(0, w - 1);
  }

  function fill(grid, cols, rows, x, y, on) {
    if (x >= 0 && x < cols && y >= 0 && y < rows) grid[y][x] = on;
  }

  function fillRect(grid, cols, rows, x, y, w, h, on) {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) fill(grid, cols, rows, xx, yy, on);
  }

  // Text mit Zielhoehe h (5..16 Dots), optional bold; Abstand zwischen
  // Zeichen exakt 1 px. invert: Block mit 1 px Rand um den Text.
  function drawText(grid, cols, rows, text, ox, oy, h, invert, bold) {
    h = Math.max(2, Math.min(16, Math.round(h || 7)));
    const full = Math.max(2, Math.round(5 * h / 7));
    text = String(text);
    // 1. Durchlauf: Breiten
    const advs = [];
    for (const ch of text) advs.push(charAdv(ch, full, bold));
    const total = advs.reduce((a, b) => a + b, 0) - (text.length ? 1 : 0);
    // Invert-Hintergrund: 1 px Rand rundum
    if (invert) fillRect(grid, cols, rows, ox - 1, oy - 1, total + 2, h + 2, true);
    let cx = ox;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const g = FONT[ch];
      if (!g) { cx += advs[i]; continue; }
      const ink = glyphInk(g);
      const gw = Math.max(1, Math.round(ink.inkW * full / 5));
      for (let ty = 0; ty < h; ty++)
        for (let tx = 0; tx < gw; tx++)
          if (sampleGlyph(g, ink.minC, ink.inkW, gw, h, tx, ty)) {
            fill(grid, cols, rows, cx + tx, oy + ty, !invert);
            if (bold) fill(grid, cols, rows, cx + tx + 1, oy + ty, !invert);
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
    FONT, BITMAPS, textWidth, drawText, drawBmp, bmpSize, glyphGeom,
    hexRows, parseHex, formatClock,
  };
})();
