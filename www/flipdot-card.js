class FlipdotCard extends HTMLElement {
  static getStubConfig() {
    return {
      cols: 28,
      rows: 16,
      draw_service: "esp_flip_klein_draw_bitmap",
      clear_service: "esp_flip_klein_clear_bitmap",
      text_entity: "text.flip_klein_display_text",
      pixeltext_entity: "text.flip_klein_display_text_pixel",
      blink_entity: "switch.flip_klein_display_blink",
      font_entity: "select.flip_klein_display_font",
      interval_entity: "number.flip_klein_display_update_interval",
      light_entity: "light.flip_klein_esp_led_strip1",
      info_entity: "sensor.flip_klein_display_info",
    };
  }

  setConfig(config) {
    this._cfg = Object.assign(FlipdotCard.getStubConfig(), config);
    this._cols = this._cfg.cols || 28;
    this._rows = this._cfg.rows || 16;
    this._dots = [];
    this._tpl = "";
    this._tplResult = "";
    if (this._content && this._hass) this._render();
  }

  connectedCallback() {
    // Erst bauen, wenn hass verfuegbar ist; sonst uebernimmt es set hass.
    if (this._content || !this.hass) return;
    this._readSizeFromInfo();
    this._build();
  }

  disconnectedCallback() {
    if (this._unsub) { this._unsub(); this._unsub = null; }
  }

  _readSizeFromInfo() {
    const infoEntity = this._cfg.info_entity;
    if (this.hass && infoEntity) {
      const st = this.hass.states[infoEntity];
      if (st) {
        const m = /^(\d+)x(\d+)$/.exec((st.state || "").trim());
        if (m) {
          this._cols = parseInt(m[1], 10);
          this._rows = parseInt(m[2], 10);
          return;
        }
      }
    }
    this._cols = this._cfg.cols || 28;
    this._rows = this._cfg.rows || 16;
  }

  _build() {
    const root = this;
    root.innerHTML = "";
    const card = document.createElement("ha-card");
    const content = document.createElement("div");
    content.style.padding = "16px";
    card.appendChild(content);
    root.appendChild(card);
    this._content = content;
    this._render();
  }

  _render() {
    const c = this._content;
    c.innerHTML = "";
    const css = document.createElement("style");
    css.textContent = `
      .fd-wrap { display: flex; flex-direction: column; gap: 12px; }
      .fd-sec {
        background: var(--card-background-color, rgba(255,255,255,0.05));
        border-radius: 18px;
        padding: 16px;
      }
      .fd-sec h3 {
        margin: 0 0 12px 0;
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 1.2px;
        color: var(--secondary-text-color, #9ba3af);
      }
      .fd-grid {
        display: grid;
        gap: 3px;
        background: color-mix(in srgb, var(--primary-text-color, #fff) 6%, transparent);
        border: 1px solid color-mix(in srgb, var(--primary-text-color, #fff) 8%, transparent);
        border-radius: 16px;
        padding: 12px;
        width: max-content;
        grid-template-columns: repeat(var(--fd-cols, 28), auto);
      }
      .fd-cell {
        width: 14px; height: 14px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--primary-text-color, #fff) 10%, transparent);
        cursor: pointer;
        transition: background 0.1s ease, box-shadow 0.1s ease;
      }
      .fd-cell:hover { background: color-mix(in srgb, var(--primary-text-color, #fff) 25%, transparent); }
      .fd-cell.on {
        background: var(--primary-color, #ffd54a);
        box-shadow: 0 0 8px color-mix(in srgb, var(--primary-color, #ffd54a) 65%, transparent);
      }
      .fd-flex { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 12px; }
      .fd-btn {
        padding: 9px 16px;
        border-radius: 999px;
        border: none;
        cursor: pointer;
        font-size: 13px;
        font-weight: 500;
        font-family: inherit;
        color: var(--primary-text-color, #fff);
        background: color-mix(in srgb, var(--primary-color, #4f46e5) 18%, transparent);
        transition: background 0.15s ease, transform 0.05s ease;
      }
      .fd-btn:hover { background: color-mix(in srgb, var(--primary-color, #4f46e5) 32%, transparent); }
      .fd-btn:active { transform: scale(0.97); }
      .fd-btn.primary {
        background: var(--primary-color, #4f46e5);
        color: var(--text-primary-color, #fff);
        font-weight: 600;
      }
      .fd-btn.primary:hover { filter: brightness(1.15); }
      .fd-btn.active { background: color-mix(in srgb, var(--primary-color, #4f46e5) 45%, transparent); font-weight: 600; }
      .fd-input, .fd-tpl, .fd-select {
        background: color-mix(in srgb, var(--primary-text-color, #fff) 7%, transparent);
        border: 1px solid color-mix(in srgb, var(--primary-text-color, #fff) 10%, transparent);
        border-radius: 14px;
        color: var(--primary-text-color, #fff);
        padding: 10px 14px;
        font-size: 14px;
        font-family: inherit;
        outline: none;
        flex: 1;
        min-width: 0;
      }
      .fd-tpl { width: 100%; min-height: 56px; resize: vertical; font-family: monospace; }
      .fd-input:focus, .fd-tpl:focus, .fd-select:focus {
        border-color: var(--primary-color, #4f46e5);
      }
      .fd-row-flex { display: flex; gap: 8px; align-items: center; }
      .fd-label { color: var(--secondary-text-color, #9ba3af); font-size: 13px; }
      .fd-preview {
        font-family: monospace;
        background: color-mix(in srgb, var(--primary-text-color, #fff) 6%, transparent);
        border: 1px solid color-mix(in srgb, var(--primary-text-color, #fff) 8%, transparent);
        border-radius: 12px;
        color: var(--primary-text-color, #ffd54a);
        padding: 10px 14px;
        margin-top: 8px;
        letter-spacing: 3px;
        font-size: 15px;
      }
    `;
    c.appendChild(css);

    const wrap = document.createElement("div");
    wrap.className = "fd-wrap";
    c.appendChild(wrap);

    const mkSection = (title) => {
      const sec = document.createElement("div");
      sec.className = "fd-sec";
      const h = document.createElement("h3");
      h.textContent = title;
      sec.appendChild(h);
      wrap.appendChild(sec);
      return sec;
    };

    // ---------- Pixel-Editor ----------
    const secEditor = mkSection("Pixel-Editor");
    const grid = document.createElement("div");
    grid.className = "fd-grid";
    grid.style.setProperty("--fd-cols", this._cols);
    this._dots = [];
    for (let y = 0; y < this._rows; y++) {
      const row = [];
      for (let x = 0; x < this._cols; x++) {
        const cell = document.createElement("div");
        cell.className = "fd-cell";
        cell.dataset.on = "0";
        cell.addEventListener("pointerdown", (ev) => {
          this._paint = cell.dataset.on !== "1";
          this._setCell(cell, this._paint);
          cell.setPointerCapture(ev.pointerId);
        });
        cell.addEventListener("pointerenter", () => {
          if (this._paint !== undefined) this._setCell(cell, this._paint);
        });
        cell.addEventListener("pointerup", () => { this._paint = undefined; });
        grid.appendChild(cell);
        row.push(cell);
      }
      this._dots.push(row);
    }
    secEditor.appendChild(grid);

    const btnRow = document.createElement("div");
    btnRow.className = "fd-flex";
    const mkBtn = (label, fn, cls) => {
      const b = document.createElement("button");
      b.className = "fd-btn" + (cls ? " " + cls : "");
      b.textContent = label;
      b.addEventListener("click", fn);
      btnRow.appendChild(b);
    };
    mkBtn("An Display senden", () => this._sendBitmap(), "primary");
    mkBtn("Alles an", () => this._forEachCell((cell) => this._setCell(cell, true)));
    mkBtn("Leeren", () => this._forEachCell((cell) => this._setCell(cell, false)));
    mkBtn("Smiley", () => this._presetSmiley());
    mkBtn("Clear", () =>
      this.hass.callService("esphome", this._cfg.clear_service, {})
    );
    secEditor.appendChild(btnRow);

    // ---------- Text (nativ) ----------
    const secText = mkSection("Text");
    const txtInput = document.createElement("input");
    txtInput.type = "text";
    txtInput.className = "fd-input";
    txtInput.placeholder = "Text fürs Display";
    const st0 = this.hass.states[this._cfg.text_entity];
    if (st0 && st0.state && st0.state !== "unknown") txtInput.value = st0.state;
    const sendText = document.createElement("button");
    sendText.className = "fd-btn primary";
    sendText.textContent = "Senden";
    sendText.addEventListener("click", () => {
      this.hass.callService("text", "set_value", {
        entity_id: this._cfg.text_entity,
        value: txtInput.value,
      });
    });
    const wrapT = document.createElement("div");
    wrapT.className = "fd-row-flex";
    wrapT.appendChild(txtInput);
    wrapT.appendChild(sendText);
    secText.appendChild(wrapT);

    // ---------- Template-Text ----------
    const secTpl = mkSection("Text-Element mit Template");
    const tpl = document.createElement("textarea");
    tpl.className = "fd-tpl";
    tpl.value =
      this._tpl ||
      "{{ now().strftime('%d.%m') }}|{{ ['Mo','Di','Mi','Do','Fr','Sa','So'][now().weekday()] }}";
    tpl.addEventListener("input", () => {
      this._tpl = tpl.value;
      this._subscribeTemplate(tpl.value);
    });
    const preview = document.createElement("div");
    preview.className = "fd-preview";
    preview.textContent = "(Vorschau)";
    this._previewEl = preview;
    const sendPx = document.createElement("button");
    sendPx.className = "fd-btn primary";
    sendPx.textContent = "Als Pixeltext senden";
    sendPx.addEventListener("click", () => {
      if (!this._tplResult && this._tplResult !== "") return;
      this.hass.callService("text", "set_value", {
        entity_id: this._cfg.pixeltext_entity,
        value: this._tplResult,
      });
    });
    secTpl.appendChild(tpl);
    secTpl.appendChild(preview);
    const wrapP = document.createElement("div");
    wrapP.className = "fd-flex";
    wrapP.appendChild(sendPx);
    secTpl.appendChild(wrapP);
    this._subscribeTemplate(this._tpl || tpl.value);

    // ---------- Einstellungen ----------
    const secCfg = mkSection("Einstellungen");

    const mkRow = (label) => {
      const r = document.createElement("div");
      r.className = "fd-flex";
      const l = document.createElement("span");
      l.className = "fd-label";
      l.textContent = label;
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
        entity_id: this._cfg.font_entity,
        option: fontSel.value,
      });
    });
    mkRow("Font").appendChild(fontSel);

    const intState = this.hass.states[this._cfg.interval_entity];
    const intInput = document.createElement("input");
    intInput.type = "number";
    intInput.className = "fd-input";
    intInput.style.flex = "0 0 80px";
    intInput.min = 1;
    intInput.max = 60;
    intInput.value = intState ? intState.state : 5;
    intInput.addEventListener("change", () => {
      this.hass.callService("number", "set_value", {
        entity_id: this._cfg.interval_entity,
        value: Number(intInput.value),
      });
    });
    mkRow("Update-Interval (s)").appendChild(intInput);

    const blBtn = document.createElement("button");
    blBtn.className = "fd-btn";
    const syncBlink = () => {
      const st = this.hass.states[this._cfg.blink_entity];
      const on = st && st.state === "on";
      blBtn.textContent = on ? "Blinken AN" : "Blinken AUS";
      blBtn.classList.toggle("active", !!on);
    };
    blBtn.addEventListener("click", () => {
      this.hass.callService("switch", "toggle", {
        entity_id: this._cfg.blink_entity,
      });
    });
    mkRow("Text blinken lassen").appendChild(blBtn);

    // ---------- LED ----------
    const secLed = mkSection("LED");
    const ledBtn = document.createElement("button");
    ledBtn.className = "fd-btn";
    const syncLed = () => {
      const st = this.hass.states[this._cfg.light_entity];
      const on = st && st.state === "on";
      ledBtn.textContent = on ? "LED AN" : "LED AUS";
      ledBtn.classList.toggle("active", !!on);
    };
    ledBtn.addEventListener("click", () => {
      this.hass.callService("light", "toggle", { entity_id: this._cfg.light_entity });
    });
    const effSel = document.createElement("select");
    effSel.className = "fd-select";
    const lightState = this.hass.states[this._cfg.light_entity];
    const effects = (lightState && lightState.attributes.effect_list) || [];
    effects.forEach((e) => {
      const opt = document.createElement("option");
      opt.value = e;
      opt.textContent = e;
      effSel.appendChild(opt);
    });
    effSel.addEventListener("change", () => {
      this.hass.callService("light", "turn_on", {
        entity_id: this._cfg.light_entity,
        effect: effSel.value,
      });
    });
    const ledRow = document.createElement("div");
    ledRow.className = "fd-flex";
    ledRow.appendChild(ledBtn);
    ledRow.appendChild(effSel);
    secLed.appendChild(ledRow);

    this._syncBlink = syncBlink;
    this._syncLed = syncLed;
    syncBlink();
    syncLed();
  }

  _syncDynamic() {
    if (this._syncBlink) this._syncBlink();
    if (this._syncLed) this._syncLed();
  }

  _forEachCell(fn) {
    this._dots.forEach((row) => row.forEach(fn));
  }

  _setCell(cell, on) {
    cell.dataset.on = on ? "1" : "0";
    cell.classList.toggle("on", !!on);
  }

  _presetSmiley() {
    const smiley = [
      0x0000, 0x0ff0, 0x0ffc, 0x7ffe, 0x7ffe, 0x7ffe, 0xffff,
      0xcff3, 0xcff3, 0xffff, 0xf7ef, 0xeff7, 0xc003, 0x6006,
      0x0ff0, 0x0000,
    ];
    const off = Math.floor((this._cols - 16) / 2);
    for (let y = 0; y < this._rows; y++)
      for (let x = 0; x < this._cols; x++) {
        let on = false;
        if (y < 16 && x >= off && x < off + 16)
          on = !!(smiley[y] & (0x8000 >> (x - off)));
        this._setCell(this._dots[y][x], on);
      }
  }

  _rowsHex() {
    const out = [];
    for (let y = 0; y < this._rows; y++) {
      let v = 0;
      for (let x = 0; x < this._cols; x++)
        if (this._dots[y][x].dataset.on === "1") v |= 1 << (31 - x);
      v = v >>> 0;
      out.push(v.toString(16).padStart(8, "0"));
    }
    return out;
  }

  _sendBitmap() {
    this.hass.callService("esphome", this._cfg.draw_service, {
      rows: this._rowsHex(),
    });
  }

  _subscribeTemplate(tpl) {
    if (this._unsub) {
      this._unsub();
      this._unsub = null;
    }
    if (!this.hass || !tpl) return;
    this._unsub = this.hass.connection.subscribeMessage(
      (msg) => {
        this._tplResult = msg.result;
        if (this._previewEl) this._previewEl.textContent = msg.result || "(leer)";
      },
      { type: "render_template", template: tpl }
    );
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
  get hass() {
    return this._hass;
  }

  getCardSize() {
    return 7;
  }
}

customElements.define("flipdot-card", FlipdotCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "flipdot-card",
  name: "Flipdot Card",
  description: "Pixel-Editor, Text/Templates, LEDs und Einstellungen fürs Flipdot",
});
