class FlipdotCard extends HTMLElement {
  static getConfigElement() {
    const el = document.createElement("ha-form");
    return el;
  }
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
    if (this._content) this._render();
  }

  connectedCallback() {
    if (this._content) return;
    this._readSizeFromInfo();
    this._build();
  }

  disconnectedCallback() {
    if (this._unsub) { this._unsub(); this._unsub = null; }
  }

  _readSizeFromInfo() {
    // Display-Groesse aus der Info-Entity lesen ("28x16") – das Device
    // ist die alleinige Quelle der Wahrheit, cols/rows sind nur Fallback.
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
    card.header = "Flipdot Display";
    const content = document.createElement("div");
    content.style.padding = "12px";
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
      .fd-grid { display: grid; gap: 0; border: 2px solid #444; background: #222; width: max-content; }
      .fd-cell { width: 14px; height: 14px; border: 1px solid #333; cursor: pointer; }
      .fd-cell.on { background: #ffd54a; border-color: #b58a00; }
      .fd-row { display: flex; }
      .fd-sec { margin-top: 14px; }
      .fd-sec h3 { margin: 4px 0; font-size: 14px; }
      .fd-flex { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
      .fd-btn { padding: 6px 12px; cursor: pointer; }
      .fd-tpl { width: 100%; min-height: 48px; font-family: monospace; }
      .fd-preview { font-family: monospace; background: #222; color: #ffd54a;
        padding: 6px 10px; margin-top: 6px; letter-spacing: 2px; }
    `;
    c.appendChild(css);

    // ---------- Pixel-Editor ----------
    const secEditor = document.createElement("div");
    secEditor.className = "fd-sec";
    secEditor.innerHTML = "<h3>Pixel-Editor (klicken/ziehen zum Zeichnen)</h3>";
    const grid = document.createElement("div");
    grid.className = "fd-grid";
    this._dots = [];
    for (let y = 0; y < this._rows; y++) {
      const rowEl = document.createElement("div");
      rowEl.className = "fd-row";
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
        rowEl.appendChild(cell);
        row.push(cell);
      }
      grid.appendChild(rowEl);
      this._dots.push(row);
    }
    secEditor.appendChild(grid);

    const btnRow = document.createElement("div");
    btnRow.className = "fd-flex";
    const mkBtn = (label, fn) => {
      const b = document.createElement("button");
      b.className = "fd-btn";
      b.textContent = label;
      b.addEventListener("click", fn);
      btnRow.appendChild(b);
    };
    mkBtn("An Display senden", () => this._sendBitmap());
    mkBtn("Alles an", () => this._forEachCell((cell) => this._setCell(cell, true)));
    mkBtn("Leeren", () => this._forEachCell((cell) => this._setCell(cell, false)));
    mkBtn("Smiley", () => this._presetSmiley());
    mkBtn("Clear (Display)", () =>
      this.hass.callService("esphome", this._cfg.clear_service, {})
    );
    secEditor.appendChild(btnRow);
    c.appendChild(secEditor);

    // ---------- Text (nativ) ----------
    const secText = document.createElement("div");
    secText.className = "fd-sec";
    secText.innerHTML = "<h3>Text (native Mobitec-Font)</h3>";
    const txtInput = document.createElement("input");
    txtInput.type = "text";
    txtInput.placeholder = "Text fürs Display";
    if (this.hass) {
      const st = this.hass.states[this._cfg.text_entity];
      if (st) txtInput.value = st.state;
    }
    const sendText = document.createElement("button");
    sendText.className = "fd-btn";
    sendText.textContent = "Senden";
    sendText.addEventListener("click", () => {
      this.hass.callService("text", this._cfg.text_entity.split(".")[1], {
        value: txtInput.value,
      });
    });
    const wrapT = document.createElement("div");
    wrapT.className = "fd-flex";
    wrapT.appendChild(txtInput);
    wrapT.appendChild(sendText);
    secText.appendChild(wrapT);
    c.appendChild(secText);

    // ---------- Template-Text (Pixeltext mit Jinja) ----------
    const secTpl = document.createElement("div");
    secTpl.className = "fd-sec";
    secTpl.innerHTML =
      "<h3>Text-Element mit Template (Jinja/Sensoren/Uhr)</h3>";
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
    sendPx.className = "fd-btn";
    sendPx.textContent = "Als Pixeltext senden";
    sendPx.addEventListener("click", () => {
      if (!this._tplResult && this._tplResult !== "") return;
      this.hass.callService(
        "text",
        this._cfg.pixeltext_entity.split(".")[1],
        { value: this._tplResult }
      );
    });
    secTpl.appendChild(tpl);
    secTpl.appendChild(preview);
    const wrapP = document.createElement("div");
    wrapP.className = "fd-flex";
    wrapP.appendChild(sendPx);
    secTpl.appendChild(wrapP);
    c.appendChild(secTpl);
    this._subscribeTemplate(this._tpl || tpl.value);

    // ---------- Config: Font / Interval / Blink ----------
    const secCfg = document.createElement("div");
    secCfg.className = "fd-sec";
    secCfg.innerHTML = "<h3>Einstellungen</h3>";

    // Font
    const fontSel = document.createElement("select");
    const fontState = this.hass && this.hass.states[this._cfg.font_entity];
    (fontState ? fontState.attributes.options : ["7px"]).forEach((o) => {
      const opt = document.createElement("option");
      opt.value = o;
      opt.textContent = o;
      if (fontState && fontState.state === o) opt.selected = true;
      fontSel.appendChild(opt);
    });
    fontSel.addEventListener("change", () => {
      this.hass.callService("select", this._cfg.font_entity.split(".")[1], {
        option: fontSel.value,
      });
    });
    const fWrap = document.createElement("div");
    fWrap.className = "fd-flex";
    const fLbl = document.createElement("span");
    fLbl.textContent = "Font:";
    fWrap.appendChild(fLbl);
    fWrap.appendChild(fontSel);
    secCfg.appendChild(fWrap);

    // Update-Interval
    const intState = this.hass && this.hass.states[this._cfg.interval_entity];
    const intInput = document.createElement("input");
    intInput.type = "number";
    intInput.min = 1;
    intInput.max = 60;
    intInput.value = intState ? intState.state : 5;
    intInput.style.width = "70px";
    intInput.addEventListener("change", () => {
      this.hass.callService("number", this._cfg.interval_entity.split(".")[1], {
        value: Number(intInput.value),
      });
    });
    const iWrap = document.createElement("div");
    iWrap.className = "fd-flex";
    const iLbl = document.createElement("span");
    iLbl.textContent = "Update-Interval (s):";
    iWrap.appendChild(iLbl);
    iWrap.appendChild(intInput);
    secCfg.appendChild(iWrap);

    // Blink
    const blWrap = document.createElement("div");
    blWrap.className = "fd-flex";
    const blLbl = document.createElement("span");
    blLbl.textContent = "Text blinken lassen:";
    const blBtn = document.createElement("button");
    blBtn.className = "fd-btn";
    const syncBlink = () => {
      const st = this.hass.states[this._cfg.blink_entity];
      blBtn.textContent = st && st.state === "on" ? "Blinken AN" : "Blinken AUS";
    };
    blBtn.addEventListener("click", () => {
      this.hass.callService("switch", this._cfg.blink_entity.split(".")[1], {});
    });
    blWrap.appendChild(blLbl);
    blWrap.appendChild(blBtn);
    secCfg.appendChild(blWrap);
    c.appendChild(secCfg);
    if (this.hass) syncBlink();

    // ---------- LED ----------
    const secLed = document.createElement("div");
    secLed.className = "fd-sec";
    secLed.innerHTML = "<h3>LED</h3>";
    const lightState = this.hass && this.hass.states[this._cfg.light_entity];
    const ledWrap = document.createElement("div");
    ledWrap.className = "fd-flex";
    const ledBtn = document.createElement("button");
    ledBtn.className = "fd-btn";
    const syncLed = () => {
      const st = this.hass.states[this._cfg.light_entity];
      ledBtn.textContent = st && st.state === "on" ? "LED AN" : "LED AUS";
    };
    ledBtn.addEventListener("click", () => {
      this.hass.callService("light", "toggle", { entity_id: this._cfg.light_entity });
    });
    ledWrap.appendChild(ledBtn);

    const effSel = document.createElement("select");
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
    const eLbl = document.createElement("span");
    eLbl.textContent = "Effekt:";
    ledWrap.appendChild(eLbl);
    ledWrap.appendChild(effSel);
    secLed.appendChild(ledWrap);
    c.appendChild(secLed);
    this._syncBlink = syncBlink;
    this._syncLed = syncLed;
    if (this.hass) { syncBlink(); syncLed(); }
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
    this._hass = hass;
    if (!this._content) this._build();
    else this._syncDynamic();
  }
  get hass() {
    return this._hass;
  }

  getCardSize() {
    return 6;
  }
}

customElements.define("flipdot-card", FlipdotCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "flipdot-card",
  name: "Flipdot Card",
  description: "Pixel-Editor, Text/Templates, LEDs und Einstellungen fürs Flipdot",
});
