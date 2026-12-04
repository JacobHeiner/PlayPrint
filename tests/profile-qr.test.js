import test from 'node:test';
import assert from 'node:assert/strict';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import { profileLink, profileQrSvg, profileUidFromSearch } from '../app/domain/profile-qr.js';

test('profile QR links use the permanent HTTPS account URL', () => {
  assert.equal(profileLink('stable_UID-123'), 'https://jacobheiner.github.io/PlayPrint/?profile=stable_UID-123');
});

test('shared profile URLs accept stable account IDs and reject malformed targets', () => {
  assert.equal(profileUidFromSearch('?profile=stable_UID-123&source=card'), 'stable_UID-123');
  assert.equal(profileUidFromSearch('?profile=bad%2Fpath'), '');
  assert.equal(profileUidFromSearch('?profile='), '');
});

test('profile QR SVG preserves the full high-correction matrix and four-module quiet zone', () => {
  const url = profileLink('stable_UID-123');
  const qr = qrcode(0, 'H');
  qr.addData(url, 'Byte');
  qr.make();
  const svg = profileQrSvg(url, '#245c45');
  const size = qr.getModuleCount() + 8;
  assert.match(svg, new RegExp(`viewBox="0 0 ${size} ${size}"`));
  assert.match(svg, /fill="#fff"/);
  assert.equal((svg.match(/<rect x=/g) || []).length,
    Array.from({ length: qr.getModuleCount() }, (_, row) =>
      Array.from({ length: qr.getModuleCount() }, (_, col) => qr.isDark(row, col)).filter(Boolean).length,
    ).reduce((sum, count) => sum + count, 0));

  const scale = 10, pixels = new Uint8ClampedArray(size * scale * size * scale * 4).fill(255);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  const radius = 1.8;
  for (const match of svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="1" height="1" rx="0\.18"\/>/g)) {
    const left = Number(match[1]) * scale, top = Number(match[2]) * scale;
    for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
      const dx = x + 0.5, dy = y + 0.5;
      const inCorner = (dx < radius || dx > scale - radius) && (dy < radius || dy > scale - radius);
      if (inCorner) {
        const cx = dx < radius ? radius : scale - radius;
        const cy = dy < radius ? radius : scale - radius;
        if ((dx - cx) ** 2 + (dy - cy) ** 2 > radius ** 2) continue;
      }
      const pixel = ((top + y) * size * scale + left + x) * 4;
      pixels[pixel] = 36;
      pixels[pixel + 1] = 92;
      pixels[pixel + 2] = 69;
    }
  }
  const logoRadius = Math.round(size * 0.16 * scale), center = Math.floor(size * scale / 2);
  for (let y = center - logoRadius; y <= center + logoRadius; y++) for (let x = center - logoRadius; x <= center + logoRadius; x++) {
    if ((x - center) ** 2 + (y - center) ** 2 > logoRadius ** 2) continue;
    const pixel = (y * size * scale + x) * 4;
    pixels[pixel] = pixels[pixel + 1] = pixels[pixel + 2] = pixels[pixel + 3] = 255;
  }
  assert.equal(jsQR(pixels, size * scale, size * scale)?.data, url,
    'the rounded high-correction QR remains decodable with the profile image center');
});

test('profile QR supports a theme-derived dark ink without changing its encoded matrix', () => {
  const url = profileLink('stable_UID-123');
  const svg = profileQrSvg(url, '#245c45');
  const qr = qrcode(0, 'H');
  qr.addData(url, 'Byte');
  qr.make();
  assert.match(svg, /<g fill="#245c45">/);
  assert.equal((svg.match(/<rect x=/g) || []).length,
    Array.from({ length: qr.getModuleCount() }, (_, row) =>
      Array.from({ length: qr.getModuleCount() }, (_, col) => qr.isDark(row, col)).filter(Boolean).length,
    ).reduce((sum, count) => sum + count, 0));
});
