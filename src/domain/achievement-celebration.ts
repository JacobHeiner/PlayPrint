export type AchievementCelebrationGridLayout = 'one' | 'two' | 'three' | 'four' | 'five' | 'six' | 'many';

export function achievementCelebrationGridLayout(count: number): AchievementCelebrationGridLayout {
  if (count <= 1) return 'one';
  if (count === 2) return 'two';
  if (count === 3) return 'three';
  if (count === 4) return 'four';
  if (count === 5) return 'five';
  if (count === 6) return 'six';
  return 'many';
}

export interface AchievementCelebrationGridSpec {
  columns: number;
  rows: number;
  medalSize: number;
  tilePercent: number;
  scroll: boolean;
  gap: number;
}

/** Fits medal bounds into the measured grid box, not an estimate of the viewport. */
export function achievementCelebrationGridSpec(count: number, availableWidth: number, availableHeight: number, requestedGap = 8): AchievementCelebrationGridSpec {
  const safeCount = Math.max(1, Math.floor(count));
  const width = Math.max(1, availableWidth);
  const height = Math.max(1, availableHeight);
  const gap = Math.max(0, requestedGap);
  const scroll = safeCount > 30;
  const preferredColumns = safeCount <= 1 ? 1 : safeCount === 2 ? 2 : safeCount === 3 ? 3
    : safeCount === 4 ? 2 : safeCount <= 6 ? 3 : null;
  const preferredSize = safeCount === 1 ? 180 : safeCount === 2 ? 150 : safeCount === 3 ? 126
    : safeCount <= 6 ? 112 : safeCount <= 10 ? 96 : 84;
  const maxColumns = preferredColumns || Math.min(safeCount, Math.max(1, Math.floor((width + gap) / (24 + gap))));
  const minColumns = preferredColumns || 2;
  const visibleRows = scroll ? Math.min(Math.ceil(safeCount / minColumns), 4) : 0;
  let best = { columns: minColumns, medalSize: 1 };
  let bestSize = 0;
  for (let columns = minColumns; columns <= maxColumns; columns += 1) {
    const rows = Math.ceil(safeCount / columns);
    const sizingRows = scroll ? Math.min(rows, visibleRows) : rows;
    const tileWidth = (width - gap * (columns - 1)) / columns;
    const tileHeight = (height - gap * Math.max(0, sizingRows - 1)) / Math.max(1, sizingRows);
    const size = Math.max(1, Math.floor(Math.min(preferredSize, tileWidth, tileHeight)));
    if (size > bestSize || (size === bestSize && preferredColumns === null && columns < best.columns)) {
      bestSize = size;
      best = { columns, medalSize: size };
    }
  }

  const rows = Math.ceil(safeCount / best.columns);
  return { ...best, rows, tilePercent: best.medalSize / width * 100, scroll, gap };
}

/** A concave exponential curve gently shortens intervals, with a 4.8 second cap. */
export function achievementCelebrationArrivalDelay(index: number, count: number): number {
  const safeCount = Math.max(1, Math.floor(count));
  const safeIndex = Math.max(0, Math.min(safeCount - 1, Math.floor(index)));
  if (safeCount <= 1 || safeIndex === 0) return 0;
  const progress = safeIndex / (safeCount - 1);
  const intensity = .3 + 1.2 * Math.min(1, Math.max(0, (safeCount - 2) / 28));
  const duration = Math.min(4800, (safeCount - 1) * 150);
  const normalized = (1 - Math.exp(-intensity * progress)) / (1 - Math.exp(-intensity));
  return Math.round(duration * normalized);
}

/** Delay each collected medal along a smooth, progressively faster stream. */
export function achievementCelebrationCollectionDelay(index: number, count: number): number {
  const safeCount = Math.max(1, Math.floor(count));
  const safeIndex = Math.max(0, Math.min(safeCount - 1, Math.floor(index)));
  if (safeCount <= 1 || safeIndex === 0) return 0;
  const progress = safeIndex / (safeCount - 1);
  const intensity = .35 + 1.85 * Math.min(1, Math.max(0, (safeCount - 2) / 28));
  const duration = Math.min(1320, 120 + (safeCount - 2) * 42);
  const normalized = (1 - Math.exp(-intensity * progress)) / (1 - Math.exp(-intensity));
  return Math.round(duration * normalized);
}

/** Short vibration pulses grow into a snap, followed by diminishing crackles. */
export function achievementIndividualHapticBuildup(durationMs: number) {
  const duration = Math.max(0, durationMs);
  return [
    { at: Math.round(duration * .06), pulse: 7 },
    { at: Math.round(duration * .30), pulse: 10 },
    { at: Math.round(duration * .56), pulse: 15 },
    { at: Math.round(duration * .82), pulse: 21 },
  ];
}

export const achievementIndividualHapticImpact = 42;
export const achievementIndividualHapticCrackles = [15, 34, 11, 45, 7] as const;

export const achievementIndividualEntranceDurationMs = 1420;

/** One monotonically increasing Y turn. The 1800-degree endpoint faces forward. */
export function achievementIndividualEntranceTurnFrames() {
  return [
    { transform: 'rotateY(0deg)', offset: 0 },
    { transform: 'rotateY(1440deg)', offset: .65 },
    { transform: 'rotateY(1728deg)', offset: .88 },
    { transform: 'rotateY(1788deg)', offset: .96 },
    { transform: 'rotateY(1800deg)', offset: 1 },
  ];
}

/** Remove a finished WAAPI effect at an equivalent resting transform without interpolation. */
export function settleIndividualEntranceTransform(
  style: { transition: string; transform: string },
  cancelEffect: () => void,
  restingTransform: string,
) {
  style.transition = 'none';
  style.transform = restingTransform;
  cancelEffect();
}
