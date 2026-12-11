const linear = (value: number) => {
  const x = value / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: number[]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

function channels(hex: string) {
  return [1, 3, 5].map(index => Number.parseInt(hex.slice(index, index + 2), 16));
}

export function accentContrast(first: string, second: string) {
  const a = luminance(channels(first)), b = luminance(channels(second));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function readableCustomAccent(hex: string, theme: string) {
  const background = theme === 'dark' ? '#202020' : '#ffffff';
  const endpoint = theme === 'dark' ? 255 : 0;
  if (accentContrast(hex, background) >= 4.5) return hex;
  const rgb = channels(hex);
  // Keep the selected hue as close as possible while making it legible.
  for (let step = 1; step <= 100; step++) {
    const variant = '#' + rgb.map(channel => Math.round(channel + (endpoint - channel) * step / 100).toString(16).padStart(2, '0')).join('');
    if (accentContrast(variant, background) >= 4.5) return variant;
  }
  return theme === 'dark' ? '#ffffff' : '#000000';
}
