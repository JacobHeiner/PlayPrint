import type { EmblemLayer, PlayerProfile } from '../domain/models.js';
import { emblemSvg, readEmblemIcon } from './emblem-icons.js';
import { pp64icons, pp64svg } from './icons.js';

const publicLayeredOffset = 512;
const hex = (value: unknown, fallback: string) =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
const bounded = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.max(min, Math.min(max, value))) : fallback;

export function legacyOrNamedIcon(icon: number) {
  return (Number.isInteger(icon) && icon >= 0 && icon < 24) || Boolean(readEmblemIcon(icon));
}

export function normalizeEmblemLayer(layer: Partial<EmblemLayer>): EmblemLayer {
  const extent = typeof layer.icon === 'number' && layer.icon >= 300 ? 72 : 36;
  return {
    icon: typeof layer.icon === 'number' && legacyOrNamedIcon(layer.icon) ? layer.icon : 0,
    color: hex(layer.color, '#ffffff'),
    scale: bounded(layer.scale, 35, 160, 100),
    rotation: bounded(layer.rotation, 0, 360, 0),
    x: bounded(layer.x, -extent, extent, 0),
    y: bounded(layer.y, -extent, extent, 0),
  };
}

export function readEmblemLayers(profile: Partial<PlayerProfile>): EmblemLayer[] {
  if (!Array.isArray(profile.emblemLayers)) return [];
  return profile.emblemLayers.slice(0, 4)
    .filter(layer => layer && typeof layer === 'object')
    .map(normalizeEmblemLayer);
}

export function recoveredEmblemIcon(value: unknown) {
  if (typeof value !== 'number' || !legacyOrNamedIcon(value - publicLayeredOffset)) return null;
  return value - publicLayeredOffset;
}
export function packedEmblemIcon(value: number) {
  return publicLayeredOffset + (legacyOrNamedIcon(value) ? value : 0);
}
export function recoveredEmblemImage(value: unknown) {
  return typeof value === 'string' && value.length <= 65000 && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(value) ? value : '';
}

export function layerArtwork(layers: EmblemLayer[]) {
  return layers.map(source => {
    const layer = normalizeEmblemLayer(source);
    const svg = emblemSvg(layer.icon) || pp64svg(pp64icons()[layer.icon] || pp64icons()[0]);
    // Only known static artwork is interpolated, with independently validated colors and numbers.
    return `<g color="${layer.color}" transform="translate(${50 + layer.x} ${50 + layer.y}) rotate(${layer.rotation}) scale(${layer.scale / 40}) translate(-12 -12)">${svg.replace('<svg viewBox=', '<svg x="0" y="0" viewBox=')}</g>`;
  }).join('');
}

export function layeredEmblemSvg(layers: EmblemLayer[]) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true" data-layer-art>${layerArtwork(layers)}</svg>`;
}

let lastRaster: { markup: string; image: Promise<string> } | undefined;

export function readEmblemBorderThickness(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? bounded(value, 1, 14, 5) : undefined;
}

export function emblemBorderCircle(width: number) {
  return `<circle cx="50" cy="50" r="${50 - width / 2}" fill="none" stroke="currentColor" stroke-width="${width}"/>`;
}

export function renderPublishedEmblem(profile: Partial<PlayerProfile>, layers: EmblemLayer[]) {
  const background = hex(profile.color, '#8265bd');
  const ring = hex(profile.ringColor, '');
  const width = readEmblemBorderThickness(profile.emblemBorderThickness) ?? 5;
  const key = JSON.stringify([background, ring, width, layers.map(normalizeEmblemLayer)]);
  if (lastRaster?.markup === key) return lastRaster.image;
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="160" height="160"><rect width="100" height="100" fill="${background}"/>${layerArtwork(layers)}${ring ? emblemBorderCircle(width).replace('currentColor', ring) : ''}</svg>`;
  const image = (async () => {
    const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 160;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error('Image rendering unavailable');
      ctx.drawImage(img, 0, 0);
      const data = recoveredEmblemImage(canvas.toDataURL('image/png'));
      if (!data) throw Error('Emblem image exceeded the safe size');
      return data;
    } finally { URL.revokeObjectURL(url); }
  })();
  lastRaster = { markup: key, image };
  void image.catch(() => { if (lastRaster?.image === image) lastRaster = undefined; });
  return image;
}
