// Build-Kennung: in der Konsole und in der Statuszeile sichtbar -
// zeigt sofort, ob der Browser wirklich den aktuellen Stand laedt.
const CARD_BUILD = "b972783f";
console.info("[flipdot-card] Build " + CARD_BUILD);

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
      clock_upd: "select.flip_klein_clock_update",
      clock_inv: "switch.flip_klein_clock_invert",
      clock_bold: "switch.flip_klein_clock_bold",
      alert_button: "button.flip_klein_display_alarm",
      alert_bmp_service: "esp_flip_klein_set_alert_bitmap",
      alert_count: "number.flip_klein_alert_count",
      alert_speed: "number.flip_klein_alert_speed",
      action_led_service: "esp_flip_klein_set_alert_led",
      action_led_entity: "light.flip_klein_action_1_led",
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
      if (el.t === "clock" && !el.upd) el.upd = "60s";
      delete el.tpl;
    });
    // Alarm ist KEIN Element mehr: Blink-Einstellungen liegen separat im
    // localStorage, das Bild kommt aus der festen Layout-Vorlage "Action 1".
    this._alertCfg = this._loadLS("flipdot-alert", {});
    if (!this._alertCfg.count) this._alertCfg.count = 5;
    if (!this._alertCfg.speed) this._alertCfg.speed = 600;
    this._elements = this._elements.filter((e) => e.t !== "alert");  // Migration
    // Feste Layout-Vorlage "Action 1" (Inhalt des Start-Buttons), nicht loeschbar
    const layouts0 = this._loadLS("flipdot-layouts", {});
    // Migration: frueher hiess die feste Vorlage "Alarm"
    if (layouts0["Alarm"] && !layouts0["Action 1"]) {
      layouts0["Action 1"] = layouts0["Alarm"];
      delete layouts0["Alarm"];
      this._saveLS("flipdot-layouts", layouts0);
    }
    if (!layouts0["Action 1"]) {
      const cols0 = this._cfg.cols || 28, rows0 = this._cfg.rows || 16;
      const full = (((1 << cols0) - 1) >>> 0) << (32 - cols0);
      const paint0 = [];
      for (let y = 0; y < rows0; y++)
        paint0.push((y === 0 || y === rows0 - 1 ? full >>> 0 : 0).toString(16).padStart(8, "0"));
      layouts0["Action 1"] = {
        els: [{ t: "text", text: "START", x: 1, y: 6, s: 5 }],
        paint: paint0,
      };
      this._saveLS("flipdot-layouts", layouts0);
    }
    // Migration: frueher separat gespeicherte gemalte Pixel (flipdot-paint)
    // werden jetzt als eigenes "paint"-Element in der Elemente-Liste gefuehrt.
    let oldPaint = null;
    try { oldPaint = JSON.parse(localStorage.getItem("flipdot-paint")); } catch (err) { oldPaint = null; }
    if (oldPaint && oldPaint.c === (this._cfg.cols || 28) && Array.isArray(oldPaint.hex) &&
        !this._elements.some((e) => e.t === "paint")) {
      this._elements.push({ t: "paint", x: 0, y: 0, hex: oldPaint.hex });
      localStorage.removeItem("flipdot-paint");
    }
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
    if (this._cloudT) { clearTimeout(this._cloudT); this._cloudT = null; }
    if (this._pollT) { clearInterval(this._pollT); this._pollT = null; }
  }

  _loadLS(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  _saveLS(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
    // Cloud-Sync: Aenderungen an Layouts/Elementen/Grafiken/Alarm werden
    // (entprellt) in ein verstecktes HA-Dashboard geschrieben und stehen
    // damit auf allen Geraeten (und Instanzen) zur Verfuegung.
    if (!this._applyingCloud && ["flipdot-elements", "flipdot-layouts", "flipdot-bmps", "flipdot-alert"].includes(key)) {
      this._lastLocalChange = Date.now();  // Cloud-Poll waehrend der Arbeit nicht ueberschreiben
      this._cloudSync();
    }
  }

  // ---------- Cloud-Sync (verstecktes Dashboard "flipdot-store") ----------
  _toast(msg) {
    const st = this._elsStatus && this._elsStatus.stMsg;
    if (!st) return;
    st.textContent = msg;
    st.classList.add("on");
    if (this._toastT) clearTimeout(this._toastT);
    this._toastT = setTimeout(() => st.classList.remove("on"), 3000);
  }

  _cloudSync() {
    if (this._cloudT) clearTimeout(this._cloudT);
    this._cloudT = setTimeout(() => { this._cloudT = null; this._cloudSave(); }, 1200);
  }
  _cloudData() {
    return {
      elements: this._elements
        .map((e) => ({ t: e.t, x: e.x, y: e.y, s: e.s, inv: e.inv, bold: e.bold,
          text: e.text, fmt: e.fmt, bmp: e.bmp, hex: e.hex, upd: e.upd }))
        .filter((e) => e.t !== "text" || (e.text || "").trim() !== ""),  // Geist-Elemente nie synchronisieren
      layouts: this._loadLS("flipdot-layouts", {}),
      bmps: this._loadLS("flipdot-bmps", {}),
      alert: this._alertCfg || {},
      // Monoton: nie kleiner als der zuletzt gesehene Cloud-Stand (+1) -
      // ein Geraet mit vorgehender Uhr kann sonst aeltere Staende "neuer" machen.
      ts: Math.max(Date.now(), ((this._cloudCfg && this._cloudCfg._flipdot && this._cloudCfg._flipdot.ts) || 0)) + 1,
    };
  }
  async _cloudSave() {
    if (!this.hass || this._cloudBroken) return;
    try {
      if (!this._cloudCfg) {
        try {
          const res = await this.hass.callWS({ type: "lovelace/config", url_path: "flipdot-store" });
          // Hinweis: HA liefert die Config DIREKT als Ergebnis (config.async_json),
          // nicht als {config: ...} - beide Formen hier abdecken.
          const cfg = (res && res.config) || res || {};
          this._cloudCfg = cfg;
        } catch (e) {
          // Dashboard fehlt evtl. noch (oder existiert schon ohne Config):
          // Create versuchen, aber ein Scheitern (z.B. bereits vorhanden) nicht
          // abbrechen - gespeichert wird in jedem Fall.
          try {
            await this.hass.callWS({
              type: "lovelace/dashboards/create",
              url_path: "flipdot-store", title: "Flipdot Sync",
              show_in_sidebar: false, require_admin: false,
            });
          } catch (e2) { /* existiert bereits - weitergehen */ }
          this._cloudCfg = { title: "Flipdot Sync", views: [] };
        }
      }
      this._cloudCfg._flipdot = this._cloudData();
      await this.hass.callWS({
        type: "lovelace/config/save", url_path: "flipdot-store", config: this._cloudCfg,
      });
      this._appliedTs = this._cloudCfg._flipdot.ts;
    } catch (e) {
      console.warn("Flipdot-Card: Cloud-Sync fehlgeschlagen (localStorage bleibt aktiv)", e);
      const m = e && (e.message || e.code || String(e));
      this._toast("Sync-Fehler: " + m);
    }
  }
  _cloudApply(d) {
    this._applyingCloud = true;
    this._elements = d.elements
      .map((e) => Object.assign({}, e))
      .filter((e) => e.t !== "text" || (e.text || "").trim() !== "");  // Geist-Elemente wegwerfen
    const layouts = d.layouts || {};
    if (layouts["Alarm"] && !layouts["Action 1"]) {
      layouts["Action 1"] = layouts["Alarm"];
      delete layouts["Alarm"];
    }
    if (!layouts["Action 1"])
      layouts["Action 1"] = this._loadLS("flipdot-layouts", {})["Action 1"];
    this._saveLS("flipdot-layouts", layouts);
    this._saveLS("flipdot-bmps", d.bmps || {});
    if (d.alert && d.alert.count)
      this._alertCfg = d.alert;
    this._saveLS("flipdot-alert", this._alertCfg);
    this._saveLS("flipdot-elements", this._elements);
    this._applyingCloud = false;
    this._paintEl = null; this._paint = null;
    this._appliedTs = d.ts;
    this._alertPushed = false;  // Alarm-Bitmap mit dem synchronisierten Stand erneut pushen
    if (this._content) this._render();
  }
  async _cloudLoad() {
    if (this._cloudTried) return;
    this._cloudTried = true;
    if (!this.hass) return;
    try {
      const res = await this.hass.callWS({ type: "lovelace/config", url_path: "flipdot-store" });
          // Hinweis: HA liefert die Config DIREKT als Ergebnis (config.async_json),
          // nicht als {config: ...} - beide Formen hier abdecken.
          const cfg = (res && res.config) || res || {};
      this._cloudCfg = cfg;
      const d = this._cloudCfg._flipdot;
      if (d && d.ts && Array.isArray(d.elements)) {
        this._cloudApply(d);
      } else {
        // Noch kein Cloud-Stand: lokalen Stand einmalig hochladen
        this._cloudSave();
        this._toast("Vorlagen mit Home Assistant synchronisiert");
      }
    } catch (e) {
      // Dashboard fehlt: anlegen lassen und lokalen Stand hochladen
      this._cloudSave();
    }
  }
  _cloudPoll() {
    if (this._pollT) return;
    this._pollT = setInterval(async () => {
      // lokal am Arbeiten: weder offene Debounce-Speicherung noch Malen noch
      // eine Aenderung der letzten 10 s darf vom Cloud-Stand ueberschrieben werden
      if (!this.hass || this._cloudT || this._painting !== undefined ||
          this._openMenu ||  // offenes Element-Menue: kein Neu-Aufbau der UI
          Date.now() - (this._lastLocalChange || 0) < 10000) return;
      try {
        const res = await this.hass.callWS({ type: "lovelace/config", url_path: "flipdot-store" });
          // Hinweis: HA liefert die Config DIREKT als Ergebnis (config.async_json),
          // nicht als {config: ...} - beide Formen hier abdecken.
          const cfg = (res && res.config) || res || {};
        this._cloudCfg = cfg;
        const d = this._cloudCfg._flipdot;
        if (d && d.ts && d.ts > (this._appliedTs || 0) && Array.isArray(d.elements))
          this._cloudApply(d);
      } catch (e) { /* Sync-Dashboard (noch) nicht vorhanden */ }
    }, 30000);
  }
  _clearSubs() {
    (this._subs || []).forEach((u) => {
      try { u(); } catch (e) { /* Verbindung evtl. weg - nicht blockieren */ }
    });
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
.fd-cell{width:18px;height:18px;border-radius:50%;background:rgba(255,230,0,.13);cursor:pointer;touch-action:none;}.fd-cell.on{background:#ffe600;box-shadow:0 0 7px rgba(255,230,0,.75);}.fd-flex{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px;}.fd-btn{height:34px;padding:0 14px;border-radius:999px;border:none;cursor:pointer;font-size:13px;font-weight:600;font-family:inherit;color:#1a1a1a;background:#ffe600;transition:filter .15s,transform .05s;}.fd-btn:hover{filter:brightness(1.12);}.fd-btn:active{transform:scale(.97);}.fd-btn.sec{background:rgba(255,230,0,.16);color:var(--primary-text-color,#fff);}.fd-btn.sec:hover{background:rgba(255,230,0,.3);}.fd-btn.act{background:rgba(255,230,0,.45);color:#1a1a1a;}.fd-in,.fd-tpl,.fd-sl{height:34px;padding:0 10px;font-size:13px;background:rgba(125,125,125,.24);border:1px solid rgba(125,125,125,.5);border-radius:8px;color:var(--primary-text-color,#fff);font-family:inherit;outline:none;flex:1;min-width:0;}.fd-tpl{height:auto;min-height:48px;padding:8px 10px;width:100%;font-family:ui-monospace,Menlo,Consolas,monospace;resize:vertical;line-height:1.5;font-size:12.5px;}.fd-in:focus,.fd-tpl:focus,.fd-sl:focus{border-color:#ffe600;box-shadow:0 0 0 1px rgba(255,230,0,.35);background:rgba(125,125,125,.32);}.fd-in::placeholder,.fd-tpl::placeholder{color:rgba(155,163,175,.85);}.fd-num{width:54px;flex:0 0 auto;text-align:center;font-size:13px;}.fd-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;}.fd-lbl{color:var(--secondary-text-color,#9ba3af);font-size:12.5px;}.fd-elem{border:1px solid rgba(125,125,125,.25);border-radius:12px;padding:8px;margin-top:8px;display:flex;flex-direction:column;gap:5px;}.fd-elem .fd-row{gap:5px;}.fd-x{font-size:12px;color:var(--secondary-text-color,#9ba3af);line-height:1.45;}.fd-chk{display:flex;align-items:center;gap:5px;font-size:12.5px;color:var(--secondary-text-color,#9ba3af);}.fd-chk input{accent-color:#ffe600;}.fd-elem{position:relative;}.fd-menu{position:absolute;right:8px;top:40px;z-index:30;display:none;flex-direction:column;gap:2px;min-width:170px;padding:5px;border:1px solid rgba(125,125,125,.5);border-radius:10px;background:var(--card-background-color,#1c1c1c);box-shadow:0 6px 18px rgba(0,0,0,.55);}.fd-mitem{display:block;width:100%;text-align:left;background:none;border:none;cursor:pointer;font-family:inherit;font-size:12.5px;color:var(--primary-text-color,#fff);padding:7px 10px;border-radius:7px;}.fd-mitem:hover{background:rgba(255,230,0,.18);}.fd-mitem.danger{color:#ff9f9f;}.fd-mitem.danger:hover{background:rgba(255,60,60,.2);}.fd-wrap{user-select:text;-webkit-user-select:text;}.fd-grid{user-select:none;-webkit-user-select:none;}.fd-stmsg{font-size:12.5px;font-weight:700;color:#ffe600;opacity:0;transition:opacity .25s;max-width:60%;}.fd-stmsg.on{opacity:1;}.fd-sep{height:1px;background:rgba(125,125,125,.3);margin:14px 0 4px;}`;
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
    const stMsg = document.createElement("span");  // Speichern/Laden-Meldungen (ehem. Toasts)
    stMsg.className = "fd-stmsg";
    statusRow.appendChild(stMsg);
    secStatus.appendChild(statusRow);
    this._elsStatus = { dot, stOnline, stUpd, stVer, stMsg };
    // Cloud-Stand frueh laden (unabhaengig vom weiteren Render-Erfolg)
    this._cloudLoad();
    this._cloudPoll();

    const secEditor = mkSection("Pixel-Editor", leftCol), gridbox = document.createElement("div");
    gridbox.className = "fd-gridbox";
    const grid = document.createElement("div");
    grid.className = "fd-grid";
    grid.style.setProperty("--fd-cols", this._cols);
    this._cells = [];
    // Gemalte Pixel leben als eigenes Element ("paint") in der Elemente-
    // Liste: persistent, per X/Y verschiebbar, duplizierbar. Die letzte
    // paint-Ebene ist das aktive Malziel. Bleibt dieselbe Ebene aktiv,
    // wird das Live-Grid NICHT neu aus el.hex geparst - ungespeicherte
    // Malstriche (Entprellung 400 ms) duerfen nicht verloren gehen.
    const prevPaintEl = this._paintEl;
    this._paintEl = null;
    for (const pel of this._elements) if (pel.t === "paint") this._paintEl = pel;
    if (this._paintEl) {
      if (prevPaintEl === this._paintEl && this._paint && this._paint.length === this._rows &&
          this._paint[0] && this._paint[0].length === this._cols) {
        // Live-Grid behalten
      } else {
        this._paint = L.parseHex(this._paintEl.hex || [], this._cols, this._rows);
      }
    } else {
      this._paint = null;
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
      if (this._paintElPending) {
        this._paintElPending = false;
        this._render();
      }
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
    mkBtn(btnRow, "Alles an", () => { this._ensurePaintEl(); this._forEachPaint((x, y) => this._paint[y][x] = true); });
    mkBtn(btnRow, "Alles aus", () => {
      // Aktuellen Zustand als 'Autosave' sichern, bevor alles geloescht wird
      const hasPaint = !!(this._paint && this._paint.some((row) => row.some(Boolean)));
      if (this._elements.length || hasPaint) {
        const layouts = this._loadLS("flipdot-layouts", {});
        layouts["Autosave"] = {
          els: this._elements
            .map((e) => ({ t: e.t, x: e.x, y: e.y, s: e.s, inv: e.inv, bold: e.bold, text: e.text, fmt: e.fmt, bmp: e.bmp, hex: e.hex, upd: e.upd, count: e.count, speed: e.speed }))
            .filter((e) => e.t !== "text" || (e.text || "").trim() !== ""),
          paint: this._paint ? L.hexRows(this._paint, this._cols, this._rows) : [],
        };
        this._saveLS("flipdot-layouts", layouts);
      }
      this._clearSubs();
      if (this._clockTimer) { clearInterval(this._clockTimer); this._clockTimer = null; }
      this._elements = [];
      this._paintEl = null;
      this._paint = null;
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
      if (!this._paint) return; // nichts gemalt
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
      // Auswahl merken: Das Dropdown darf nach dem Laden/Speichern (Re-Render)
      // nicht auf den ersten Eintrag (Alarm) zurueckspringen.
      const want = this._selName && names.includes(this._selName) ? this._selName : null;
      if (want) laySel.value = want;
    };
    laySel.addEventListener("change", () => { this._selName = laySel.value; });
    refreshLayouts();
    mkBtn(layRow, "Speichern", () => {
      const name = layName.value.trim() || laySel.value || ("Layout " + Date.now());
      const layouts = this._loadLS("flipdot-layouts", {});
      const existed = !!layouts[name];
      layouts[name] = {
        // Leere Text-Elemente (nur Whitespace) gehoeren nicht in eine Vorlage
        els: this._elements
          .map((e) => ({ t: e.t, x: e.x, y: e.y, s: e.s, inv: e.inv, bold: e.bold, text: e.text, fmt: e.fmt, bmp: e.bmp, hex: e.hex, upd: e.upd, count: e.count, speed: e.speed }))
          .filter((e) => e.t !== "text" || (e.text || "").trim() !== ""),
        paint: this._paint ? L.hexRows(this._paint, this._cols, this._rows) : [],
      };
      this._saveLS("flipdot-layouts", layouts);
      layName.value = name;
      refreshLayouts();
      // Action-1-Vorlage gespeichert -> neuen Inhalt sofort an den ESP pushen
      if (name === "Action 1") {
        this._syncAlertCfg();
        this._toast(existed ? "Action-1-Vorlage \u00fcberschrieben und an den ESP gesendet" : "Action-1-Vorlage gespeichert und an den ESP gesendet");
      } else {
        this._toast(existed ? ("Layout \u201e" + name + "\u201c \u00fcberschrieben") : ("Layout \u201e" + name + "\u201c gespeichert"));
      }
    });
    mkBtn(layRow, "Laden", () => {
      const layouts = this._loadLS("flipdot-layouts", {});
      const lay = layouts[laySel.value];
      if (!lay) return;
      this._elements = JSON.parse(JSON.stringify(lay.els))
        .filter((e) => e.t !== "text" || (e.text || "").trim() !== "");  // leere Text-Elemente sind Geister
      // Alte Layouts ohne paint-Element: separates paint-Feld uebernehmen
      if (Array.isArray(lay.paint) && lay.paint.length &&
          !this._elements.some((e) => e.t === "paint"))
        this._elements.push({ t: "paint", x: 0, y: 0, hex: lay.paint });
      this._saveElements();
      this._render();
      this._toast("Layout \u201e" + laySel.value + "\u201c geladen");
      this._selName = laySel.value;
    });
    mkBtn(layRow, "Löschen", () => {
      if (laySel.value === "Action 1") {
        this._toast("Alarm ist eine feste Vorlage und kann nicht gelöscht werden");
        return;  // feste Vorlage, nicht loeschbar
      }
      const layouts = this._loadLS("flipdot-layouts", {});
      delete layouts[laySel.value];
      this._saveLS("flipdot-layouts", layouts);
      refreshLayouts();
      this._toast("Layout \u201e" + laySel.value + "\u201c gelöscht");
    });
    // Optische Trennung: Vorlagen-Speichern/Laden oben, Arbeitsflaeche unten
    const sep = document.createElement("div");
    sep.className = "fd-sep";
    secElem.appendChild(sep);
    const sepCap = document.createElement("div");
    sepCap.className = "fd-x";
    sepCap.style.margin = "8px 0 2px";
    sepCap.textContent = "Elemente (Arbeitsfl\u00e4che):";
    secElem.appendChild(sepCap);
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
    // Action 1: laeuft komplett auf dem ESP (Bitmap mittig, Linien oben/unten,
    // 5x blinken, danach vorheriger Inhalt)
    const alarmRow = mkRow("Action 1 auf dem Display");
    alarmRow.style.marginTop = "14px";
    const alarmBtn = mkBtn(alarmRow, "Start", () => {
      // LED-Modus immer frisch pushen: nach einem ESP-Reboot/Flash sind die
      // Globals zurueckgesetzt, und der Dedup wuerde das nie nachziehen.
      this._syncActionLed(true);
      this.hass.callService("button", "press", { entity_id: this._cfg.alert_button });
    });
    alarmBtn.style.height = "44px";
    alarmBtn.style.fontSize = "15px";
    alarmBtn.style.padding = "0 22px";
    // Blink-Steuerung: wie oft und wie schnell (liegt nicht mehr in den Elementen)
    const cntIn = document.createElement("input");
    cntIn.type = "number";
    cntIn.className = "fd-in fd-num";
    cntIn.min = 1; cntIn.max = 20; cntIn.value = this._alertCfg.count || 5;
    cntIn.title = "Wie oft geblinkt wird";
    cntIn.style.width = "54px";
    cntIn.addEventListener("change", () => {
      this._alertCfg.count = Number(cntIn.value) || 5;
      this._saveLS("flipdot-alert", this._alertCfg);
      this._syncAlertCfg();
    });
    alarmRow.appendChild(cntIn);
    const cntLbl = document.createElement("span");
    cntLbl.className = "fd-lbl";
    cntLbl.textContent = "x,";
    alarmRow.appendChild(cntLbl);
    const spdIn = document.createElement("input");
    spdIn.type = "number";
    spdIn.className = "fd-in fd-num";
    spdIn.min = 100; spdIn.max = 2000; spdIn.step = 50; spdIn.value = this._alertCfg.speed || 600;
    spdIn.title = "Blinkgeschwindigkeit (ms an, aus = halbe Zeit)";
    spdIn.style.width = "64px";
    spdIn.addEventListener("change", () => {
      this._alertCfg.speed = Number(spdIn.value) || 600;
      this._saveLS("flipdot-alert", this._alertCfg);
      this._syncAlertCfg();
    });
    alarmRow.appendChild(spdIn);
    const spdLbl = document.createElement("span");
    spdLbl.className = "fd-lbl";
    spdLbl.textContent = "ms";
    alarmRow.appendChild(spdLbl);

    // LED-Modus während der Action: Farbe, Helligkeit und Effekt werden
    // über die "Fake-Lampe" Action 1 LED mit dem Standard-HA-Lichtdialog
    // eingestellt. Dieser Chip zeigt den aktuellen Modus und öffnet den
    // Dialog (hass-more-info); der ESP übernimmt die Werte beim nächsten
    // Action-Start und stellt danach den vorherigen LED-Zustand wieder her.
    const ledLbl = document.createElement("span");
    ledLbl.className = "fd-lbl";
    ledLbl.textContent = "LED:";
    ledLbl.style.marginLeft = "12px";
    alarmRow.appendChild(ledLbl);
    this._ledChip = mkBtn(alarmRow, "LED", () => {
      const ev = new window.Event("hass-more-info", { bubbles: true, composed: true });
      ev.detail = { entityId: this._cfg.action_led_entity };
      this.dispatchEvent(ev);
    });
    this._ledChip.title =
      "LED-Modus der Action im Standard-Lichtdialog einstellen (Farbe, Helligkeit, Effekt)";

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
    // Alarm-Bitmap einmal pro Sitzung pushen (falls der ESP neu gebootet hat)
    if (!this._alertPushed) { this._alertPushed = true; this._syncAlertCfg(true); }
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
    tag.textContent = { text: "Text", tpl: "Vorlage", clock: "Uhr", bmp: "Grafik", paint: "Gemalt" }[el.t] || el.t;
    row1.appendChild(tag);
    const mkLbl = (t) => {
      const l = document.createElement("span");
      l.className = "fd-lbl"; l.textContent = t;
      row1.appendChild(l);
    };
    mkLbl("X:");
    row1.appendChild(this._num(el.x, (v) => {
      el.x = v;  // Paint: reiner Versatz - Pixel bleiben auch ausserhalb erhalten
      this._saveElements(); this._redrawGrid();
    }));
    mkLbl("Y:");
    row1.appendChild(this._num(el.y, (v) => {
      el.y = v;
      this._saveElements(); this._redrawGrid();
    }));
    const isBmp = el.t === "bmp";
    const isPaint = el.t === "paint";
    if (!isPaint) {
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
    }
    if (!isBmp && !isPaint) {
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
    if (!isPaint) {
    chk.appendChild(cb);
    chk.appendChild(document.createTextNode("Inv"));
    row1.appendChild(chk);
    }
    // 3-Punkte-Menue: Duplizieren / Auf Standard / Loeschen
    const menuBtn = document.createElement("button");
    menuBtn.className = "fd-btn sec";
    menuBtn.style.marginLeft = "auto";
    menuBtn.textContent = "⋮";
    menuBtn.title = "Element-Menü";
    const menu = document.createElement("div");
    menu.className = "fd-menu";
    const mkItem = (label, fn, cls) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "fd-mitem" + (cls ? " " + cls : "");
      b.textContent = label;
      b.addEventListener("click", () => {
        menu.style.display = "none";
        try {
          fn();
        } catch (e) {
          // Nie stumm scheitern: der Nutzer sieht sonst nur "geht nicht"
          console.error("Flipdot-Card: Men\u00fc-Aktion fehlgeschlagen", e);
          this._toast("Fehler: " + String((e && e.message) || e).slice(0, 90));
        }
      });
      menu.appendChild(b);
    };
    mkItem("Duplizieren", () => {
      const copy = { t: el.t, x: el.x, y: el.y, s: el.s, inv: el.inv, bold: el.bold,
                     text: el.text, fmt: el.fmt, bmp: el.bmp, hex: el.hex };
      if (el.t === "tpl") copy.result = el.result;
      copy.x = Math.min((el.x || 0) + 2, this._cols - 1);
      copy.y = Math.min((el.y || 0) + 2, this._rows - 1);
      // Index frisch suchen: Elemente koennen seit dem Render dazugekommen
      // sein (Auto-Paint-Ebene), ein alter idx wuerde daneben greifen.
      const ci = this._elements.indexOf(el);
      this._elements.splice(ci + 1, 0, copy);
      this._saveElements();
      this._render();
    });
    mkItem("Auf Standard zurücksetzen", () => {
      const ri = this._elements.indexOf(el);
      if (ri < 0) return;
      this._elements[ri] = this._elemDefault(el.t);
      this._saveElements();
      this._render();
    });
    mkItem("Löschen", () => {
      // Element-Objekt statt gerendertem Index: Malen legt ohne Neu-Render
      // neue Elemente an, ein alter idx loeschte das falsche/nichts.
      const di = this._elements.indexOf(el);
      if (di < 0) return;
      this._elements.splice(di, 1);
      this._saveElements();
      this._clearSubs();
      if (this._clockTimer) { clearInterval(this._clockTimer); this._clockTimer = null; }
      this._render();
      this._toast("Element gel\u00f6scht (gespeicherte Layouts \u00e4ndern sich erst mit \u201eSpeichern\u201c)");
    }, "danger");
    menuBtn.addEventListener("click", () => {
      const open = menu.style.display !== "flex";
      if (this._openMenu && this._openMenu !== menu) {
        if (this._openMenu._fdClose)
          document.removeEventListener("pointerdown", this._openMenu._fdClose);
        this._openMenu.style.display = "none";
      }
      if (!open && menu._fdClose)
        document.removeEventListener("pointerdown", menu._fdClose);
      menu.style.display = open ? "flex" : "none";
      this._openMenu = open ? menu : null;
      if (open) {
        const close = (ev) => {
          if (!menu.contains(ev.target) && ev.target !== menuBtn) {
            menu.style.display = "none";
            this._openMenu = null;
            document.removeEventListener("pointerdown", close);
          }
        };
        menu._fdClose = close;
        document.addEventListener("pointerdown", close);
      }
    });
    row1.appendChild(menuBtn);
    box.appendChild(row1);
    box.appendChild(menu);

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
      const updSel = document.createElement("select");
      updSel.className = "fd-sl";
      updSel.style.flex = "0 0 72px";
      updSel.title = "Wie oft die Uhr auf dem Display aktualisiert wird";
      ["1s", "2s", "5s", "10s", "15s", "30s", "60s"].forEach((u) => {
        const o = document.createElement("option");
        o.value = u; o.textContent = u;
        if ((el.upd || "60s") === u) o.selected = true;
        updSel.appendChild(o);
      });
      updSel.addEventListener("change", () => {
        el.upd = updSel.value;
        el._bucket = undefined; // Bucket zuruecksetzen: neu takten ab sofort
        this._saveElements();
        if (el._prevEl) this._updatePreviewText(el, el._prevEl);
        this._redrawGrid();
      });
      cr.appendChild(updSel);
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
    else if (el.t === "clock") prev.textContent = "→ " + window.FLIPDOT_LIB.formatClock(el.fmt, this._clockDate(el)) + " (auf dem ESP, alle " + (el.upd || "60s") + ")";
    else if (el.t === "bmp") {
      const s = window.FLIPDOT_LIB.bmpSize(el.bmp, el.s || 1);
      prev.textContent = "→ " + el.bmp + (s ? " (" + s.w + "×" + s.h + ")" : "");
    } else if (el.t === "paint") {
      const g = window.FLIPDOT_LIB.parseHex(el.hex || [], 28, 16);
      let n = 0;
      g.forEach((r) => r.forEach((px) => { if (px) n++; }));
      prev.textContent = "→ " + n + " Pixel (Position " + (el.x || 0) + "," + (el.y || 0) + ")";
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

  _saveElements() {
    this._saveLS("flipdot-elements", this._elements.map((e) => ({
      t: e.t, x: e.x, y: e.y, s: e.s, inv: e.inv, bold: e.bold,
      text: e.text, fmt: e.fmt, bmp: e.bmp, hex: e.hex, upd: e.upd,
      count: e.count, speed: e.speed,
    })));
  }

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
  // Uhr-Zeit, wie sie der ESP gerade zeigt: auf den Update-Takt des
  // Elements gerundet (10s -> :00, :10, :20, ...). Lokale Zeitzone gilt.
  _clockDate(el) {
    const UPD_S = { "1s": 1, "2s": 2, "5s": 5, "10s": 10, "15s": 15, "30s": 30, "60s": 60 };
    const s = UPD_S[el.upd || "60s"] || 60;
    return new Date(Math.floor(Date.now() / 1000 / s) * s * 1000);
  }

  _startClock() {
    if (this._clockTimer) { clearInterval(this._clockTimer); this._clockTimer = null; }
    if (this._autoTimer) { clearInterval(this._autoTimer); this._autoTimer = null; }
    if (this._elements.some((e) => e.t === "clock")) {
      // Vorschau-Uhr takten wie eingestellt: neu zeichnen nur, wenn sich der
      // Sekunden-Bucket des Elements aendert (10s => bei :00, :10, :20, ...).
      const UPD_S = { "1s": 1, "2s": 2, "5s": 5, "10s": 10, "15s": 15, "30s": 30, "60s": 60 };
      const tick = () => {
        let changed = false;
        const now = Math.floor(Date.now() / 1000);
        this._elements.forEach((e) => {
          if (e.t !== "clock") return;
          const bucket = Math.floor(now / (UPD_S[e.upd || "60s"] || 60));
          if (e._bucket !== bucket) {
            e._bucket = bucket;
            changed = true;
            if (e._prevEl) this._updatePreviewText(e, e._prevEl);
          }
        });
        if (changed) this._redrawGrid();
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
      else if (el.t === "clock") L.drawClock(g, this._cols, this._rows,
        L.formatClock(el.fmt, this._clockDate(el)), el.x, el.y, el.s || 7, el.inv, !!el.bold);
      else if (el.t === "bmp") L.drawBmp(g, this._cols, this._rows, el.bmp, el.x, el.y, el.s || 1, el.inv);
      else if (el.t === "paint") this._blitPaint(g, el, L);
    });
    return g;
  }

  // Paint-Ebene: lokale Pixelmatrix an (x, y) in das Gesamtgrid blitten.
  // Die aktive Ebene nutzt das Live-Grid, duplizierte ihren gespeicherten Satz.
  _blitPaint(g, el, L) {
    const src = (el === this._paintEl && this._paint) ? this._paint
      : L.parseHex(el.hex || [], this._cols, this._rows);
    const ox = el.x || 0, oy = el.y || 0;
    for (let y = 0; y < this._rows; y++) {
      const gy = oy + y;
      if (gy < 0 || gy >= this._rows) continue;
      for (let x = 0; x < this._cols; x++) {
        const gx = ox + x;
        if (gx < 0 || gx >= this._cols) continue;
        if (src[y][x]) g[gy][gx] = true;
      }
    }
  }

  _redrawGrid() {
    const L = window.FLIPDOT_LIB;
    if (!L) return;
    this._elemOn = this._elemGrid(false);
    for (let y = 0; y < this._rows; y++)
      for (let x = 0; x < this._cols; x++) {
        const cell = this._cells[y * this._cols + x];
        cell.classList.toggle("on", !!this._elemOn[y][x]);
        cell.dataset.p = this._elemOn[y][x] ? "1" : "0";  // zusammengesetzt: an = loeschen, aus = malen
      }
  }

  // Aktive Paint-Ebene sicherstellen (bei erstem Malstreich anlegen).
  _ensurePaintEl() {
    if (this._paintEl) return this._paintEl;
    const empty = [];
    for (let y = 0; y < this._rows; y++) empty.push(new Array(this._cols).fill(false));
    const L = window.FLIPDOT_LIB;
    const el = { t: "paint", x: 0, y: 0, hex: L.hexRows(empty, this._cols, this._rows) };
    this._elements.push(el);
    this._paintEl = el;
    this._paint = empty;
    this._saveElements();
    this._paintElPending = true;  // UI (Elementliste) nach pointerup neu aufbauen
    return el;
  }

  // Gemalte Pixel persistent ablegen (entprellt): die aktive Ebene schreibt
  // ihren Satz zurueck in das Element (Elemente sind persistent).
  _savePaintSoon() {
    if (this._paintTimer) clearTimeout(this._paintTimer);
    this._paintTimer = setTimeout(() => {
      this._paintTimer = null;
      const L = window.FLIPDOT_LIB;
      if (!L || !this._paintEl || !this._paint || this._paint.length !== this._rows) return;
      this._paintEl.hex = L.hexRows(this._paint, this._cols, this._rows);
      this._saveElements();
      if (this._paintEl._prevEl) this._updatePreviewText(this._paintEl, this._paintEl._prevEl);
    }, 400);
  }

  // Standard-Element je Typ (Menue: "Auf Standard zuruecksetzen")
  _elemDefault(type) {
    const L = window.FLIPDOT_LIB;
    switch (type) {
      case "text": return { t: "text", x: 0, y: 0, s: 7, inv: false, bold: false, text: "Text" };
      case "tpl": return { t: "tpl", x: 0, y: 4, s: 7, inv: false, bold: false,
                           text: "{{ now().strftime('%H:%M') }}" };
      case "clock": return { t: "clock", x: 0, y: 5, s: 7, inv: false, bold: false, fmt: "%H:%M" };
      case "bmp": return { t: "bmp", x: 0, y: 0, s: 1, inv: false, bmp: Object.keys(L.BITMAPS)[0] };
      case "paint": {
        const empty = [];
        for (let y = 0; y < this._rows; y++) empty.push(new Array(this._cols).fill(false));
        return { t: "paint", x: 0, y: 0, hex: L.hexRows(empty, this._cols, this._rows) };
      }
      default: return { t: type, x: 0, y: 0, s: 7, inv: false, bold: false };
    }
  }

  _applyPaint(cell) {
    const L = window.FLIPDOT_LIB;
    if (!L) return;
    const x = Number(cell.dataset.x), y = Number(cell.dataset.y);
    // Alle Paint-Ebenen, die diesen Display-Pixel (mit ihrem Versatz) ueberdecken
    const covering = this._elements.filter((t) => {
      if (t.t !== "paint") return false;
      const lx = x - (t.x || 0), ly = y - (t.y || 0);
      return lx >= 0 && lx < this._cols && ly >= 0 && ly < this._rows;
    });
    if (this._painting) {
      // Setzen: bevorzugt die aktive Ebene, sonst die verschobenste (spezifischste),
      // sonst neue Basis-Ebene anlegen -> JEder Pixel ist immer bemalbar.
      let target = covering.includes(this._paintEl) ? this._paintEl
        : covering.find((t) => t.x || t.y) || covering[0];
      if (!target) {
        const empty = [];
        for (let yy = 0; yy < this._rows; yy++)
          empty.push(new Array(this._cols).fill(false));
        target = { t: "paint", x: 0, y: 0, hex: L.hexRows(empty, this._cols, this._rows) };
        this._elements.push(target);
        this._paintElPending = true;  // nach dem Strich einmal neu rendern
      }
      this._setPaintPixel(target, x - (target.x || 0), y - (target.y || 0), true);
    } else {
      // Loeschen: in allen ueberdeckenden Ebenen rausschreiben
      covering.forEach((t) =>
        this._setPaintPixel(t, x - (t.x || 0), y - (t.y || 0), false));
    }
    this._savePaintSoon();
    this._redrawGrid();
  }
  _setPaintPixel(t, lx, ly, val) {
    const L = window.FLIPDOT_LIB;
    if (t === this._paintEl && this._paint && this._paint.length === this._rows) {
      this._paint[ly][lx] = val;  // Live-Grid der aktiven Ebene
    } else {
      const g = L.parseHex(t.hex || [], this._cols, this._rows);
      g[ly][lx] = val;
      t.hex = L.hexRows(g, this._cols, this._rows);
    }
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
    if (!this._paint) return;
    for (let y = 0; y < this._rows; y++)
      for (let x = 0; x < this._cols; x++) fn(x, y);
    this._redrawGrid();
    this._savePaintSoon();
  }

  // Bitmap aus der festen Layout-Vorlage "Action 1" rendern
  // (Elemente + gemalte Pixel, alles frei editierbar)
  _alertBmp() {
    const L = window.FLIPDOT_LIB;
    const lay = this._loadLS("flipdot-layouts", {})["Action 1"];
    const g = [];
    for (let y = 0; y < this._rows; y++) g.push(new Array(this._cols).fill(false));
    if (lay) {
      (lay.els || []).forEach((el) => {
        if (el.t === "alert") return;
        if (el.t === "text") L.drawText(g, this._cols, this._rows, el.text, el.x, el.y, el.s || 7, el.inv, !!el.bold);
        else if (el.t === "tpl") L.drawText(g, this._cols, this._rows,
          el.result !== undefined ? el.result : "", el.x, el.y, el.s || 7, el.inv, !!el.bold);
        else if (el.t === "clock") L.drawClock(g, this._cols, this._rows,
          L.formatClock(el.fmt), el.x, el.y, el.s || 7, el.inv, !!el.bold);
        else if (el.t === "bmp") L.drawBmp(g, this._cols, this._rows, el.bmp, el.x, el.y, el.s || 1, el.inv);
        else if (el.t === "paint") {
          const pg = L.parseHex(el.hex || [], this._cols, this._rows);
          const ox = el.x || 0, oy = el.y || 0;
          for (let y = 0; y < this._rows; y++) {
            const ty = oy + y;
            if (ty < 0 || ty >= this._rows) continue;
            for (let x = 0; x < this._cols; x++) {
              const tx = ox + x;
              if (tx >= 0 && tx < this._cols && pg[y][x]) g[ty][tx] = true;
            }
          }
        }
      });
      if (Array.isArray(lay.paint) && lay.paint.length) {
        const pg = L.parseHex(lay.paint, this._cols, this._rows);
        for (let y = 0; y < this._rows; y++)
          for (let x = 0; x < this._cols; x++)
            if (pg[y][x]) g[y][x] = true;
      }
    }
    return L.hexRows(g, this._cols, this._rows);
  }

  // Alarm-Vorlage an den ESP pushen: Bitmap aus der Layout-Vorlage "Alarm"
  // plus Blinkanzahl und -geschwindigkeit
  _syncAlertCfg(force) {
    if (!this.hass) return;
    const L = window.FLIPDOT_LIB;
    if (!L) return;
    this.hass.callService("esphome", this._cfg.alert_bmp_service,
      { rows: this._alertBmp() });
    const st = this.hass.states[this._cfg.alert_count];
    if (st && Number(st.state) !== Number(this._alertCfg.count || 5))
      this.hass.callService("number", "set_value",
        { entity_id: this._cfg.alert_count, value: Number(this._alertCfg.count || 5) });
    const sp = this.hass.states[this._cfg.alert_speed];
    if (sp && Number(sp.state) !== Number(this._alertCfg.speed || 600))
      this.hass.callService("number", "set_value",
        { entity_id: this._cfg.alert_speed, value: Number(this._alertCfg.speed || 600) });
    // LED-Modus: Quelle ist die Fake-Lampe (Standard-HA-Lichtdialog)
    this._syncActionLed(force === true);
  }

  // Zustand der Fake-Lampe als Objekt, oder null wenn nicht vorhanden
  _ledState() {
    const st = this.hass && this.hass.states[this._cfg.action_led_entity];
    if (!st || st.state === "unavailable" || st.state === "unknown") return null;
    const on = st.state === "on";
    const rgb = (st.attributes.rgb_color || [255, 255, 255])
      .map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(",");
    const brightness = on
      ? Math.max(1, Math.min(255, Math.round(st.attributes.brightness || 255))) : 1;
    const effect = on ? (st.attributes.effect || "") : "";
    return { rgb, brightness, effect, on };
  }

  // Fake-Lampe -> ESP: Zustand per set_alert_led schieben (nur bei Aenderung).
  // Service nur aufrufen, wenn die Firmware ihn auch anbietet (alte Firmware
  // -> kein Aufruf, keine Fehler-Toasts).
  _syncActionLed(force) {
    if (!this.hass) return;
    const s = this._ledState();
    if (!s) return;
    const key = s.rgb + "|" + s.brightness + "|" + s.effect + "|" + s.on;
    if (!force && key === this._ledKey) return;
    this._ledKey = key;
    const svc = this._cfg.action_led_service;
    if (svc && this.hass.services && this.hass.services.esphome &&
        this.hass.services.esphome[svc])
      this.hass.callService("esphome", svc, {
        color: s.rgb, brightness: s.brightness, effect: s.effect,
      });
  }

  _sendBitmap() {
    const L = window.FLIPDOT_LIB;
    this._syncClockCfg();
    this._syncAlertCfg();
    const grid = this._elemGrid(true);  // ohne Uhr-Pixel: die zeichnet der ESP selbst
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
    const u = st(this._cfg.clock_upd);
    if (u && u.state !== (el.upd || "60s"))
      call("select", "select_option", { entity_id: this._cfg.clock_upd, option: el.upd || "60s" });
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
    // Firmware-Version nur wenn die Update-Entity existiert, Karten-Build IMMER
    this._elsStatus.stVer.textContent =
      (upd && upd.attributes.installed_version ? "v" + upd.attributes.installed_version + " \u00b7 " : "") +
      "Karte " + CARD_BUILD;
    // LED-Modus der Action live nachziehen (Fake-Lampe geaendert -> ESP)
    this._syncActionLed();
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
