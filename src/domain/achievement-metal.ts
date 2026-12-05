import type { BadgeMetal } from './achievement-catalog.js';

export const tierMetalPalette = [
  'bronze', 'silver', 'gold', 'roseGold', 'platinum', 'titaniumBlue', 'emerald', 'amethyst', 'obsidian', 'iridescent',
] as const satisfies readonly BadgeMetal[];

/** Keep the first three metals, then choose the highest remaining finishes in order. */
export function tierMetalSequence(totalTiers: number): readonly BadgeMetal[] {
  const count = Math.max(5, Math.min(tierMetalPalette.length, Math.floor(totalTiers)));
  return [
    ...tierMetalPalette.slice(0, 3),
    ...tierMetalPalette.slice(tierMetalPalette.length - (count - 3)),
  ];
}

export function achievementBadgeMaterial(familyMetal: BadgeMetal, totalTiers: number, tier?: number): BadgeMetal {
  if (familyMetal !== 'tiered') return familyMetal;
  const sequence = tierMetalSequence(totalTiers);
  return sequence[Math.max(0, Math.min(sequence.length - 1, Math.floor((tier || 1) - 1)))] || 'bronze';
}
