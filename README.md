# FlipDot-HomeDisplay

Universelle Steuerung von **Mobitec-RS485-Flipdot-Displays** (z. B. 28×16) mit
ESPHome und Home Assistant – mit eigener Lovelace-Karte zum Pixel-freunden
Erstellen von Inhalten.

## Features

**ESPHome-Komponente `mobitec`** (externe Komponente, universell):

- Nativer Mobitec-Textbefehl (Display-Fonts 7px–13px, Umlaute Å/å/Ä/ä/Ö/ö)
- Bitmap-Modus über Pixel-Subcolumns (Font-Code 0x77) für freie Grafiken
- `bitmap: false` für Displays, die nur native Textbefehle verstehen
- Frei konfigurierbar: Pins, Baud, RS485-Adresse, Pixel- und Header-Maße
- Frame-Dedup: identische Pakete werden nicht erneut gesendet

**Home Assistant / Lovelace-Karte** (`www/flipdot-card.js`):

- **Pixel-Editor**: Dots per Maus setzen/löschen (Klicken + Ziehen), Presets
  (Füllen, Leeren, Smiley), pixelgenaues Senden an das Display
- **Text-Elemente mit Jinja-Templates** (Sensoren, `now()`, Uhr/Datum) –
  live gerendert in der Vorschau, sendbar als Pixeltext
- **Einstellungen**: Update-Interval, Blink-Modus
- **LED-Panel**: An/Aus + Effekte (Twinkle, Rainbow, Pulse, …)
- **Automatische Größenkonfiguration**: Die Karte liest die Displaygröße
  aus der `Display Info`-Entity des Geräts – die Größe wird ausschließlich
  im ESPHome-`substitutions`-Block gepflegt

## Installation

### 1. Komponente

Variante A – Repo klonen (empfohlen für mehrere Displays):

```bash
cd /config/esphome
git clone https://github.com/PaulSalz/FlipDot-HomeDisplay
```

Variante B – direkt aus GitHub (in der Geräte-YAML):

```yaml
external_components:
  - source: github://PaulSalz/FlipDot-HomeDisplay@main
    components: [mobitec]
```

### 2. Gerät anlegen

`devices/esp-flip-klein.yaml` als Vorlage in den ESPHome-Ordner kopieren und
die `secrets.yaml` ergänzen (neben `wifi_ssid`/`wifi_password` auch ein
`api_key` mit einem 32-Byte-Base64-Schlüssel, erzeugbar per
`esphome key` oder aus der bestehenden Konfiguration übernehmen). Dann
Displaygröße und Pins im `substitutions`-Block anpassen und Install
(erstmals per USB, danach OTA).

**Alle gerätespezifischen Werte stehen ausschließlich dort:**

| Substitution | Bedeutung | Standard |
|---|---|---|
| `disp_width` / `disp_height` | Pixelmaße (Framebuffer) | `28` / `16` |
| `disp_header_width` / `disp_header_height` | Protokoll-Header (0xD0/0xD1) | `28` / `16` |
| `disp_address` | RS485-Adresse des Displays | `0x06` |
| `disp_baud` | Baudrate (Mobitec i. d. R. fest) | `4800` |
| `disp_tx_pin` | TX-Pin zum RS485-Wandler | `GPIO21` |
| `disp_update_interval` | Takt des Display-Lambdas | `5s` |
| `led_pin` | LED-Strip-Pin (WS2814) | `GPIO18` |

### 3. Lovelace-Karte

**Variante 1 – Marketplace (HACS), am einfachsten:**

1. Einstellungen → Marketplace → rechts unten „Benutzerdefinierte Repositorys"
   → Repository `PaulSalz/FlipDot-HomeDisplay` hinzufügen (Kategorie
   **Lovelace**) → „Herunterladen".
2. Die Ressource `/hacsfiles/FlipDot-HomeDisplay/flipdot-bundle.min.js` wird
   automatisch registriert (Storage-Modus) – Bundle enthält Karte + Bibliothek.
3. Browser-Cache leeren (Strg+F5), dann Karte ins Dashboard.

**Variante 2 – manuell:**

1. `dist/flipdot-bundle.min.js` nach `/config/www/flipdot-bundle.min.js` kopieren
2. Einstellungen → Dashboards → Ressourcen: `/local/flipdot-bundle.min.js`
   als **JavaScript-Modul** hinzufügen
3. Browser-Cache leeren (Strg+F5)

**Dashboard (beide Varianten):**

```yaml
views:
  - title: Display
    type: panel
    cards:
      - type: custom:flipdot-card
```

## Display-Befehle der Komponente

Das Dashboard sendet über native-API-Services:

| Service | Funktion |
|---|---|
| `esphome.<device>_draw_bitmap` | Bitmap senden, `rows`: Hex-String je Zeile (32 Bit, Bit 31 = Spalte 0) |
| `esphome.<device>_clear_bitmap` | Display leeren |
| `esphome.<device>_set_alert_bitmap` | Action-1-Vorlage (Bitmap) auf dem ESP setzen |
| `esphome.<device>_set_alert_led` | LED-Modus für die Action setzen: `color` (`"r,g,b"`), `brightness` (1–255), `effect` (Effektname des Lichts oder leer) — greift ab dem nächsten Action-Start; danach stellt der ESP den vorherigen LED-Zustand wieder her. Die Karte schiebt hier automatisch den Zustand der Fake-Lampe „Action 1 LED“ (`light.<device>_action_1_led`) durch, die per Standard-HA-Lichtdialog (Farbkreis, Helligkeit, Effekte) konfiguriert wird |

## Konfigurationsoptionen der Komponente (`display: - platform: mobitec`)

| Option | Typ | Default | Beschreibung |
|---|---|---|---|
| `width` | int | – (Pflicht) | Pixelbreite des Framebuffers |
| `height` | int | – (Pflicht) | Pixelhöhe des Framebuffers |
| `header_width` | int | `width` | Protokoll-Header-Breite (0xD0) |
| `header_height` | int | `height` | Protokoll-Header-Höhe (0xD1) |
| `address` | int 0–255 | `0x06` | RS485-Adresse des Displays |
| `uart_id` | id | – | UART-Bus zum RS485-Wandler |
| `bitmap` | bool | `true` | `false`: kein automatischer Bitmap-Versand (Display versteht nur Textbefehle) |
| `de_pin` | pin | – | optional, DE/RE-Pin des Wandlers (wird dauerhaft LOW gezogen) |

## Komponenten-Methoden (für Lambdas)

| Methode | Beschreibung |
|---|---|
| `print_text(x, y, font_code, text)` | Nativer Mobitec-Text; `y` = Basislinie; Font-Codes: `0x60`=7px, `0x62`=7px breit, `0x63`=12px, `0x64`=13px, `0x65`=13px breit, `0x69`=13px breiter |
| `send_bitmap()` | Framebuffer einmalig als Bitmap senden |
| `fill_display()` / `clear_display()` | Framebuffer füllen/leeren und senden |
| `draw_pixel_at(x, y, COLOR_ON/OFF)` | Einzelpixel in den Framebuffer zeichnen |
| `print(x, y, font, align, text)` | Text per ESPHome-Font-Engine als Pixel rendern |

## Bekanntes Verhalten

- Der Mobitec-Controller ist langsam (mehrere Sekunden pro Frame);
  Frames dicht hintereinander können verworfen werden.
- Manche Displays (z. B. 28×16) akzeptieren nur native Textbefehle;
  Bitmap-Frames werden ignoriert → dort `bitmap: false` und die
  `print_text`-Schnittstelle nutzen.
- Frame-Zeit bei 4800 Baud: ~300 ms (28×16) – physikalisches Limit des Busses.

## Roadmap

- Scrollen für lange Pixeltexte
- Optional: Font-Tabellen (Lib, Device-YAML) aus einer gemeinsamen Quelle generieren
- Optional: Umstellung des Treibers auf `DisplayBuffer`/`draw_absolute_pixel_internal`

## Build & Deploy der Lovelace-Karte

Die Karte läuft als HA-Inline-Ressource (~24 KB). Deploy = lesbarer Source
minifizieren und als Ressourcen-Content hochladen:

```bash
npx terser www/flipdot-card.js --compress --mangle --format ascii_only=true -o /tmp/flipdot-card.min.js
# dann Ressource ad84ac1f... (flipdot-card) mit dem Content von /tmp/flipdot-card.min.js aktualisieren
```

Der lesbare Source in `www/` ist die Wahrheit; die Hex-Font-Tabellen der
Device-YAML (GDS/SM5D) sind bewusst identisch zur Lib gehalten - Glyph-Fixes
müssen synchron in beiden erfolgen, bis der Codegenerator (Roadmap) existiert.

## Lovelace-Karte (Dashboard `flipdot-display`)

Die Karte besteht aus **zwei Ressourcen** (HA-Inline-Ressourcen sind auf ~24 KB begrenzt):

| Datei | Zweck | HA-Ressourcen-ID |
|---|---|---|
| `www/flipdot-lib.js` | 5×7-Font, Bitmaps (Smiley/Weihnachtsbaum/Herz/Pac-Man), Zeichen-/Serialisierungs-Helfer | `a56a5b4632334428a01538d3d67d8705` |
| `www/flipdot-card.js` | `custom:flipdot-card` (lesbare Version, wird minifiziert deployed) | `ad84ac1fcc834a53b30bee2f67afd84b` |

**Features (v5):**
- Statusleiste: online/offline, zuletzt aktualisiert, Firmware-Version
- Pixel-Editor mit Drag-Painting (Maus durchziehen)
- WYSIWYG-Elemente wie [hass-eink-dashboard](https://github.com/cryptomilk/hass-eink-dashboard):
  Text (nativ oder Template), Uhr (`%H:%M`-Formatfeld; um den Doppelpunkt verankert, damit die Anzeige nicht wandert), Bitmap (Smiley/Weihnachtsbaum/Herz/Pac-Man),
  je mit X/Y-Position, Scale 1x/2x und Invert-Option – live in die Pixel-Vorschau gerendert
- Layouts speichern/laden/löschen (localStorage `flipdot-layouts`), Auto-Send
- LED-Steuerung als eingebettete native `hui-tile-card` (Effect, Brightness, Color-Favorites)
- Displaygröße wird aus der `Display Info`-Entity gelesen – eine Quelle der Wahrheit,
  Anpassung nur im `substitutions`-Block der Device-YAML nötig

**Bekannte Grenzen:** ~5 Zeichen/Zeile auf 28 px; Uhr bei 2x clippt;
Auto-Send für Uhr/Vorlagen aktualisiert nur bei offenem Dashboard.
