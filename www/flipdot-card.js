class FlipdotCard extends HTMLElement {
  static getStubConfig() {
    return {
      cols: 28, rows: 16,
      draw_service: "esp_flip_klein_draw_bitmap",
      clear_service: "esp_flip_klein_clear_bitmap",
      text_entity: "text.flip_klein_display_text",
      blink_entity: "switch.flip_klein_display_blink",
      font_entity: "select.flip_klein_display_font",
      interval_entity: "number.flip_klein_display_update_interval",
      light_entity: "light.flip_klein_esp_led_strip1",
      info_entity: "sensor.flip_klein_display_info",
      update_entity: "update.esp_flip_klein_firmware",
    };
  }

  // 5x7 Pixelfont: 7 Zeilen je 5 Bit (MSB = Spalte links)
  static get FONT() {
    return {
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
  }

  setConfig(config) {
    this._cfg = Object.assign(FlipdotCard.getStubConfig(), config);
    this._cols = this._cfg.cols || 28;
    this._rows = this._cfg.rows || 16;
    this._paint = [];
    this._elements = [];
    try { this._elements = JSON.parse(localStorage.getItem("flipdot-elements") || "[]"); } catch (e) {}
    this._autoSend = localStorage.getItem("flipdot-autosend") === "1";
    this._subs = [];
    if (this._content && this._hass) this._render();
  }

  connectedCallback() {
    if (this._content || !this.hass) return;
    this._readSizeFromInfo();
    this._build();
  }

  disconnectedCallback() { this._clearSubs(); }

  _clearSubs() {
    (this._subs || []).forEach((u) => u());
    this._subs = [];
  }

  _readSizeFromInfo() {
    const st = this.hass && this.hass.states[this._cfg.info_entity];
    if (st) {
      const m = /^(\d+)x(\d+)$/.exec((st.state || "").trim());
      if (m) { this._cols = parseInt(m[1], 10); this._rows = parseInt(m[2], 10); return; }
    }
    this._cols = this._cfg.cols || 28;
    this._rows = this._cfg.rows || 16;
  }

  _build() {
    this.innerHTML = "";
    const card = document.createElement("ha-card");
    const content = document.createElement("div");
    content.style.padding = "12px";
    card.appendChild(content);
    this.appendChild(card);
    this._content = content;
    this._render();
  }

  _render() {
    const c = this._content;
    c.innerHTML = "";
    const css = document.createElement("style");
    css.textContent = `
      .fd-wrap { display:flex; flex-direction:column; gap:10px; }
      .fd-sec { background:var(--card-background-color,rgba(125,125,125,.12));
        border-radius:16px; padding:14px; }
      .fd-sec h3 { margin:0 0 10px 0; font-size:11px; font-weight:700;
        text-transform:uppercase; letter-spacing:1.2px;
        color:var(--secondary-text-color,#9ba3af); }
      .fd-status { display:flex; align-items:center; gap:8px; flex-wrap:wrap;
        font-size:12.5px; color:var(--secondary-text-color,#9ba3af); }
      .fd-dot { width:9px; height:9px; border-radius:50%; background:#3fbf5f;
        box-shadow:0 0 6px rgba(63,191,95,.8); }
      .fd-dot.off { background:#bf3f3f; box-shadow:0 0 6px rgba(191,63,63,.8); }
      .fd-gridbox { overflow-x:auto; }
      .fd-grid { display:grid; gap:2px; padding:10px; border-radius:12px;
        grid-template-columns:repeat(var(--fd-cols,28),auto);
        background:#0c0c0c; width:max-content; max-width:100%;
        box-shadow:inset 0 1px 4px rgba(0,0,0,.6); }
      .fd-cell { width:13px; height:13px; border-radius:50%;
        background:rgba(255,230,0,.13); cursor:pointer; touch-action:none;
        transition:background .08s; }
      .fd-cell.on { background:#ffe600; box-shadow:0 0 7px rgba(255,230,0,.75); }
      .fd-flex { display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-top:10px; }
      .fd-btn { padding:8px 14px; border-radius:999px; border:none; cursor:pointer;
        font-size:13px; font-weight:600; font-family:inherit; color:#1a1a1a;
        background:#ffe600; transition:filter .15s, transform .05s; }
      .fd-btn:hover { filter:brightness(1.12); }
      .fd-btn:active { transform:scale(.97); }
      .fd-btn.sec { background:rgba(255,230,0,.16); color:var(--primary-text-color,#fff); }
      .fd-btn.sec:hover { background:rgba(255,230,0,.3); }
      .fd-btn.act { background:rgba(255,230,0,.45); color:#1a1a1a; }
      .fd-input, .fd-tpl, .fd-select {
        background:rgba(125,125,125,.16); border:1px solid rgba(125,125,125,.3);
        border-radius:10px; color:var(--primary-text-color,#fff); padding:8px 10px;
        font-size:13px; font-family:inherit; outline:none; flex:1; min-width:0; }
      .fd-tpl { width:100%; font-family:monospace; resize:vertical; }
      .fd-input:focus, .fd-tpl:focus, .fd-select:focus { border-color:#ffe600; }
      .fd-row { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
      .fd-lbl { color:var(--secondary-text-color,#9ba3af); font-size:12.5px; }
      .fd-elem { border:1px solid rgba(125,125,125,.25); border-radius:12px;
        padding:10px; margin-top:10px; display:flex; flex-direction:column; gap:6px; }
      .fd-num { width:52px; flex:0 0 auto; }
      .fd-x { font-size:11px; color:var(--secondary-text-color,#9ba3af); margin-top:2px; }
    `;
    c.appendChild(css);
    const wrap = document.createElement("div");
    wrap.className = "fd-wrap";
    c.appendChild(wrap);
    const mkSection = (t) => {
      const s = document.createElement("div");
      s.className = "fd-sec";
      const h = document.createElement("h3");
      h.textContent = t;
      s.appendChild(h);
      wrap.appendChild(s);
      return s;
    };
    const mkBtn = (parent, label, fn, cls) => {
      const b = document.createElement("button");
      b.className = "fd-btn " + (cls || "sec");
      b.textContent = label;
      b.addEventListener("click", fn);
      parent.appendChild(b);
      return b;
    };

    // ---------- Statusleiste ----------
    const secStatus = mkSection("Display");
    const statusRow = document.createElement("div");
    statusRow.className = "fd-status";
    const dot = document.createElement("div");
    dot.className = "fd-dot";
    const stOnline = document.createElement("span");
    stOnline.textContent = "Online";
    const stUpd = document.createElement("span");
    const stVer = document.createElement("span");
    statusRow.appendChild(dot);
    statusRow.appendChild(stOnline);
    statusRow.appendChild(document.createTextNode("·"));
    statusRow.appendChild(stUpd);
    statusRow.appendChild(document.createTextNode("·"));
    statusRow.appendChild(stVer);
    secStatus.appendChild(statusRow);
    this._elsStatus = { dot, stOnline, stUpd, stVer };

    // ---------- Pixel-Editor ----------
    const secEditor = mkSection("Pixel-Editor");
    const gridbox = document.createElement("div");
    gridbox.className = "fd-gridbox";
    const grid = document.createElement("div");
    grid.className = "fd-grid";
    grid.style.setProperty("--fd-cols", this._cols);
    this._cells = [];
    this._paint = [];
    for (let y = 0; y < this._rows; y++) {
      this._paint.push(new Array(this._cols).fill(false));
      for (let x = 0; x < this._cols; x++) {
        const cell = document.createElement("div");
        cell.className = "fd-cell";
        cell.dataset.x = x;
        cell.dataset.y = y;
        grid.appendChild(cell);
        this._cells.push(cell);
      }
    }
    gridbox.appendChild(grid);
    secEditor.appendChild(gridbox);

    // Zeichnen: Drag via pointermove + elementFromPoint (kein Capture)
    const cellFrom = (ev) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      return el && el.classList && el.classList.contains("fd-cell") ? el : null;
    };
    grid.addEventListener("pointerdown", (ev) => {
      const cell = cellFrom(ev);
      if (!cell) return;
      this._painting = !this._isPaintOn(cell);
      this._applyPaint(cell);
      ev.preventDefault();
    });
    grid.addEventListener("pointermove", (ev) => {
      if (this._painting === undefined) return;
      const cell = cellFrom(ev);
      if (cell) this._applyPaint(cell);
    });
    const stop = () => { this._painting = undefined; };
    grid.addEventListener("pointerup", stop);
    grid.addEventListener("pointerleave", stop);

    const btnRow = document.createElement("div");
    btnRow.className = "fd-flex";
    secEditor.appendChild(btnRow);
    mkBtn(btnRow, "An Display senden", () => this._sendBitmap(), "");
    mkBtn(btnRow, "Alles an", () => this._forEachPaint((x, y) => this._paint[y][x] = true));
    mkBtn(btnRow, "Leeren", () => this._forEachPaint((x, y) => this._paint[y][x] = false));
    mkBtn(btnRow, "Smiley", () => this._presetSmiley());
    mkBtn(btnRow, "Clear (Display)", () =>
      this.hass.callService("esphome", this._cfg.clear_service, {}));

    // ---------- Elemente ----------
    const secElem = mkSection("Elemente (Text/Vorlagen auf dem Display)");
    const elemBtnRow = document.createElement("div");
    elemBtnRow.className = "fd-flex";
    secElem.appendChild(elemBtnRow);
    mkBtn(elemBtnRow, "+ Text", () => {
      this._elements.push({ x: 0, y: 0, tpl: false, text: "Text" });
      this._saveElements();
      this._render();
    });
    mkBtn(elemBtnRow, "+ Vorlage", () => {
      this._elements.push({
        x: 0, y: 4, tpl: true,
        text: "{{ now().strftime('%H:%M') }}",
      });
      this._saveElements();
      this._render();
    });
    const autoBtn = mkBtn(elemBtnRow, this._autoSend ? "Auto-Send AN" : "Auto-Send AUS", () => {
      this._autoSend = !this._autoSend;
      localStorage.setItem("flipdot-autosend", this._autoSend ? "1" : "0");
      autoBtn.textContent = this._autoSend ? "Auto-Send AN" : "Auto-Send AUS";
      autoBtn.classList.toggle("act", this._autoSend);
    });
    autoBtn.classList.toggle("act", this._autoSend);
    const elemList = document.createElement("div");
    secElem.appendChild(elemList);
    this._elements.forEach((el, i) => elemList.appendChild(this._elemRow(el, i, elemList)));

    // ---------- Text (nativ) ----------
    const secText = mkSection("Text (native Display-Font)");
    const txtInput = document.createElement("input");
    txtInput.type = "text";
    txtInput.className = "fd-input";
    txtInput.placeholder = "Text fürs Display";
    const st0 = this.hass.states[this._cfg.text_entity];
    if (st0 && st0.state && st0.state !== "unknown") txtInput.value = st0.state;
    const sendText = mkBtn(secText, "Senden", () => {
      this.hass.callService("text", "set_value", {
        entity_id: this._cfg.text_entity,
        value: txtInput.value,
      });
    }, "sec");
    const tr = document.createElement("div");
    tr.className = "fd-row";
    tr.appendChild(txtInput);
    tr.appendChild(sendText);
    secText.appendChild(tr);

    // ---------- Einstellungen ----------
    const secCfg = mkSection("Einstellungen");
    const mkRow = (label) => {
      const r = document.createElement("div");
      r.className = "fd-flex";
      r.style.marginTop = "6px";
      const l = document.createElement("span");
      l.className = "fd-lbl";
      l.textContent = label;
      l.style.flex = "0 0 130px";
      r.appendChild(l);
      secCfg.appendChild(r);
      return r;
    };
    const fontSel = document.createElement("select");
    fontSel.className = "fd-select";
    const fontState = this.hass.states[this._cfg.font_entity];
    (fontState ? fontState.attributes.options : ["7px"]).forEach((o) => {
      const opt = document.createElement("option");
      opt.value = o;
      opt.textContent = o;
      if (fontState && fontState.state === o) opt.selected = true;
      fontSel.appendChild(opt);
    });
    fontSel.addEventListener("change", () => {
      this.hass.callService("select", "select_option", {
        entity_id: this._cfg.font_entity, option: fontSel.value,
      });
    });
    mkRow("Font").appendChild(fontSel);
    const intState = this.hass.states[this._cfg.interval_entity];
    const intInput = document.createElement("input");
    intInput.type = "number";
    intInput.className = "fd-input fd-num";
    intInput.min = 1; intInput.max = 60;
    intInput.value = intState ? intState.state : 5;
    intInput.addEventListener("change", () => {
      this.hass.callService("number", "set_value", {
        entity_id: this._cfg.interval_entity, value: Number(intInput.value),
      });
    });
    mkRow("Update-Interval (s)").appendChild(intInput);
    const blBtn = mkBtn(mkRow("Text blinken lassen"), "Blinken", () => {
      this.hass.callService("switch", "toggle", { entity_id: this._cfg.blink_entity });
    });
    this._syncBlink = () => {
      const st = this.hass.states[this._cfg.blink_entity];
      blBtn.classList.toggle("act", !!(st && st.state === "on"));
    };

    // ---------- LED (native Tile-Karte) ----------
    const secLed = mkSection("LED");
    if (customElements.get("hui-tile-card")) {
      const tile = document.createElement("hui-tile-card");
      tile.setConfig({
        type: "tile",
        entity: this._cfg.light_entity,
        show_entity_picture: false,
        hide_state: false,
        state_content: ["brightness", "effect"],
        vertical: false,
        features: [
          { type: "light-effect" },
          { type: "light-brightness" },
          { type: "light-color-favorites" },
        ],
        features_position: "bottom",
      });
      tile.hass = this.hass;
      secLed.appendChild(tile);
      this._ledTile = tile;
    } else {
      this._ledTile = null;
      const ledRow = document.createElement("div");
      ledRow.className = "fd-flex";
      secLed.appendChild(ledRow);
      mkBtn(ledRow, "LED – tippen für Steuerung", () => {
        const ev = new Event("hass-more-info", { bubbles: true, composed: true });
        ev.detail = { entityId: this._cfg.light_entity };
        this.dispatchEvent(ev);
      });
    }

    this._subscribeTemplates();
    this._redrawGrid();
    this._syncDynamic();
  }

  _elemRow(el, idx, list) {
    const box = document.createElement("div");
    box.className = "fd-elem";
    const row1 = document.createElement("div");
    row1.className = "fd-row";
    const tag = document.createElement("span");
    tag.className = "fd-lbl";
    tag.textContent = el.tpl ? "Vorlage" : "Text";
    tag.style.flex = "0 0 auto";
    row1.appendChild(tag);
    const xIn = this._num(el.x, (v) => { el.x = v; this._saveElements(); this._redrawGrid(); });
    const yIn = this._num(el.y, (v) => { el.y = v; this._saveElements(); this._redrawGrid(); });
    const lx = document.createElement("span");
    lx.className = "fd-lbl"; lx.textContent = "X:";
    const ly = document.createElement("span");
    ly.className = "fd-lbl"; ly.textContent = "Y:";
    row1.appendChild(lx); row1.appendChild(xIn);
    row1.appendChild(ly); row1.appendChild(yIn);
    const del = document.createElement("button");
    del.className = "fd-btn sec";
    del.style.marginLeft = "auto";
    del.textContent = "Löschen";
    del.addEventListener("click", () => {
      this._elements.splice(idx, 1);
      this._saveElements();
      this._clearSubs();
      this._render();
    });
    row1.appendChild(del);
    box.appendChild(row1);
    const tpl = document.createElement("textarea");
    tpl.className = "fd-tpl";
    tpl.rows = 1;
    tpl.value = el.text;
    tpl.addEventListener("input", () => {
      el.text = tpl.value;
      this._saveElements();
      if (!el.tpl) this._redrawGrid();
    });
    box.appendChild(tpl);
    const prev = document.createElement("div");
    prev.className = "fd-x";
    prev.textContent = "→ " + (el.result !== undefined ? el.result : "(…)");
    box.appendChild(prev);
    el._prevEl = prev;
    if (el.tpl && !el.result) el.result = el.text;
    list.appendChild(box);
    return box;
  }

  _num(val, cb) {
    const n = document.createElement("input");
    n.type = "number";
    n.className = "fd-input fd-num";
    n.value = val;
    n.addEventListener("change", () => cb(Number(n.value) || 0));
    return n;
  }

  _saveElements() {
    try { localStorage.setItem("flipdot-elements", JSON.stringify(this._elements)); } catch (e) {}
  }

  _subscribeTemplates() {
    this._clearSubs();
    this._elements.forEach((el, i) => {
      if (!el.tpl) return;
      this._subs.push(this.hass.connection.subscribeMessage((msg) => {
        this._elements[i].result = msg.result;
        if (this._elements[i]._prevEl)
          this._elements[i]._prevEl.textContent = "→ " + (msg.result || "(leer)");
        this._redrawGrid();
        if (this._autoSend) this._sendBitmap();
      }, { type: "render_template", template: el.text }));
    });
  }

  // Elemente + manuelle Pixel in das Raster komponieren (WYSIWYG)
  _redrawGrid() {
    this._elemOn = [];
    for (let y = 0; y < this._rows; y++) this._elemOn.push(new Array(this._cols).fill(false));
    this._elements.forEach((el) => {
      const text = el.tpl ? (el.result !== undefined ? el.result : "") : el.text;
      this._drawText(text || "", el.x, el.y);
    });
    for (let y = 0; y < this._rows; y++)
      for (let x = 0; x < this._cols; x++) {
        const cell = this._cells[y * this._cols + x];
        const on = this._paint[y][x] || this._elemOn[y][x];
        cell.classList.toggle("on", on);
        cell.dataset.p = this._paint[y][x] ? "1" : "0";
      }
  }

  _drawText(text, ox, oy) {
    const F = FlipdotCard.FONT;
    let cx = ox;
    for (const ch of String(text)) {
      const g = F[ch];
      if (!g) { cx += 6; continue; }
      const narrow = ".,:'".indexOf(ch) >= 0;
      for (let r = 0; r < 7; r++)
        for (let b = 0; b < 5; b++)
          if ((g[r] >> (4 - b)) & 1) {
            const x = cx + b, y = oy + r;
            if (x >= 0 && x < this._cols && y >= 0 && y < this._rows)
              this._elemOn[y][x] = true;
          }
      cx += narrow ? 3 : 6;
      if (cx >= this._cols) break;
    }
  }

  _isPaintOn(cell) { return cell.dataset.p === "1"; }

  _applyPaint(cell) {
    const x = Number(cell.dataset.x), y = Number(cell.dataset.y);
    this._paint[y][x] = this._painting;
    cell.dataset.p = this._painting ? "1" : "0";
    cell.classList.toggle("on", this._painting || this._elemOn[y][x]);
  }

  _forEachPaint(fn) {
    for (let y = 0; y < this._rows; y++)
      for (let x = 0; x < this._cols; x++) fn(x, y);
    this._redrawGrid();
  }

  _presetSmiley() {
    // 16x16 Smiley als Zeilen (Bit 15 = Spalte 0)
    const sm = [
      0x0000, 0x0ff0, 0x0ffc, 0x7ffe, 0x7ffe, 0x7ffe, 0xffff,
      0xcff3, 0xcff3, 0xffff, 0xf7ef, 0xeff7, 0xc003, 0x6006,
      0x0ff0, 0x0000,
    ];
    const off = Math.floor((this._cols - 16) / 2);
    for (let y = 0; y < this._rows; y++)
      for (let x = 0; x < this._cols; x++) {
        let on = false;
        if (y < 16 && x >= off && x < off + 16)
          on = !!(sm[y] & (0x8000 >> (x - off)));
        this._paint[y][x] = on;
      }
    this._redrawGrid();
  }

  _rowsHex() {
    const out = [];
    for (let y = 0; y < this._rows; y++) {
      let v = 0;
      for (let x = 0; x < this._cols; x++)
        if (this._paint[y][x] || this._elemOn[y][x]) v |= 1 << (31 - x);
      v = v >>> 0;
      out.push(v.toString(16).padStart(8, "0"));
    }
    return out;
  }

  _sendBitmap() {
    this.hass.callService("esphome", this._cfg.draw_service, { rows: this._rowsHex() });
  }

  _syncDynamic() {
    if (!this.hass || !this._elsStatus) return;
    const info = this.hass.states[this._cfg.info_entity];
    const online = info && info.state !== "unavailable" && info.state !== "unknown";
    this._elsStatus.dot.classList.toggle("off", !online);
    this._elsStatus.stOnline.textContent = online ? "Online" : "Offline";
    if (info && info.last_updated) {
      const t = new Date(info.last_updated);
      this._elsStatus.stUpd.textContent =
        "Zuletzt aktualisiert " + t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    const upd = this.hass.states[this._cfg.update_entity];
    if (upd && upd.attributes.installed_version)
      this._elsStatus.stVer.textContent = "v" + upd.attributes.installed_version;
    if (this._syncBlink) this._syncBlink();
    if (this._ledTile) this._ledTile.hass = this.hass;
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (!this._content) {
      this._readSizeFromInfo();
      this._build();
    } else if (first) {
      this._render();
    } else {
      this._syncDynamic();
    }
  }
  get hass() { return this._hass; }

  getCardSize() { return 9; }
}

customElements.define("flipdot-card", FlipdotCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "flipdot-card",
  name: "Flipdot Card",
  description: "Pixel-Editor mit WYSIWYG-Elementen, Text/Templates, LED fürs Flipdot",
});
