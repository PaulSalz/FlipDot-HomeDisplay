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
    let w = Math.max(2, Math.round(5 * h / 7));
    if (bold) w = w + 1;
    return { h, w, bold };
  }

  function charWidth(ch, h, bold) {
    const g = glyphGeom(h, bold);
    return narrow(ch) ? Math.max(1, Math.round(g.w * 0.55)) : g.w + 1;
  }

  function textWidth(text, h, bold) {
    let w = 0;
    for (const ch of String(text)) w += charWidth(ch, h, bold);
    return Math.max(0, w - 1);
  }

  function fill(grid, cols, rows, x, y, on) {
    if (x >= 0 && x < cols && y >= 0 && y < rows) grid[y][x] = on;
  }

  function fillRect(grid, cols, rows, x, y, w, h, on) {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) fill(grid, cols, rows, xx, yy, on);
  }

  // Text mit Zielhoehe h (Dots, 5..16) und optional bold zeichnen.
  // Die 5x7-Glyphen werden mit Nearest-Neighbour auf die Zielhoehe skaliert.
  function drawText(grid, cols, rows, text, ox, oy, h, invert, bold) {
    const geo = glyphGeom(h, bold);
    text = String(text);
    if (invert) fillRect(grid, cols, rows, ox, oy, textWidth(text, h, bold), geo.h, true);
    let cx = ox;
    for (const ch of text) {
      const g = FONT[ch];
      if (!g) { cx += charWidth(" ", h, bold); continue; }
      const adv = charWidth(ch, h, bold);
      const gw = bold ? geo.w - 1 : geo.w;
      for (let ty = 0; ty < geo.h; ty++) {
        const r = Math.min(6, Math.floor(ty * 7 / geo.h));
        for (let tx = 0; tx < gw; tx++) {
          const b = Math.min(4, Math.floor(tx * 5 / gw));
          if ((g[r] >> (4 - b)) & 1) {
            fill(grid, cols, rows, cx + tx, oy + ty, !invert);
            if (bold) fill(grid, cols, rows, cx + tx + 1, oy + ty, !invert);
          }
        }
      }
      cx += adv;
      if (cx >= cols + geo.w) break;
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
