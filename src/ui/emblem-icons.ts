import { lucideEmblemArtwork, lucideEmblemBase, lucideEmblemShapes } from './emblem-lucide-library.js';
import { vectors } from './emblem-vector-library.js';
export { canonicalGhostId, emblemShapeGroups } from './emblem-vector-library.js';

// IDs are persisted in private preferences and public profile summaries.
// Keep this table append-only by ID. Legacy IDs 0–23 use the original artwork.
// Each filled silhouette and its negative-space details are drawn separately.
export const emblemIcons = [
  [100,"Ghost","M4 21V11a8 8 0 0 1 16 0v10l-4-3-4 3-4-3z M9 11v.2m6-.2v.2","M3 21V11a9 9 0 0 1 18 0v10l-4.5-2.8L12 21l-4.5-2.8z M8 10.8a1.4 1.7 0 1 0 2.8 0 1.4 1.7 0 1 0-2.8 0 M13.2 10.8a1.4 1.7 0 1 0 2.8 0 1.4 1.7 0 1 0-2.8 0"],
  [101,"Crossed swords","M3 3l5 1 12 13-3 3L4 8z M21 3l-5 1-4 5m-3 3-5 5 3 3 5-5 M2 20l2 2m16 0 2-2","M2 2l7 2 13 15-3 3L4 9z M22 2l-2 7-4 4-3-4 2-5z M8 12l4 4-7 6-3-3z"],
  [102,"Shield","M12 3l8 3v6c0 4-4 8-8 10-4-2-8-6-8-10V6z M9 12l2 2 4-4","M12 2l9 3.5V12c0 5-4.5 8.9-9 11-4.5-2.1-9-6-9-11V5.5z M7 12l4 4 6-6-1.5-1.5-4.5 4.5-2.5-2.5z"],
  [103,"Gamepad","M7 7h10c3 0 4.5 4 5 8.5.5 4-2.5 4.5-4.5 2.5l-2.5-3H9l-2.5 3C4.5 20 1.5 19.5 2 15.5 2.5 11 4 7 7 7z M5.5 11h5m-2.5-2.5v5M16 10h.1m3 3h.1","M7 6h10c3.5 0 5 4 5.8 9.6.6 4.8-3.4 6.2-5.9 3.4L14.5 16h-5l-2.4 3c-2.5 2.8-6.5 1.4-5.9-3.4C2 10 3.5 6 7 6z M7 8v2H5v2h2v2h2v-2h2v-2H9V8z M15 10a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0 M18 13a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0"],
  [104,"Robot","M5 7h14v13H5z m7-4v4M2 11v5m20-5v5M8.5 12h.2m6.6 0h.2M9 16h6","M11 2h2v4h5a2 2 0 0 1 2 2v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a2 2 0 0 1 2-2h5z M1 10h2v7H1zm20 0h2v7h-2z M7 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0m7 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0 M8 16v2h8v-2z"],
  [105,"Rocket","M8 15c0-7 6-12 13-12 0 7-5 13-12 13z M8 10H5l-3 6h6m6 0v3l-6 3v-6m-2 2-3 3m11-11a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0","M7 15C7 8 13 2 22 2c0 9-6 15-13 15z M7 9H4l-3 8h5zm9 8v3l-8 3v-5z M5 18l1 1-4 4-1-1z M14 9a2 2 0 1 0 4 0 2 2 0 1 0-4 0"],
  [106,"Crown","M3 6l5 5 4-7 4 7 5-5-2 13H5z M5 15h14","M2 5l6 4 4-7 4 7 6-4-2 12H4z M4 19h16l-.5 2h-15z M11 12l1 2 1-2-1-2z"],
  [107,"Flame","M12 2c2 6 8 8 8 14a8 8 0 0 1-16 0c0-4 3-5 5-8 0 3 1 4 2 5 1-3 2-6 1-11z","M12 1c1 5 9 8 9 15a9 9 0 0 1-18 0c0-4 3-7 6-10 0 3 1 5 2 6 1-3 2-7 1-11z M12 13c1 2 4 3 4 5a4 4 0 0 1-8 0c0-2 2-4 4-5z"],
  [108,"Moon","M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z M16 4v4m-2-2h4","M10 2a8.3 8.3 0 0 0 12 12A10 10 0 1 1 10 2z M17 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"],
  [109,"Gem","M3 9l5-5h8l5 5-9 12z M3 9h18M8 4l4 17 4-17","M2 9l5-6h10l5 6-10 13z M5 8.5v1.5h14V8.5z M8 5l3.2 14h1.6L16 5h-1.7L12 15 9.7 5z"],
  [110,"Cat","M4 4l5 4h6l5-4v12q-8 10-16 0z M8 13h.1m7.9 0h.1m-5.1 3h2M2 14l4 1m12 0 4-1","M3 3l6 4h6l6-4v13c-4.5 8-13.5 8-18 0z M6.8 13a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0 M14.8 13a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0 M10 16l2 2 2-2z"],
  [111,"Skull","M6 17a9 9 0 1 1 12 0v4H6z M8 11h.2m7.6 0h.2m-4 3v1m-2 3v3m4-3v3","M5 17a10 10 0 1 1 14 0v5H5z M6.5 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0m7 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M12 13l-1.5 3h3z M9 18h1.5v4H9zm4.5 0H15v4h-1.5z"],
  [112,"Bird","M3 19l4-8 4 2 2-6c1-4 7-5 8 0l2 2-3 1c-1 7-7 11-17 9z M9 16l6-3m3-6h.2","M2 20l4-9 5 2 2-7c1.5-5 7.5-5 9 0l2 3-3 2c-2 7-8 11-19 9z M16.5 7a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0 M8 16l1 1.5 7-4-1-1.5z"],
  [113,"Lightning bolt","M14 2L4 14h7l-1 8 10-13h-7z","M15 1l-1.2 7H22L9 23l1.2-8H2z"],
  [114,"Mountain","M2 20L9 5l5 9 3-5 5 11z M7 10l2 2 2-2","M1 21L9 4l5 9 3-6 6 14z M5.8 13l3.2-6.5 3.3 6.5-3.3-2z"],
  [115,"Compass","M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M17 7l-3 7-7 3 3-7z","M12 1a11 11 0 1 0 0 22 11 11 0 1 0 0-22z M19 5l-4 10-10 4 4-10z M11 11h2v2h-2z"],
  [116,"Puzzle piece","M3 4h6c-1-2 1-3 3-3s4 1 3 3h6v6c-2-1-3 1-3 3s1 4 3 3v5h-6c1-2-1-3-3-3s-4 1-3 3H3z","M2 3h7c0-4 6-4 6 0h7v7c-4-1-5 6 0 5v7h-7c1-5-7-5-6 0H2z"],
  [117,"Fish","M3 12q7-10 14 0l4-5v10l-4-5Q10 22 3 12z M7 12h.2","M2 12q7-12 15-2l5-4v12l-5-4Q9 24 2 12z M6 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0"],
  [118,"Cherry","M12 3q-1 6-6 10m6-10q4 2 6 10m-6-10q4-2 6 0-3 3-6 0z M2 17a4 4 0 1 0 8 0 4 4 0 1 0-8 0m12 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0","M11 4q4-5 9-2-2 3-6 3l4 7a5 5 0 1 1-2 1l-4-7-4 7a5 5 0 1 1-2-1z"],
  [119,"Sword","M3 21l5-5m-3-3 6 6m-4-4 9-11 5-1-1 5-11 9","M22 2l-1.8 7-10 9-4-4 9-10z M4 12l8 8-2 2-3-3-4 4-2-2 4-4-3-3z"],
  [120,"Eye","M2 12Q12 0 22 12 12 24 2 12z M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0","M1 12Q12-1 23 12 12 25 1 12z M7.5 12a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0 M11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0"],
  [121,"Coffee cup","M4 8h13v7a6.5 6.5 0 0 1-13 0z M17 9h2a3 3 0 0 1 0 6h-2M8 3v2m5-2v2","M3 7h15v1h2a4 4 0 0 1 0 8h-2.4A7.5 7.5 0 0 1 3 14z M18 10v4h2a2 2 0 1 0 0-4z M7 2h2v3H7zm5 0h2v3h-2z"],
  [122,"Anchor","M12 8v13M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3 13q0 8 9 8t9-8M3 13l4 2m14-2-4 2M8 11h8","M8 5a4 4 0 1 1 5 3.9V10h4v2h-4v7.4c3.6-.4 5.7-2.2 6.3-4.4l-2.3.6-1-2 6-2v6l-2-.7c-1.2 3-4 5.1-8 5.1s-6.8-2.1-8-5.1l-2 .7v-6l6 2-1 2-2.3-.6c.6 2.2 2.7 4 6.3 4.4V12H7v-2h4V8.9A4 4 0 0 1 8 5z M10 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0"],
  [123,"Feather","M3 21l10-10M5 19c0-9 5-15 15-16 0 10-6 15-15 16z M9 15h6","M22 2c0 11-6 18-17 18l-3 3-1-1 3-3C4 8 11 2 22 2z M6 18l1 1 10-10-1-1z"],
  [124,"Star","M12 2l3 6.5 7 .8-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-.8z","M12 1l3.4 7.3 8 .9-5.9 5.5 1.5 8-7-4-7 4 1.5-8L.6 9.2l8-.9z"],
  [125,"Heart","M12 21 3.5 13a5.5 5.5 0 0 1 8.5-7 5.5 5.5 0 0 1 8.5 7z","M12 22 3 13.5A6 6 0 0 1 12 5a6 6 0 0 1 9 8.5z"],
  [126,"Sun","M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10z M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2","M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14z M11 0h2v3h-2zm0 21h2v3h-2z M0 11h3v2H0zm21 0h3v2h-3z M3 4.5 4.5 3 7 5.5 5.5 7z m14 14 1.5-1.5 2.5 2.5-1.5 1.5z M17 5.5 19.5 3 21 4.5 18.5 7zm-14 14L5.5 17 7 18.5 4.5 21z"],
  [127,"Tree","M12 2l5 6h-2l5 6h-3l5 5H2l5-5H4l5-6H7z M12 19v3","M12 1l6 7h-2l5 6h-3l5 6H1l5-6H3l5-6H6z M10 20h4v3h-4z"],
  [128,"Axe","M5 21l-2-2L14 8l2 2z M12 6l4-4 6 6-2 6-4-4z","M11 5l5-4 7 7-3 8-5-5L5 22l-3-3L13 8z M16 4l-2 2 5 5 1-3z"],
  [129,"Target","M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z M12 6a6 6 0 1 0 0 12 6 6 0 1 0 0-12z M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4z","M12 1a11 11 0 1 0 0 22 11 11 0 1 0 0-22z M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14z M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10z M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4z"],
  [130,"Hourglass","M6 3h12M6 21h12M7 3v3c0 3 2 4 5 6-3 2-5 3-5 6v3m10-18v3c0 3-2 4-5 6 3 2 5 3 5 6v3","M5 2h14v2h-1v2c0 2.8-2 5-4 6 2 1 4 3.2 4 6v2h1v2H5v-2h1v-2c0-2.8 2-5 4-6-2-1-4-3.2-4-6V4H5z M8 5v1q0 2 4 4 4-2 4-4V5z M8 19h8v-1l-4-3-4 3z"],
  [131,"Key","M14 3a6 6 0 1 1-3 11l-6 6H2v-3l6-6a6 6 0 0 1 6-8z M14 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0","M15 2a7 7 0 1 1-3 13l-3 3H7v2H5v2H1v-5l7-7a7 7 0 0 1 7-8z M14 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0"],
  [132,"Music note","M9 18V5l12-2v13 M9 9l12-2M3 18a3 2.5 0 1 0 6 0 3 2.5 0 1 0-6 0m12-2a3 2.5 0 1 0 6 0 3 2.5 0 1 0-6 0","M9 4l13-2v14c0 4-8 5-8 1 0-2 3-3.5 5-3V8L12 9v10c0 4-10 4-10 0 0-2.5 4-4 7-3z"],
  [133,"Paw","M5 19c0-2 3-4 4-6 1-1 5-1 6 0 1 2 4 4 4 6 0 4-4 2-7 2s-7 2-7-2z M2 9a2 2.5 0 1 0 4 0 2 2.5 0 1 0-4 0m5-4a2 3 0 1 0 4 0 2 3 0 1 0-4 0m6 0a2 3 0 1 0 4 0 2 3 0 1 0-4 0m5 4a2 2.5 0 1 0 4 0 2 2.5 0 1 0-4 0","M4 19c0-2.6 3-4.3 4.4-6.6 1.6-2.4 5.6-2.4 7.2 0C17 14.7 20 16.4 20 19c0 4-4.8 3-8 3s-8 1-8-3z M1 9a2.5 3 0 1 0 5 0 2.5 3 0 1 0-5 0m5.4-4a2.5 3.5 0 1 0 5 0 2.5 3.5 0 1 0-5 0m6.2 0a2.5 3.5 0 1 0 5 0 2.5 3.5 0 1 0-5 0M18 9a2.5 3 0 1 0 5 0 2.5 3 0 1 0-5 0"],
  [134,"Planet","M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16z M4 13c-4 3-3 5 0 5s10-3 15-7c5-4 5-6-1-4","M3 12a9 9 0 0 1 15-6c-3 0-12 5-15 9zm18 1a9 9 0 0 1-15 6c5-1 10-4 15-8z M3 14c-6 8 6 4 16-3 7-5 4-8-1-5l1 1c4-1 3 .8-1 3.5C9 16.8 2 19.2 3 16z"],
  [135,"Trophy","M7 3h10v7a5 5 0 0 1-10 0z M7 5H3v4a4 4 0 0 0 4 4m10-8h4v4a4 4 0 0 1-4 4m-5 2v5m-5 1h10","M6 2h12v2h4v5c0 3-2 5-5 5-.8 1.2-2 2-4 2.6V20h4v2H7v-2h4v-3.4c-2-.6-3.2-1.4-4-2.6-3 0-5-2-5-5V4h4z M4 6v3q0 2 2 2V6z M18 6v5q2 0 2-2V6z"],
] as const satisfies readonly (readonly [number, string, string, string])[];

const byId = new Map<number, (typeof emblemIcons)[number]>(emblemIcons.map(icon => [icon[0], icon]));
const filledOffset = 100;
type EmblemIcon = { id: number; name: string; outline: string; solid: string; filled: boolean; outer?: string; inner?: string; accents?: string };
export function readEmblemIcon(value: number | undefined): EmblemIcon | null {
  const id = value ?? 0;
  if (id >= lucideEmblemBase) {
    const filled = id >= lucideEmblemBase + filledOffset;
    const base = filled ? id - filledOffset : id;
    const shape = lucideEmblemShapes[base - lucideEmblemBase];
    const existing = vectors.get(300 + base - lucideEmblemBase);
    if (!shape || !existing) return null;
    const name = shape[0] === 'hammer' ? 'Hammer' : existing[1];
    return { id:base, name, filled, outline:'', solid:'' };
  }
  if (id >= 300) {
    const filled = id >= 400;
    const vector = vectors.get(filled ? id - filledOffset : id);
    if (!vector) return null;
    const [base, name, outer, inner = '', accents = ''] = vector;
    return { id: base, name, outline: outer + inner, solid: outer + inner, filled, outer, inner, accents };
  }
  const filled = id >= 200;
  const icon = byId.get(filled ? id - filledOffset : id);
  return icon ? { id: icon[0], name: icon[1], outline: icon[2], solid: icon[3], filled } : null;
}

export function emblemIconId(base: number, filled: boolean) {
  return base + (filled ? filledOffset : 0);
}

export function emblemSvg(id: number | undefined) {
  const icon = readEmblemIcon(id);
  if (!icon) return '';
  if (icon.id >= lucideEmblemBase) return lucideEmblemArtwork(icon.id - lucideEmblemBase, icon.filled);
  if (typeof icon.outer === 'string') {
    const cutout = icon.filled ? `<path fill="currentColor" fill-rule="evenodd" d="${icon.solid}" stroke="none"/>` : '';
    const strokes = icon.outer + (icon.filled ? '' : icon.inner ?? '') + (icon.accents ?? '');
    return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${cutout}<path d="${strokes}"/></svg>`;
  }
  if (!icon.filled) return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icon.outline}"/></svg>`;
  return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${icon.solid}"/></svg>`;
}

export function emblemLibraryChoice(oldId: number) {
  // Existing trophy artwork is intentionally retained, alongside every other
  // legacy ID in persisted profiles. Only new picks use the new geometry.
  const index = oldId - 300;
  return lucideEmblemShapes[index] ? lucideEmblemBase + index : oldId;
}

export function emblemLibraryThumbnail(id: number) {
  return emblemSvg(id === lucideEmblemBase ? emblemIconId(id, true) : id);
}
