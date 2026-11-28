import { pp645hex } from '../ui/icons.js';

export function hslRGB(h: number, s: number, l: number) {
  s /= 100;
  l /= 100;
  let a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => {
    let k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  });
}

export function pp645contrast(c: string) {
  let n = parseInt(pp645hex(c)!.slice(1), 16),
    a = [n >> 16, (n >> 8) & 255, n & 255].map((x) => {
      x /= 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2] > 0.179 ? '#111111' : '#ffffff';
}
