// Flipdot-Font: 1:1-Port des 5x7-Fonts aus www/flipdot-lib.js.
// Jeder Glyph = 7 Spalten-Bytes (Bit 4..0 = Spalten des 5x7-Rasters).
// Skalierung per Box-Filter-Sampling -> identische Darstellung wie in der
// Dashboard-Vorschau (Hoehe 5..16 Dots, Abstand 1 px, Invert-Rand 1 px).
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace esphome {
namespace mobitec {

struct FlipdotGlyph {
  char ch;
  uint8_t cols[7];
};

static const FlipdotGlyph FLIPDOT_GLYPHS[] = {
  {'0', {14, 17, 19, 21, 25, 17, 14}},
  {'1', {4, 12, 4, 4, 4, 4, 14}},
  {'2', {14, 17, 1, 2, 4, 8, 31}},
  {'3', {31, 2, 4, 2, 1, 17, 14}},
  {'4', {2, 6, 10, 18, 31, 2, 2}},
  {'5', {31, 16, 30, 1, 1, 17, 14}},
  {'6', {6, 8, 16, 30, 17, 17, 14}},
  {'7', {31, 1, 2, 4, 8, 8, 8}},
  {'8', {14, 17, 17, 14, 17, 17, 14}},
  {'9', {14, 17, 17, 15, 1, 2, 12}},
  {'A', {14, 17, 17, 31, 17, 17, 17}},
  {'B', {30, 17, 17, 30, 17, 17, 30}},
  {'C', {14, 17, 16, 16, 16, 17, 14}},
  {'D', {28, 18, 17, 17, 17, 18, 28}},
  {'E', {31, 16, 16, 30, 16, 16, 31}},
  {'F', {31, 16, 16, 30, 16, 16, 16}},
  {'G', {14, 17, 16, 23, 17, 17, 15}},
  {'H', {17, 17, 17, 31, 17, 17, 17}},
  {'I', {14, 4, 4, 4, 4, 4, 14}},
  {'J', {7, 2, 1, 1, 17, 17, 14}},
  {'K', {17, 18, 20, 24, 20, 18, 17}},
  {'L', {16, 16, 16, 16, 16, 16, 31}},
  {'M', {17, 27, 21, 21, 17, 17, 17}},
  {'N', {17, 25, 21, 19, 17, 17, 17}},
  {'O', {14, 17, 17, 17, 17, 17, 14}},
  {'P', {30, 17, 17, 30, 16, 16, 16}},
  {'Q', {14, 17, 17, 17, 21, 18, 13}},
  {'R', {30, 17, 17, 30, 20, 18, 17}},
  {'S', {15, 16, 16, 14, 1, 1, 30}},
  {'T', {31, 4, 4, 4, 4, 4, 4}},
  {'U', {17, 17, 17, 17, 17, 17, 14}},
  {'V', {17, 17, 17, 17, 17, 10, 4}},
  {'W', {17, 17, 17, 21, 21, 27, 17}},
  {'X', {17, 17, 10, 4, 10, 17, 17}},
  {'Y', {17, 17, 10, 4, 4, 4, 4}},
  {'Z', {31, 1, 2, 4, 8, 16, 31}},
  {'a', {0, 0, 14, 1, 15, 17, 15}},
  {'b', {16, 16, 30, 17, 17, 17, 30}},
  {'c', {0, 0, 15, 16, 16, 16, 15}},
  {'d', {1, 1, 15, 17, 17, 17, 15}},
  {'e', {0, 0, 14, 17, 31, 16, 14}},
  {'f', {6, 8, 30, 8, 8, 8, 8}},
  {'g', {0, 15, 17, 17, 15, 1, 30}},
  {'h', {16, 16, 30, 17, 17, 17, 17}},
  {'i', {4, 0, 4, 4, 4, 4, 4}},
  {'j', {1, 0, 1, 1, 1, 17, 14}},
  {'k', {16, 16, 18, 20, 24, 20, 18}},
  {'l', {14, 4, 4, 4, 4, 4, 14}},
  {'m', {0, 0, 26, 21, 21, 21, 21}},
  {'n', {0, 0, 30, 17, 17, 17, 17}},
  {'o', {0, 0, 14, 17, 17, 17, 14}},
  {'p', {0, 30, 17, 17, 30, 16, 16}},
  {'q', {0, 15, 17, 17, 15, 1, 1}},
  {'r', {0, 0, 22, 25, 16, 16, 16}},
  {'s', {0, 0, 15, 16, 14, 1, 30}},
  {'t', {4, 4, 30, 4, 4, 4, 2}},
  {'u', {0, 0, 17, 17, 17, 17, 15}},
  {'v', {0, 0, 17, 17, 17, 10, 4}},
  {'w', {0, 0, 17, 21, 21, 21, 10}},
  {'x', {0, 0, 17, 10, 4, 10, 17}},
  {'y', {0, 17, 17, 17, 15, 1, 30}},
  {'z', {0, 0, 31, 2, 4, 8, 31}},
  {' ', {0, 0, 0, 0, 0, 0, 0}},
  {'.', {0, 0, 0, 0, 0, 12, 12}},
  {',', {0, 0, 0, 0, 12, 4, 8}},
  {':', {0, 12, 12, 0, 12, 12, 0}},
  {'-', {0, 0, 0, 31, 0, 0, 0}},
  {'+', {0, 4, 4, 31, 4, 4, 0}},
  {'_', {0, 0, 0, 0, 0, 0, 31}},
  {'/', {0, 1, 2, 4, 8, 16, 0}},
  {'%', {25, 26, 2, 4, 8, 11, 19}},
  {'!', {4, 4, 4, 4, 4, 0, 4}},
  {'?', {14, 17, 1, 2, 4, 0, 4}},
  {'*', {0, 21, 14, 4, 14, 21, 0}},
  {'"', {10, 10, 0, 0, 0, 0, 0}},
  {'\'', {4, 4, 0, 0, 0, 0, 0}},
  {'(', {2, 4, 8, 8, 8, 4, 2}},
  {')', {8, 4, 2, 2, 2, 4, 8}},
  {'[', {14, 8, 8, 8, 8, 8, 14}},
  {']', {14, 2, 2, 2, 2, 2, 14}},
  {'<', {2, 4, 8, 16, 8, 4, 2}},
  {'>', {8, 4, 2, 1, 2, 4, 8}},
  {'=', {0, 0, 31, 0, 31, 0, 0}},
  {'|', {4, 4, 4, 4, 4, 4, 4}},
  {'~', {0, 8, 21, 2, 0, 0, 0}},
};

static inline const FlipdotGlyph *find_glyph(char ch) {
  for (const auto &g : FLIPDOT_GLYPHS)
    if (g.ch == ch) return &g;
  return nullptr;
}

// Tinten-Spalten eines Glyphen (min/max belegte Spalte), wie glyphInk() in JS
static inline bool glyph_ink(const FlipdotGlyph *g, int &min_c, int &ink_w) {
  min_c = 5; int max_c = -1;
  for (int r = 0; r < 7; r++)
    for (int b = 0; b < 5; b++)
      if ((g->cols[r] >> (4 - b)) & 1) {
        if (b < min_c) min_c = b;
        if (b > max_c) max_c = b;
      }
  if (max_c < 0) return false;
  ink_w = max_c - min_c + 1;
  return true;
}

// Box-Filter-Sampling, identisch zu sampleGlyph() in JS
static inline bool sample_glyph(const FlipdotGlyph *g, int min_c, int ink_w, int gw, int h, int tx, int ty) {
  const double y0 = (double) ty * 7.0 / h, y1 = (double) (ty + 1) * 7.0 / h;
  const double x0 = min_c + (double) tx * ink_w / gw, x1 = min_c + (double) (tx + 1) * ink_w / gw;
  double sum = 0, area = 0;
  for (int sy = (int) std::floor(y0); sy < (int) std::ceil(y1) && (double) sy < y1; sy++) {
    if (sy < 0 || sy > 6) continue;
    const double ry = std::min(y1, (double) sy + 1) - std::max(y0, (double) sy);
    for (int sx = (int) std::floor(x0); sx < (int) std::ceil(x1) && (double) sx <= x0 + ink_w; sx++) {
      if (sx < 0 || sx > 4) continue;
      const double rx = std::min(x1, (double) sx + 1) - std::max(x0, (double) sx);
      if (rx <= 0) continue;
      sum += ry * rx * (double) ((g->cols[sy] >> (4 - sx)) & 1);
      area += ry * rx;
    }
  }
  return area > 0 && (sum / area) >= 0.45;
}

// Zeichenbreite inkl. 1 px Luecke (bold: +1), wie charAdv() in JS
static inline int char_adv(char ch, int full, bool bold) {
  const FlipdotGlyph *g = find_glyph(ch);
  if (!g) return std::max(2, (int) std::lround(full * 0.5)) + 1;  // Leerzeichen
  int min_c, ink_w;
  glyph_ink(g, min_c, ink_w);
  const int gw = std::max(1, (int) std::lround((double) ink_w * full / 5));
  return gw + (bold ? 1 : 0) + 1;
}

// Text mit Zielhoehe h (5..16) zeichnen. fill(x, y, on) setzt ein Pixel.
// identisch zu drawText() in www/flipdot-lib.js
static inline void draw_text_px(const std::function<void(int, int, bool)> &fill, int cols, int rows,
                                const std::string &text, int ox, int oy, int h, bool invert, bool bold) {
  h = std::max(2, std::min(16, (int) std::lround((double) (h ? h : 7))));
  const int full = std::max(2, (int) std::lround(5.0 * h / 7));
  // 1. Durchlauf: Breiten
  std::vector<int> advs;
  advs.reserve(text.size());
  int total = 0;
  for (char ch : text) {
    const int a = char_adv(ch, full, bold);
    advs.push_back(a);
    total += a;
  }
  if (!text.empty()) total -= 1;
  // Invert-Hintergrund: 1 px Rand rundum
  if (invert) {
    for (int yy = oy - 1; yy < oy - 1 + h + 2; yy++)
      for (int xx = ox - 1; xx < ox - 1 + total + 2; xx++)
        if (xx >= 0 && xx < cols && yy >= 0 && yy < rows) fill(xx, yy, true);
  }
  int cx = ox;
  for (size_t i = 0; i < text.size(); i++) {
    const char ch = text[i];
    const FlipdotGlyph *g = find_glyph(ch);
    if (!g) {
      cx += advs[i];
      continue;
    }
    int min_c, ink_w;
    glyph_ink(g, min_c, ink_w);
    const int gw = std::max(1, (int) std::lround((double) ink_w * full / 5));
    for (int ty = 0; ty < h; ty++)
      for (int tx = 0; tx < gw; tx++)
        if (sample_glyph(g, min_c, ink_w, gw, h, tx, ty)) {
          if (cx + tx >= 0 && cx + tx < cols && oy + ty >= 0 && oy + ty < rows)
            fill(cx + tx, oy + ty, !invert);
          if (bold && cx + tx + 1 >= 0 && cx + tx + 1 < cols && oy + ty >= 0 && oy + ty < rows)
            fill(cx + tx + 1, oy + ty, !invert);
        }
    cx += advs[i];
    if (cx >= cols + full) break;
  }
}

}  // namespace mobitec
}  // namespace esphome
