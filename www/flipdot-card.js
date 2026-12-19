class FlipdotCard extends HTMLElement {
  static getStubConfig() {
    return {
      cols: 28, rows: 16,
      draw_service: "esp_flip_klein_draw_bitmap",
      clear_service: "esp_flip_klein_clear_bitmap",
      blink_entity: "switch.flip_klein_display_blink",
      interval_entity: "number.flip_klein_display_update_interval",
      light_entity: "light.flip_klein_esp_led_strip1",
      info_entity: "sensor.flip_klein_display_info",
      update_entity: "update.esp_flip_klein_firmware",
      clock_switch: "switch.flip_klein_display_clock",
      clock_x: "number.flip_klein_clock_x",
      clock_y: "number.flip_klein_clock_y",
      clock_size: "number.flip_klein_clock_size",
      clock_fmt: "text.flip_klein_clock_format",
      clock_inv: "switch.flip_klein_clock_invert",
      clock_bold: "switch.flip_klein_clock_bold",
    };
  }

  setConfig(config) {
    this._cfg = Object.assign(FlipdotCard.getStubConfig(), config);
    this._cols = this._cfg.cols || 28;
    this._rows = this._cfg.rows || 16;
    this._elements = this._loadLS("flipdot-elements", []);
    this._elements.forEach((el) => {
      if (!el.t) el.t = el.tpl ? "tpl" : "text"; // Migration alte Elemente
      // Migration: alte Scale-Werte (1x/2x) fuer Text-Elemente -> Hoehe (7/14)
      if (el.t !== "bmp" && el.s >= 1 && el.s <= 2) el.s = el.s === 2 ? 14 : 7;
      if (!el.s) el.s = el.t === "bmp" ? 1 : 7;
      delete el.tpl;
    });
    this._autoSend = localStorage.getItem("flipdot-autosend") === "1";
    this._autoInt = Number(localStorage.getItem("flipdot-autoint")) || 15;
    this._subs = [];
    if (this._content && this._hass) this._render();
  }

  connectedCallback() {
    if (this._content || !this.hass) return;
    this._readSizeFromInfo();
    this._build();
  }

  disconnectedCallback() {
    this._clearSubs();
    this._removeDocStops();
    if (this._clockTimer) { clearInterval(this._clockTimer); this._clockTimer = null; }
    if (this._autoTimer) { clearInterval(this._autoTimer); this._autoTimer = null; }
    if (this._paintTimer) { clearTimeout(this._paintTimer); this._paintTimer = null; }
  }

  _loadLS(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  _saveLS(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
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
    const L = window.FLIPDOT_LIB;
    const c = this._content;
    this._removeDocStops();
    this._painting = undefined;
    this._lastPaint = undefined;
    c.innerHTML = "";
    // Eigene Bitmaps (aus dem Pixel-Editor) in die Lib mergen
    const custom = this._loadLS("flipdot-bmps", {});
    Object.keys(custom).forEach((n) => { L.BITMAPS[n] = custom[n]; });
    const css = document.createElement("style");
    css.textContent = `.fd-wrap,.fd-wrap *{box-sizing:border-box;}.fd-wrap{display:flex;flex-direction:column;gap:10px;}.fd-mainrow{display:flex;flex-direction:column;gap:10px;min-width:0;}.fd-col{display:flex;flex-direction:column;gap:10px;min-width:0;flex:1 1 auto;}.fd-col .fd-sec{flex:1 1 auto;min-height:0;}@media (min-width:900px){.fd-mainrow{flex-direction:row;align-items:stretch;}.fd-col.left{flex:3 1 0;}.fd-col.right{flex:2 1 0;}}.fd-sec{background:var(--card-background-color,rgba(125,125,125,.12));border-radius:16px;padding:14px;}.fd-status span{white-space:normal;}.fd-tilebox{border-radius:16px;overflow:hidden;}.fd-sec h3{margin:0 10px 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:var(--secondary-text-color,#9ba3af);}.fd-status{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--secondary-text-color,#9ba3af);}.fd-dot{width:9px;height:9px;border-radius:50%;background:#3fbf5f;box-shadow:0 0 6px rgba(63,191,95,.8);}.fd-dot.off{background:#bf3f3f;box-shadow:0 0 6px rgba(191,63,63,.8);}.fd-editorrow{display:flex;flex-direction:column;gap:12px;flex:1 1 auto;min-height:0;min-width:0;}
@media (min-width:900px){.fd-editorrow{flex-direction:row;align-items:stretch;}}
.fd-gridbox{overflow:auto;display:flex;align-items:center;justify-content:center;flex:1 1 auto;min-height:300px;min-width:0;}
.fd-ctlcol{display:flex;flex-direction:column;gap:8px;flex:0 0 240px;justify-content:center;min-width:0;}
.fd-ctlcol .fd-flex{flex-direction:column;align-items:stretch;flex-wrap:nowrap;margin-top:0;gap:6px;}
.fd-ctlcol .fd-btn{width:100%;}
.fd-ctlcol .fd-in,.fd-ctlcol .fd-sl{flex:1 1 auto;width:100%;}
.fd-grid{display:grid;gap:2px;padding:10px;border-radius:12px;grid-template-columns:repeat(var(--fd-cols,28),auto);background:#0c0c0c;box-shadow:inset 0 1px 4px rgba(0,0,0,.6);}
.fd-cell{width:18px;height:18px;border-radius:50%;background:rgba(255,230,0,.13);cursor:pointer;touch-action:none;}.fd-cell.on{background:#ffe600;box-shadow:0 0 7px rgba(255,230,0,.75);}.fd-flex{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px;}.fd-btn{height:34px;padding:0 14px;border-radius:999px;border:none;cursor:pointer;font-size:13px;font-weight:600;font-family:inherit;color:#1a1a1a;background:#ffe600;transition:filter .15s,transform .05s;}.fd-btn:hover{filter:brightness(1.12);}.fd-btn:active{transform:scale(.97);}.fd-btn.sec{background:rgba(255,230,0,.16);color:var(--primary-text-color,#fff);}.fd-btn.sec:hover{background:rgba(255,230,0,.3);}.fd-btn.act{background:rgba(255,230,0,.45);color:#1a1a1a;}.fd-in,.fd-tpl,.fd-sl{height:34px;padding:0 10px;font-size:13px;background:rgba(125,125,125,.24);border:1px solid rgba(125,125,125,.5);border-radius:8px;color:var(--primary-text-color,#fff);font-family:inherit;outline:none;flex:1;min-width:0;}.fd-tpl{height:auto;min-height:48px;padding:8px 10px;width:100%;font-family:ui-monospace,Menlo,Consolas,monospace;resize:vertical;line-height:1.5;font-size:12.5px;}.fd-in:focus,.fd-tpl:focus,.fd-sl:focus{border-color:#ffe600;box-shadow:0 0 0 1px rgba(255,230,0,.35);background:rgba(125,125,125,.32);}.fd-in::placeholder,.fd-tpl::placeholder{color:rgba(155,163,175,.85);}.fd-num{width:54px;flex:0 0 auto;text-align:center;font-size:13px;}.fd-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;}.fd-lbl{color:var(--secondary-text-color,#9ba3af);font-size:12.5px;}.fd-elem{border:1px solid rgba(125,125,125,.25);border-radius:12px;padding:8px;margin-top:8px;display:flex;flex-direction:column;gap:5px;}.fd-elem .fd-row{gap:5px;}.fd-x{font-size:12px;color:var(--secondary-text-color,#9ba3af);line-height:1.45;}.fd-chk{display:flex;align-items:center;gap:5px;font-size:12.5px;color:var(--secondary-text-color,#9ba3af);}.fd-chk input{accent-color:#ffe600;}.fd-wrap{user-select:text;-webkit-user-select:text;}.fd-grid{user-select:none;-webkit-user-select:none;}`;
    c.appendChild(css);
    const wrap = document.createElement("div");
    wrap.className = "fd-wrap";
    c.appendChild(wrap);
    const mkSection = (t, parent) => {
      const s = document.createElement("div");
      s.className = "fd-sec";
      const h = document.createElement("h3");
      h.textContent = t;
      s.appendChild(h);
      (parent || wrap).appendChild(s);
      return s;
    };
    const mainRow = document.createElement("div");
    mainRow.className = "fd-mainrow";
    wrap.appendChild(mainRow);
    const leftCol = document.createElement("div");
    leftCol.className = "fd-col left";
    const rightCol = document.createElement("div");
    rightCol.className = "fd-col right";
    mainRow.appendChild(leftCol);
    mainRow.appendChild(rightCol);
    const mkBtn = (parent, label, fn, cls) => {
      const b = document.createElement("button");
      b.className = "fd-btn " + (cls || "sec");
      b.textContent = label;
      b.addEventListener("click", fn);
      parent.appendChild(b);
      return b;
    };

    if (!L) {
      // Lib-Modul evtl. noch nicht ausgefuehrt: warten und neu rendern
      this._libTries = (this._libTries || 0) + 1;
      if (this._libTries <= 25) {
        setTimeout(() => { if (this._content) this._render(); }, 200);
        const info = document.createElement("div");
        info.className = "fd-x";
        info.textContent = "Flipdot-Bibliothek wird geladen\u2026";
        wrap.appendChild(info);
        return;
      }
      const err = document.createElement("div");
      err.className = "fd-x";
      err.textContent = "Flipdot-Bibliothek (flipdot-lib.js) nicht geladen.\nBitte Seite neu laden (Strg+F5).";
      err.style.whiteSpace = "pre-line";
      wrap.appendChild(err);
      return;
    }
    this._libTries = 0;

    const secStatus = mkSection("Display", leftCol), statusRow = document.createElement("div");
    statusRow.className = "fd-status";
    const dot = document.createElement("div");
    dot.className = "fd-dot";
    const stOnline = document.createElement("span");
    stOnline.textContent = "Online";
    const stUpd = document.createElement("span");
    const stVer = document.createElement("span");
    [dot, stOnline, document.createTextNode("·"), stUpd, document.createTextNode("·"), stVer]
      .forEach((n) => statusRow.appendChild(n));
    secStatus.appendChild(statusRow);
    this._elsStatus = { dot, stOnline, stUpd, stVer };

    const secEditor = mkSection("Pixel-Editor", leftCol), gridbox = document.createElement("div");
    gridbox.className = "fd-gridbox";
    const grid = document.createElement("div");
    grid.className = "fd-grid";
    grid.style.setProperty("--fd-cols", this._cols);
    this._cells = [];
    // Paint nur neu anlegen, wenn es nicht existiert oder falsche Groesse hat
    // (sonst wuerde _render z.B. ein gerade geladenes Layout leeren)
    if (!this._paint || this._paint.length !== this._rows ||
        !this._paint[0] || this._paint[0].length !== this._cols) {
      // Gemalte Pixel sind persistent (localStorage): Beim Neuaufbau des
      // Rasters zuerst den gespeicherten Stand wiederherstellen, statt
      // alles zu leeren - sonst verschwindet Gemaltes beim Reload.
      const savedPaint = this._loadLS("flipdot-paint", null);
      if (savedPaint && savedPaint.c === this._cols && savedPaint.r === this._rows &&
          Array.isArray(savedPaint.hex)) {
        this._paint = L.parseHex(savedPaint.hex, this._cols, this._rows);
      } else {
        this._paint = [];
        for (let y = 0; y < this._rows; y++) this._paint.push(new Array(this._cols).fill(false));
      }
    }
    for (let y = 0; y < this._rows; y++) {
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
    const editorRow = document.createElement("div");
    editorRow.className = "fd-editorrow";
    const ctlCol = document.createElement("div");
    ctlCol.className = "fd-ctlcol";
    editorRow.appendChild(gridbox);
    editorRow.appendChild(ctlCol);
    secEditor.appendChild(editorRow);
    const cellFrom = (ev) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      if (el && el.classList && el.classList.contains("fd-cell")) return el;
      // Fallback: Zelle direkt unter dem Event-Target suchen
      const tgt = ev.target && ev.target.closest ? ev.target.closest(".fd-cell") : null;
      return tgt || null;
    };
    grid.addEventListener("pointerdown", (ev) => {
      const cell = cellFrom(ev);
      if (!cell) return;
      this._painting = cell.dataset.p !== "1";
      this._lastPaint = { x: Number(cell.dataset.x), y: Number(cell.dataset.y) };
      this._applyPaint(cell);
      ev.preventDefault();
    });
    grid.addEventListener("pointermove", (ev) => {
      if (this._painting === undefined) return;
      const cell = cellFrom(ev);
      if (cell) this._paintTo(cell);
    });
    const stop = () => {
      this._painting = undefined;
      this._lastPaint = undefined;
    };
    grid.addEventListener("pointerup", stop);
    grid.addEventListener("pointerleave", stop);
    // Global: Malen immer sauber beenden, auch wenn ausserhalb losgelassen wird
    this._removeDocStops();
    this._docStops = [
      ["pointerup", stop],
      ["pointercancel", stop],
    ];
    this._docStops.forEach(([n, fn]) => document.addEventListener(n, fn));
    // Fallback: pro-Zelle-Handler, falls elementFromPoint durch Overlays gestoert wird
    this._cells.forEach((cellEl) => {
      cellEl.addEventListener("pointerenter", () => {
        if (this._painting !== undefined) this._paintTo(cellEl);
      });
    });
    const btnRow = document.createElement("div");
    btnRow.className = "fd-flex";
    ctlCol.appendChild(btnRow);
    mkBtn(btnRow, "An Display senden", () => this._sendBitmap(), "");
    mkBtn(btnRow, "Alles an", () => this._forEachPaint((x, y) => this._paint[y][x] = true));
    mkBtn(btnRow, "Alles aus", () => {
      // Aktuellen Zustand als 'Autosave' sichern, bevor alles geloescht wird
      const hasPaint = this._paint.some((row) => row.some(Boolean));
      if (this._elements.length || hasPaint) {
        const layouts = this._loadLS("flipdot-layouts", {});
        layouts["Autosave"] = {
          els: this._elements.map((e) => ({ t: e.t, x: e.x, y: e.y, s: e.s, inv: e.inv, bold: e.bold, text: e.text, fmt: e.fmt, bmp: e.bmp })),
          paint: L.hexRows(this._paint, this._cols, this._rows),
        };
        this._saveLS("flipdot-layouts", layouts);
      }
      this._clearSubs();
      if (this._clockTimer) { clearInterval(this._clockTimer); this._clockTimer = null; }
      this._elements = [];
      this._forEachPaint((x, y) => this._paint[y][x] = false);
      this._sendBitmap();
      this._render();
    });
    const bmpRow = document.createElement("div");
    bmpRow.className = "fd-flex";
    ctlCol.appendChild(bmpRow);
    const bmpName = document.createElement("input");
    bmpName.type = "text";
    bmpName.className = "fd-in";
    bmpName.style.flex = "0 0 auto";
    bmpName.style.width = "120px";
    bmpName.style.alignSelf = "center";
    bmpName.placeholder = "Grafikname";
    bmpRow.appendChild(bmpName);
    bmpRow.insertBefore(mkBtn(bmpRow, "Als Grafik speichern", () => {
      // Bounding-Box der gemalten Pixel ermitteln
      let minX = this._cols, minY = this._rows, maxX = -1, maxY = -1;
      for (let y = 0; y < this._rows; y++)
        for (let x = 0; x < this._cols; x++)
          if (this._paint[y][x]) {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
          }
      if (maxX < 0) return; // nichts gemalt
      const art = [];
      for (let y = minY; y <= maxY; y++) {
        let row = "";
        for (let x = minX; x <= maxX; x++) row += this._paint[y][x] ? "#" : ".";
        art.push(row);
      }
      const name = bmpName.value.trim() || ("Grafik " + Date.now());
      const custom = this._loadLS("flipdot-bmps", {});
      custom[name] = art;
      this._saveLS("flipdot-bmps", custom);
      bmpName.value = name;
      this._render();
    }), bmpName);


    const secElem = mkSection("Elemente", leftCol);
    const addRow = document.createElement("div");
    addRow.className = "fd-row";
    secElem.appendChild(addRow);
    const add = (t, def) => {
      this._elements.push(Object.assign({ t, x: 0, y: 0, s: t === "bmp" ? 1 : 7, inv: false }, def));
      this._saveElements();
      this._render();
    };
    mkBtn(addRow, "+ Text", () => add("text", { text: "Text" }));
    mkBtn(addRow, "+ Vorlage", () => add("tpl", { text: "{{ now().strftime('%H:%M') }}", y: 4 }));
    mkBtn(addRow, "+ Uhr", () => add("clock", { fmt: "%H:%M", y: 5 }));
    mkBtn(addRow, "+ Grafik", () => add("bmp", { bmp: Object.keys(L.BITMAPS)[0] }));
    const layRow = document.createElement("div");
    layRow.className = "fd-row";
    layRow.style.marginTop = "6px";
    secElem.appendChild(layRow);
    const laySel = document.createElement("select");
    laySel.className = "fd-sl";
    const layName = document.createElement("input");
    layName.className = "fd-in fd-num";
    layName.style.width = "110px";
    layName.placeholder = "Name";
    layRow.appendChild(laySel);
    layRow.appendChild(layName);
    const refreshLayouts = () => {
      const names = Object.keys(this._loadLS("flipdot-layouts", {}));
      laySel.innerHTML = "";
      names.forEach((n) => {
        const o = document.createElement("option");
        o.value = n; o.textContent = n;
        laySel.appendChild(o);
      });
      if (!names.length) {
        const o = document.createElement("option");
        o.textContent = "(kein Layout gespeichert)";
        laySel.appendChild(o);
      }
    };
    refreshLayouts();
    mkBtn(layRow, "Speichern", () => {
      const name = layName.value.trim() || laySel.value || ("Layout " + Date.now());
      const layouts = this._loadLS("flipdot-layouts", {});
      layouts[name] = {
        els: this._elements.map((e) => ({ t: e.t, x: e.x, y: e.y, s: e.s, inv: e.inv, bold: e.bold, text: e.text, fmt: e.fmt, bmp: e.bmp })),
        paint: L.hexRows(this._paint, this._cols, this._rows),
      };
      this._saveLS("flipdot-layouts", layouts);
      layName.value = name;
      refreshLayouts();
    });
    mkBtn(layRow, "Laden", () => {
      const layouts = this._loadLS("flipdot-layouts", {});
      const lay = layouts[laySel.value];
      if (!lay) return;
      this._elements = JSON.parse(JSON.stringify(lay.els));
      this._paint = L.parseHex(lay.paint, this._cols, this._rows);
      this._saveElements();
      this._savePaintSoon();
      this._render();
    });
    mkBtn(layRow, "Löschen", () => {
      const layouts = this._loadLS("flipdot-layouts", {});
      delete layouts[laySel.value];
      this._saveLS("flipdot-layouts", layouts);
      refreshLayouts();
    });
    const elemList = document.createElement("div");
    secElem.appendChild(elemList);
    this._elements.forEach((el, i) => elemList.appendChild(this._elemRow(el, i)));

    const secAuto = mkSection("Auto-Update", rightCol);
    const ar1 = document.createElement("div");
    ar1.className = "fd-flex";
    const arLbl = document.createElement("span");
    arLbl.className = "fd-lbl";
    arLbl.textContent = "Intervall:";
    arLbl.style.flex = "0 0 70px";
    ar1.appendChild(arLbl);
    const intSel = document.createElement("select");
    intSel.className = "fd-sl";
    intSel.style.flex = "0 0 90px";
    [5, 10, 15, 30, 60, 300, 900].forEach((v) => {
      const o = document.createElement("option");
      o.value = v; o.textContent = v < 60 ? v + " s" : (v / 60) + " min";
      if (v === this._autoInt) o.selected = true;
      intSel.appendChild(o);
    });
    intSel.addEventListener("change", () => {
      this._autoInt = Number(intSel.value);
      localStorage.setItem("flipdot-autoint", String(this._autoInt));
      this._startClock();
      this._syncAutoSt();
    });
    ar1.appendChild(intSel);
    const autoBtn = mkBtn(ar1, "", () => {
      this._autoSend = !this._autoSend;
      localStorage.setItem("flipdot-autosend", this._autoSend ? "1" : "0");
      this._syncAutoSt();
      this._startClock();
      if (this._autoSend) this._sendBitmap();
    });
    secAuto.appendChild(ar1);
    const autoSt = document.createElement("div");
    autoSt.className = "fd-x";
    secAuto.appendChild(autoSt);
    this._syncAutoSt = () => {
      const iv = this._autoInt >= 60 ? Math.round(this._autoInt / 60) + " min" : this._autoInt + " s";
      autoBtn.textContent = this._autoSend ? "Automatisch senden: AN" : "Automatisch senden: AUS";
      autoBtn.classList.toggle("act", this._autoSend);
      autoBtn.classList.remove("sec");
      autoSt.textContent = this._autoSend
        ? "Aktiv: Layout wird alle " + iv + " neu gesendet (nur solange dieses Dashboard ge\u00f6ffnet ist)."
        : "Aus: Inhalt wird nur manuell \u00fcber 'An Display senden' \u00fcbertragen.";
    };
    this._syncAutoSt();

    const secCfg = mkSection("Einstellungen", rightCol);
    const mkRow = (label) => {
      const r = document.createElement("div");
      r.className = "fd-flex";
      const l = document.createElement("span");
      l.className = "fd-lbl";
      l.textContent = label;
      l.style.flex = "0 0 130px";
      r.appendChild(l);
      secCfg.appendChild(r);
      return r;
    };
    const intState = this.hass.states[this._cfg.interval_entity];
    const intInput = document.createElement("input");
    intInput.type = "number";
    intInput.className = "fd-in fd-num";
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

    const secLed = mkSection("LED", rightCol);
    if (customElements.get("hui-tile-card")) {
      const tilebox = document.createElement("div");
      tilebox.className = "fd-tilebox";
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
      tilebox.appendChild(tile);
      secLed.appendChild(tilebox);
      this._ledTile = tile;
    } else {
      this._ledTile = null;
      const lr = document.createElement("div");
      lr.className = "fd-flex";
      secLed.appendChild(lr);
      mkBtn(lr, "LED – tippen für Steuerung", () => {
        const ev = new Event("hass-more-info", { bubbles: true, composed: true });
        ev.detail = { entityId: this._cfg.light_entity };
        this.dispatchEvent(ev);
      });
    }

    this._subscribeTemplates();
    this._startClock();
    this._redrawGrid();
    this._syncDynamic();
  }

  _elemRow(el, idx) {
    const L = window.FLIPDOT_LIB;
    const box = document.createElement("div");
    box.className = "fd-elem";
    const row1 = document.createElement("div");
    row1.className = "fd-row";
    const tag = document.createElement("span");
    tag.className = "fd-lbl";
    tag.textContent = { text: "Text", tpl: "Vorlage", clock: "Uhr", bmp: "Grafik" }[el.t] || el.t;
    row1.appendChild(tag);
    const mkLbl = (t) => {
      const l = document.createElement("span");
      l.className = "fd-lbl"; l.textContent = t;
      row1.appendChild(l);
    };
    mkLbl("X:");
    row1.appendChild(this._num(el.x, (v) => { el.x = v; this._saveElements(); this._redrawGrid(); }));
    mkLbl("Y:");
    row1.appendChild(this._num(el.y, (v) => { el.y = v; this._saveElements(); this._redrawGrid(); }));
    const isBmp = el.t === "bmp";
    mkLbl(isBmp ? "Größe:" : "Höhe:");
    const scaleSel = document.createElement("select");
    scaleSel.className = "fd-sl";
    scaleSel.style.flex = "0 0 " + (isBmp ? "62px" : "70px");
    if (isBmp) {
      ["1x", "2x"].forEach((o, i2) => {
        const opt = document.createElement("option");
        opt.value = i2 + 1; opt.textContent = o;
        if ((el.s || 1) === i2 + 1) opt.selected = true;
        scaleSel.appendChild(opt);
      });
    } else {
      // Nur native Zeichensatz-Groessen: 5px und 7px (kein Skalieren)
      const want = (el.s || 7) < 7 ? 5 : 7;
      [5, 7].forEach((hh) => {
        const opt = document.createElement("option");
        opt.value = hh; opt.textContent = hh + "px";
        if (want === hh) opt.selected = true;
        scaleSel.appendChild(opt);
      });
    }
    scaleSel.addEventListener("change", () => {
      el.s = Number(scaleSel.value);
      this._saveElements(); this._redrawGrid();
    });
    row1.appendChild(scaleSel);
    if (!isBmp) {
      const bchk = document.createElement("label");
      bchk.className = "fd-chk";
      const bcb = document.createElement("input");
      bcb.type = "checkbox";
      bcb.checked = !!el.bold;
      bcb.addEventListener("change", () => {
        el.bold = bcb.checked;
        this._saveElements(); this._redrawGrid();
      });
      bchk.appendChild(bcb);
      bchk.appendChild(document.createTextNode("Bold"));
      row1.appendChild(bchk);
    }
    const chk = document.createElement("label");
    chk.className = "fd-chk";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!el.inv;
    cb.addEventListener("change", () => {
      el.inv = cb.checked;
      this._saveElements(); this._redrawGrid();
    });
    chk.appendChild(cb);
    chk.appendChild(document.createTextNode("Inv"));
    row1.appendChild(chk);
    const del = document.createElement("button");
    del.className = "fd-btn sec";
    del.style.marginLeft = "auto";
    del.textContent = "✕";
    del.title = "Element löschen";
    del.addEventListener("click", () => {
      this._elements.splice(idx, 1);
      this._saveElements();
      this._clearSubs();
      if (this._clockTimer) { clearInterval(this._clockTimer); this._clockTimer = null; }
      this._render();
    });
    row1.appendChild(del);
    box.appendChild(row1);

    if (el.t === "text" || el.t === "tpl") {
      const f = document.createElement(el.t === "tpl" ? "textarea" : "input");
      f.className = "fd-tpl";
      f.value = el.text || "";
      f.addEventListener("input", () => {
        el.text = f.value;
        this._saveElements();
        if (el.t === "text") this._redrawGrid();
      });
      box.appendChild(f);
    } else if (el.t === "clock") {
      const cr = document.createElement("div");
      cr.className = "fd-row";
      const fmtIn = document.createElement("input");
      fmtIn.className = "fd-in";
      fmtIn.style.flex = "0 0 130px";
      fmtIn.value = el.fmt || "%H:%M";
      fmtIn.title = "%H Stunden %M Minuten %S Sekunden %d Tag %m Monat";
      fmtIn.addEventListener("input", () => {
        el.fmt = fmtIn.value;
        this._saveElements();
        this._redrawGrid();
      });
      cr.appendChild(fmtIn);
      const hint = document.createElement("span");
      hint.className = "fd-x";
      hint.textContent = "%H %M %S %d %m";
      cr.appendChild(hint);
      box.appendChild(cr);
    } else if (el.t === "bmp") {
      const bs = document.createElement("select");
      bs.className = "fd-sl";
      Object.keys(L.BITMAPS).forEach((n) => {
        const o = document.createElement("option");
        o.value = n; o.textContent = n;
        if (el.bmp === n) o.selected = true;
        bs.appendChild(o);
      });
      bs.addEventListener("change", () => {
        el.bmp = bs.value;
        this._saveElements();
        this._redrawGrid();
      });
      box.appendChild(bs);
    }

    const prev = document.createElement("div");
    prev.className = "fd-x";
    this._updatePreviewText(el, prev);
    box.appendChild(prev);
    el._prevEl = prev;
    if (el.t === "tpl" && el.result === undefined) el.result = el.text;
    return box;
  }

  _updatePreviewText(el, prev) {
    if (el.t === "text") prev.textContent = "→ " + (el.text || "");
    else if (el.t === "tpl") prev.textContent = "→ " + (el.result !== undefined ? el.result : "(…)");
    else if (el.t === "clock") prev.textContent = "→ " + window.FLIPDOT_LIB.formatClock(el.fmt) + " (gerendert auf dem ESP, 1 s)";
    else if (el.t === "bmp") {
      const s = window.FLIPDOT_LIB.bmpSize(el.bmp, el.s || 1);
      prev.textContent = "→ " + el.bmp + (s ? " (" + s.w + "×" + s.h + ")" : "");
    }
  }

  _num(val, cb) {
    const n = document.createElement("input");
    n.type = "number";
    n.className = "fd-in fd-num";
    n.value = val;
    n.addEventListener("change", () => cb(Number(n.value) || 0));
    return n;
  }

  _saveElements() { this._saveLS("flipdot-elements", this._elements); }

  _subscribeTemplates() {
    this._clearSubs();
    this._elements.forEach((el, i) => {
      if (el.t !== "tpl") return;
      this.hass.connection.subscribeMessage((msg) => {
        this._elements[i].result = msg.result;
        if (this._elements[i]._prevEl)
          this._updatePreviewText(this._elements[i], this._elements[i]._prevEl);
        this._redrawGrid();
        // Vorlagen live aufs Display: sofort senden, aber max. 1x/Sekunde
        if (this._autoSend && Date.now() - (this._lastSend || 0) > 900) this._sendBitmap();
      }, { type: "render_template", template: el.text })
        .then((unsub) => this._subs.push(unsub))
        .catch((err) => {
          this._elements[i].result = "(Fehler: " + String((err && err.message) || err).slice(0, 60) + ")";
          if (this._elements[i]._prevEl) this._updatePreviewText(this._elements[i], this._elements[i]._prevEl);
          this._redrawGrid();
        });
    });
  }

  // Uhr + Vorlagen-Vorschau tickt sekündlich (reine Vorschau, kein Senden).
  // Das Senden macht der Autosend-Timer im konfigurierten Intervall.
  _startClock() {
    if (this._clockTimer) { clearInterval(this._clockTimer); this._clockTimer = null; }
    if (this._autoTimer) { clearInterval(this._autoTimer); this._autoTimer = null; }
    if (this._elements.some((e) => e.t === "clock")) {
      const tick = () => {
        this._elements.forEach((e) => {
          if (e.t === "clock" && e._prevEl) this._updatePreviewText(e, e._prevEl);
        });
        this._redrawGrid();
      };
      tick();
      this._clockTimer = setInterval(tick, 1000);
    }
    if (this._autoSend)
      this._autoTimer = setInterval(() => this._sendBitmap(), (this._autoInt || 15) * 1000);
  }

  // Element-Layer als Bool-Grid; skipClock: Uhr-Pixel weglassen, denn die
  // Uhr wird auf dem ESP gerendert und darf nicht in der Basis-Bitmap landen.
  _elemGrid(skipClock) {
    const L = window.FLIPDOT_LIB;
    const g = [];
    for (let y = 0; y < this._rows; y++) g.push(new Array(this._cols).fill(false));
    this._elements.forEach((el) => {
      if (skipClock && el.t === "clock") return;
      if (el.t === "text") L.drawText(g, this._cols, this._rows, el.text, el.x, el.y, el.s || 7, el.inv, !!el.bold);
      else if (el.t === "tpl") L.drawText(g, this._cols, this._rows,
        el.result !== undefined ? el.result : "", el.x, el.y, el.s || 7, el.inv, !!el.bold);
      else if (el.t === "clock") L.drawText(g, this._cols, this._rows,
        L.formatClock(el.fmt), el.x, el.y, el.s || 7, el.inv, !!el.bold);
      else if (el.t === "bmp") L.drawBmp(g, this._cols, this._rows, el.bmp, el.x, el.y, el.s || 1, el.inv);
    });
    return g;
  }

  _redrawGrid() {
    const L = window.FLIPDOT_LIB;
    if (!L) return;
    this._elemOn = this._elemGrid(false);
    for (let y = 0; y < this._rows; y++)
      for (let x = 0; x < this._cols; x++) {
        const cell = this._cells[y * this._cols + x];
        cell.classList.toggle("on", !!(this._paint[y][x] || this._elemOn[y][x]));
        cell.dataset.p = this._paint[y][x] ? "1" : "0";
      }
  }

  // Gemalte Pixel persistent ablegen (entprellt): ueberleben einen Reload
  // des Dashboards. Wird bei jeder Mal-Aenderung und beim Laden eines
  // Layouts aufgerufen.
  _savePaintSoon() {
    if (this._paintTimer) clearTimeout(this._paintTimer);
    this._paintTimer = setTimeout(() => {
      this._paintTimer = null;
      const L = window.FLIPDOT_LIB;
      if (L && this._paint && this._paint.length === this._rows && this._paint[0] &&
          this._paint[0].length === this._cols)
        this._saveLS("flipdot-paint", {
          c: this._cols, r: this._rows,
          hex: L.hexRows(this._paint, this._cols, this._rows),
        });
    }, 400);
  }

  _applyPaint(cell) {
    const x = Number(cell.dataset.x), y = Number(cell.dataset.y);
    this._paint[y][x] = this._painting;
    cell.dataset.p = this._painting ? "1" : "0";
    cell.classList.toggle("on", !!(this._painting || this._elemOn[y][x]));
    this._savePaintSoon();
  }

  // Vom letzten gemalten Pixel eine durchgehende Linie zur Zielzelle ziehen,
  // damit schnelles Ziehen keine Luecken laesst.
  _paintTo(cell) {
    const x = Number(cell.dataset.x), y = Number(cell.dataset.y);
    if (this._lastPaint) {
      let x0 = this._lastPaint.x, y0 = this._lastPaint.y;
      const dx = Math.abs(x - x0), sx = x0 < x ? 1 : -1;
      const dy = -Math.abs(y - y0), sy = y0 < y ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        const c = this._cells[y0 * this._cols + x0];
        if (c) this._applyPaint(c);
        if (x0 === x && y0 === y) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    } else {
      this._applyPaint(cell);
    }
    this._lastPaint = { x, y };
  }

  _removeDocStops() {
    (this._docStops || []).forEach(([n, fn]) => document.removeEventListener(n, fn));
    this._docStops = [];
  }

  _forEachPaint(fn) {
    for (let y = 0; y < this._rows; y++)
      for (let x = 0; x < this._cols; x++) fn(x, y);
    this._redrawGrid();
    this._savePaintSoon();
  }

  _sendBitmap() {
    const L = window.FLIPDOT_LIB;
    this._syncClockCfg();
    const base = this._elemGrid(true);  // ohne Uhr-Pixel: die zeichnet der ESP selbst
    const grid = [];
    for (let y = 0; y < this._rows; y++) {
      const row = new Array(this._cols);
      for (let x = 0; x < this._cols; x++)
        row[x] = !!(this._paint[y][x] || base[y][x]);
      grid.push(row);
    }
    this._lastSend = Date.now();
    this.hass.callService("esphome", this._cfg.draw_service, {
      rows: L.hexRows(grid, this._cols, this._rows),
    });
  }

  // Uhr-Einstellungen (Position, Groesse, Format, Invertiert, Bold) an die
  // ESP-Entities pushen. Nur bei Abweichung, damit nichts gespammt wird.
  _syncClockCfg() {
    if (!this.hass) return;
    const st = (id) => this.hass.states[id];
    const sw = st(this._cfg.clock_switch);
    if (!sw) return;  // Firmware noch ohne Uhr-Entities
    const el = this._elements.find((e) => e.t === "clock");
    const call = (dom, svc, data) => this.hass.callService(dom, svc, data);
    if (el && sw.state !== "on") call("switch", "turn_on", { entity_id: this._cfg.clock_switch });
    if (!el && sw.state === "on") call("switch", "turn_off", { entity_id: this._cfg.clock_switch });
    if (!el) return;
    const num = (ent, val) => {
      const s = st(ent);
      if (s && Number(s.state) !== Number(val))
        call("number", "set_value", { entity_id: ent, value: Number(val) });
    };
    num(this._cfg.clock_x, el.x || 0);
    num(this._cfg.clock_y, el.y || 0);
    num(this._cfg.clock_size, el.s || 7);
    const f = st(this._cfg.clock_fmt);
    if (f && f.state !== (el.fmt || "%H:%M"))
      call("text", "set_value", { entity_id: this._cfg.clock_fmt, value: el.fmt || "%H:%M" });
    const boolSw = (ent, want) => {
      const s = st(ent);
      if (s && s.state !== "unavailable" && (s.state === "on") !== !!want)
        call("switch", "toggle", { entity_id: ent });
    };
    boolSw(this._cfg.clock_inv, el.inv);
    boolSw(this._cfg.clock_bold, !!el.bold);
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
  description: "Pixel-Editor mit WYSIWYG-Elementen (Text/Vorlage/Uhr/Grafik), Layouts, LED-Tile",
});
