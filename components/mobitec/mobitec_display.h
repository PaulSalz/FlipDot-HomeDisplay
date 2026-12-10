#pragma once

#include <algorithm>
#include <vector>

#include "esphome/components/display/display.h"
#include "esphome/components/uart/uart.h"
#include "esphome/core/component.h"

namespace esphome {
namespace mobitec {

class MobitecDisplay final : public display::Display, public uart::UARTDevice {
 public:
  void setup() override {
    this->ensure_buffer_();
    if (this->de_pin_ != nullptr) {
      this->de_pin_->setup();
      // RS485-Treiber dauerhaft aktiv (DE=LOW, RE=LOW)
      this->de_pin_->digital_write(false);
    }
    this->ready_ = true;
  }

  void update() override {
    if (!this->ready_)
      return;
    this->do_update_();
    //Displays ohne Bitmap-Unterstützung (z. B. 28x16): der Bitmap-Frame
    //wuerde eine nativ gesendete Textausgabe direkt danach loeschen.
    if (this->use_bitmap_)
      this->send_frame_();
  }

  void dump_config() override {
    ESP_LOGCONFIG(TAG, "Mobitec display:");
    ESP_LOGCONFIG(TAG, "  Pixels: %dx%d, Header: %dx%d, Address: 0x%02X, Bitmap: %s", this->width_, this->height_,
                  this->header_width_, this->header_height_, this->address_, YESNO(this->use_bitmap_));
    LOG_UPDATE_INTERVAL(this);
  }

  void set_dimensions(int width, int height) {
    this->width_ = width;
    this->height_ = height;
  }
  void set_header_dimensions(uint8_t width, uint8_t height) {
    this->header_width_ = width;
    this->header_height_ = height;
  }
  void set_address(uint8_t address) { this->address_ = address; }
  void set_de_pin(GPIOPin *pin) { this->de_pin_ = pin; }
  void set_use_bitmap(bool value) { this->use_bitmap_ = value; }

  int get_width_internal() override { return this->width_; }
  int get_height_internal() override { return this->height_; }
  display::DisplayType get_display_type() override { return display::DISPLAY_TYPE_BINARY; }

  void draw_pixel_at(int x, int y, Color color) override {
    if (x < 0 || y < 0 || x >= this->width_ || y >= this->height_)
      return;
    this->ensure_buffer_();
    const size_t idx = (size_t) y * (size_t) this->width_ + (size_t) x;
    const uint8_t mask = 1u << (idx & 7u);
    uint8_t &byte = this->buffer_[idx >> 3];
    if (color.is_on())
      byte |= mask;
    else
      byte &= ~mask;
  }

  // Text ueber die display-eigene Font (Mobitec-Textbefehl).
  // y ist die Basislinie (im Original: pos_y + Fonhoehe), z. B. 7 fuer 7px-Font.
  // Font-Codes: 0x60=7px, 0x62=7px breit, 0x63=12px, 0x64=13px, 0x65=13px breit,
  //             0x69=13px breiter, 0x68=16px Zahlen, 0x6a=16px Zahlen breit
  // Aktuellen Framebuffer einmalig als Bitmap senden (on-demand)
  void send_bitmap() {
    this->last_packet_.clear();  // Dedup umgehen
    this->send_frame_();
  }

  // Leeren Frame senden (alle Dots auf aus), ohne den
  // Framebuffer zu veraendern – fuer Refresh/Zwischentoggle
  void send_blank_bitmap() {
    this->ensure_buffer_();
    std::vector<uint8_t> saved = this->buffer_;
    std::fill(this->buffer_.begin(), this->buffer_.end(), 0x00);
    this->last_packet_.clear();
    this->send_frame_();
    this->buffer_ = saved;
  }

  // Bitmap-Vollflaeche senden (wie bmFull/Full-on im Original)
  void fill_display() {
    this->ensure_buffer_();
    std::fill(this->buffer_.begin(), this->buffer_.end(), 0xFF);
    this->last_packet_.clear();
    this->send_frame_();
  }

  // Bitmap loeschen (alles aus)
  void clear_display() {
    this->ensure_buffer_();
    std::fill(this->buffer_.begin(), this->buffer_.end(), 0x00);
    this->last_packet_.clear();
    this->send_frame_();
  }

  // Basis-Bild (z. B. vom Dashboard empfangene Bitmap) sichern – die Uhr
  // stellt daraus jedes Sekunde ihr Bild wieder her und zeichnet sich obendrauf.
  void snapshot_base() {
    this->ensure_buffer_();
    this->base_ = this->buffer_;
  }

  void restore_base() {
    this->ensure_buffer_();
    if (this->base_.size() == this->buffer_.size())
      this->buffer_ = this->base_;
  }

  // Text mit dem Flipdot-Font (identisch zur Dashboard-Vorschau) direkt in
  // den Framebuffer zeichnen. ox/oy = linke obere Ecke, h = Hoehe 5..16.
  void draw_text_px(int ox, int oy, int h, bool invert, bool bold, const std::string &text) {
    this->ensure_buffer_();
    mobitec::draw_text_px(
        [this](int x, int y, bool on) { this->draw_pixel_at(x, y, on ? COLOR_ON : COLOR_OFF); }, this->width_,
        this->height_,
        text, ox, oy, h, invert, bold);
  }

  void print_text(uint8_t x, uint8_t y, uint8_t font_code, const std::string &text) {
    std::vector<uint8_t> packet;
    packet.reserve(16 + text.size());
    packet.push_back(0xFF);
    packet.push_back(this->address_);
    packet.push_back(0xA2);
    packet.push_back(0xD0);
    packet.push_back(this->header_width_);
    packet.push_back(0xD1);
    packet.push_back(this->header_height_);
    packet.push_back(0xD2);
    packet.push_back(x);
    packet.push_back(0xD3);
    packet.push_back(y);
    packet.push_back(0xD4);
    packet.push_back(font_code);
    for (size_t i = 0; i < text.size(); i++) {
      const uint8_t c = (uint8_t) text[i];
      if (c < 0x80) {
        uint8_t out = (c == ',') ? (uint8_t) '.' : c;
        packet.push_back(out);
      } else if (c == 0xC3 && i + 1 < text.size()) {
        const uint8_t d = (uint8_t) text[++i];
        switch (d) {
          case 0x85: packet.push_back(0x5D); break;  // Å
          case 0xA5: packet.push_back(0x7D); break;  // å
          case 0x84: packet.push_back(0x5B); break;  // Ä
          case 0xA4: packet.push_back(0x7B); break;  // ä
          case 0x96: packet.push_back(0x5C); break;  // Ö
          case 0xB6: packet.push_back(0x7C); break;  // ö
          default: break;
        }
      }
    }
    append_checksum_(packet);
    packet.push_back(0xFF);
    while (this->available())
      this->read();
    this->write_array(packet.data(), packet.size());
  }

 protected:
  void ensure_buffer_() {
    const size_t need = ((size_t) this->width_ * (size_t) this->height_ + 7) / 8;
    if (this->buffer_.size() != need)
      this->buffer_.assign(need, 0);
  }

  void send_frame_() {
    this->ensure_buffer_();
    std::vector<uint8_t> packet;
    packet.reserve(16 + (size_t) this->width_ * ((this->height_ + 4) / 5));

    packet.push_back(0xFF);  // Start
    packet.push_back(this->address_);
    packet.push_back(0xA2);
    packet.push_back(0xD0);
    packet.push_back(this->header_width_);
    packet.push_back(0xD1);
    packet.push_back(this->header_height_);

    const uint8_t bands = (uint8_t) ((this->height_ + 4) / 5);
    for (uint8_t band = 0; band < bands; band++) {
      const uint8_t y = (uint8_t) (band * 5 + 4);
      packet.push_back(0xD2);
      packet.push_back(0);
      packet.push_back(0xD3);
      packet.push_back(y);
      packet.push_back(0xD4);
      packet.push_back(0x77);  // Pixel-Subcolumns
      for (int x = 0; x < this->width_; x++) {
        uint8_t code = 32;
        for (uint8_t i = 0; i < 5; i++) {
          const int yy = band * 5 + i;
          if (yy >= this->height_)
            break;
          const size_t idx = (size_t) yy * (size_t) this->width_ + (size_t) x;
          if (this->buffer_[idx >> 3] & (1u << (idx & 7u)))
            code |= (uint8_t) (1u << i);
        }
        packet.push_back(code);
      }
    }

    append_checksum_(packet);
    packet.push_back(0xFF);  // Ende

    if (packet == this->last_packet_)
      return;
    this->last_packet_ = packet;

    while (this->available())
      this->read();
    this->write_array(packet.data(), packet.size());
  }

  void append_checksum_(std::vector<uint8_t> &out) {
    uint16_t sum = 0;
    for (size_t i = 1; i < out.size(); i++)
      sum = (uint16_t) (sum + out[i]);
    const uint8_t cs = (uint8_t) (sum & 0xFF);
    if (cs == 0xFE) {
      out.push_back(0xFE);
      out.push_back(0x00);
    } else if (cs == 0xFF) {
      out.push_back(0xFE);
      out.push_back(0x01);
    } else {
      out.push_back(cs);
    }
  }

  int width_;
  int height_;
  uint8_t header_width_;
  uint8_t header_height_;
  uint8_t address_;
  GPIOPin *de_pin_{nullptr};
  bool ready_{false};
  bool use_bitmap_{true};
  std::vector<uint8_t> buffer_;
  std::vector<uint8_t> base_;
  std::vector<uint8_t> last_packet_;

  static constexpr const char *const TAG = "mobitec";
};

}  // namespace mobitec
}  // namespace esphome
