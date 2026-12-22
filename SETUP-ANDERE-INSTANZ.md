# Flipdot-Display in einer anderen Home-Assistant-Instanz nutzen

Dieses Kit enthält alles für den Umzug in eine zweite HA-Instanz (z.B. für ein paar
Tage). Es gibt zwei Wege — **Variante A** reicht fürs reine Nutzen (kein Flashen,
kein ESPHome-Builder nötig), **Variante B** ist der komplette Betrieb mit eigenem
ESPHome Device Builder in der neuen Instanz.

---

## Variante A — nur übernehmen (empfohlen für ein paar Tage)

Das Display (ESP `esp-flip-klein`) läuft weiter mit der vorhandenen Firmware.
Die neue Instanz holt sich alle Entities direkt vom Gerät — kein Neubau, kein Flash.

### 1. Gerät in der neuen Instanz integrieren

- Der ESP muss aus der neuen Instanz erreichbar sein (gleiches Netz / VPN; im
  Heimetztzt aktuell: `LOCAL_IP`).
- Einstellungen → Geräte & Dienste: das Gerät **Flip Klein** (ESPHome) wird
  normalerweise automatisch gefunden → „Hinzufügen".
- Falls nicht automatisch: ESPHome-Integration manuell hinzufügen und Host
  `esp-flip-klein.local` bzw. die IP angeben.
- Danach existieren automatisch alle Entities, die die Karte braucht, z.B.:
  - Aktionen: `esp_flip_klein_draw_bitmap`, `esp_flip_klein_clear_bitmap`
  - `switch.flip_klein_display_clock`, `number.flip_klein_clock_x/y/size`,
    `text.flip_klein_clock_format`, `select.flip_klein_clock_update`,
    `switch.flip_klein_clock_invert`, `switch.flip_klein_clock_bold`
  - `sensor.flip_klein_display_info`, `switch.flip_klein_display_blink`,
    `number.flip_klein_display_update_interval`
  - `light.flip_klein_esp_led_strip1`

> Die alte Instanz kann weiterlaufen: die native ESPHome-API erlaubt mehrere
> Verbindungen. Für OTA-Updates sollte aber immer nur **eine** Instanz mit
> Builder zuständig sein (sonst Konflikt beim Flashen).

### 2. Karte einbinden — Marketplace (am einfachsten)

Einstellungen → Marketplace → „Benutzerdefinierte Repositorys" →
`PaulSalz/FlipDot-HomeDisplay` hinzufügen (Kategorie **Lovelace**) →
„Herunterladen". Die Ressource
`/hacsfiles/FlipDot-HomeDisplay/flipdot-bundle.min.js` wird automatisch
registriert (Storage-Modus), danach Strg+F5. Fertig — weiter bei Schritt 3.

### 2b. Alternativ: Karte manuell einbinden — eine Datei, ein Eintrag

1. `dist/flipdot-bundle.min.js` aus diesem Repo nach **`/config/www/`** der neuen
   Instanz kopieren (File editor, SSH, Samba — wie auch immer du dort Dateien
   ablegst). Die Datei enthält **Karte + Bibliothek in einer Datei**
   (`flipdot-card` + `FLIPDOT_LIB`) — es ist keine zweite Ressource nötig.
2. Ressource registrieren:
   - Storage-Modus: Dashboard oben rechts → „Ressourcen verwalten" → Hinzufügen:
     URL `/local/flipdot-bundle.min.js`, Typ **JavaScript Module**
   - YAML-Modus: in `configuration.yaml`:
     ```yaml
     lovelace:
       resources:
         - url: /local/flipdot-bundle.min.js
           type: module
     ```
3. Browser-Cache der neuen Instanz einmal leeren (Strg+F5).

### 3. Dashboard anlegen

Neue Ansicht → Karte hinzufügen → (⋮) → **In YAML bearbeiten** und einfügen:

```yaml
type: custom:flipdot-card
```

Das ist alles — alle Entity-IDs sind die Defaults der Karte und passen zu den
oben gelisteten Entities (`esp_flip_klein_*`). Optional (WYSIWYG-Editor):

```yaml
type: custom:flipdot-card
cols: 28
rows: 16
```

`cols/rows` werden ohnehin automatisch aus `sensor.flip_klein_display_info`
gelesen.

### 4. Layouts/Gemalte Pixel sind automatisch ueberall gleich (Cloud-Sync)

Elemente, Layouts (inkl. der Alarm-Vorlage), Grafiken und die Blink-Einstellungen
werden seit der Cloud-Sync-Version nicht mehr nur im Browser gespeichert: Die
Karte legt ein verstecktes Dashboard **"Flipdot Sync"** (`flipdot-store`) in
der jeweiligen Instanz an und schreibt den Stand dorthin (entprellt). Jedes
Geraet - Handy, Laptop, zweite Instanz - laedt diesen Stand beim Oeffnen und
alle 30 s erneut. Kein manuelles Kopieren mehr noetig.

- Voraussetzung: Storage-Modus-Dashboards (Standard) und Admin-Zugriff fuer den
  Lovelace-API-Aufruf; sonst greift der localStorage-Fallback (pro Browser).
- Der Sync ist **pro Instanz**: Haupt- und zweite Instanz haben je ihr eigenes
  "Flipdot Sync"-Dashboard. Fuer einen Umzug zwischen Instanzen einmalig
  uebernehmen (Elemente -> Layout speichern -> in der anderen Instanz laden).
- Alarm: Nach jeder Synchronisierung wird die Alarm-Bitmap automatisch an den
  ESP gepusht - der !180!-Button zeigt auf jedem Geraet dasselbe.

---

## Variante B — kompletter Betrieb inkl. Firmware in der neuen Instanz

Wenn die neue Instanz das Display selbst flashen soll (z.B. anderes WLAN):

1. Repo klonen (oder Dateien herunterladen).
2. In den ESPHome-Konfigurationsordner der neuen Instanz (`/config/esphome/`
   bzw. der Ordner des ESPHome Device Builder) kopieren:
   - `devices/esp-flip-klein.yaml`
   - den kompletten Ordner **`components/`** (die `mobitec`-Komponente wird per
     `external_components` mit lokalem Pfad geladen — sie muss neben der YAML
     liegen, genau wie in der Ursprungs-Instanz)
3. In `secrets.yaml` der neuen Instanz setzen (falls nicht vorhanden):
   ```yaml
   wifi_ssid: "DeinWLAN"
   wifi_password: "DeinPasswort"
   ```
   Der API-Verschlüsselungsschlüssel steht in der `secrets.yaml` der Instanz,
   die das Gerät geflasht hat (im Gerät gebrannt) — beim Übernehmen exakt
   diesen Schlüssel als `api_key` übernehmen, sonst verbindet die neue
   Instanz nicht.
4. Im ESPHome Device Builder der neuen Instanz: `esp-flip-klein.yaml` öffnen →
   **Install** → OTA (Gerät muss erreichbar sein) oder per USB.
   > Bei ** anderem WLAN** geht OTA nicht mehr — dann per USB (seriell) flashen,
   > einmal im neuen Netz, danach wieder OTA möglich.
5. Karte/Dashboard wie in Variante A (Schritte 2–3).

---

## Troubleshooting

| Symptom | Lösung |
|---|---|
| Karte rendert nicht, Konsole: „flipdot-card unbekannt" | Ressource nicht geladen: URL/Typ prüfen, Strg+F5 |
| „Flipdot-Bibliothek wird geladen…" bleibt stehen | Bundle-Datei fehlt / falscher Pfad (`/local/flipdot-bundle.min.js`), Strg+F5 |
| Reverse-Proxy mit Content-Security-Policy | `/local/…` als Datei ist genau dafür der richtige Weg (kein `data:`-URI) |
| Entities fehlen | Gerät in der neuen Instanz nicht integriert (Schritt 1) oder ESP offline |
| Uhr-Aktualisierung „will nicht so wie eingestellt" | Takt pro Uhr-Element im Dropdown einstellen (1–60 s); Anzeige springt dann nur im Takt (z.B. 10 s → :00, :10, :20) |
| OTA-Flash schlägt fehl | Nur eine Instanz darf flashen; alte Instanz ggf. kurzzeitig vom Gerät trennen |

## Dateien in diesem Kit

| Datei | Zweck | SHA-256 |
|---|---|---|
| `dist/flipdot-bundle.min.js` | Karte + Lib, **eine** Ressource (empfohlen) | `2b90a27f…` |
| `dist/flipdot-card.min.js` | nur Karte (Lib separat nötig) | `bdcb02c8…` (= deployter Stand) |
| `dist/flipdot-lib.min.js` | nur Bibliothek | `d92b3de8…` (= deployter Stand) |
| `devices/esp-flip-klein.yaml` | komplette Geräte-Config (Variante B) | — |
| `components/mobitec/` | RS485-Flipdot-Komponente (Variante B) | — |

## Zurückwechseln

Nichts deinstallieren: die neue Instanz einfach nicht mehr benutzen (oder das
Gerät dort entfernen), altes Dashboard öffnen — läuft unverändert weiter.
