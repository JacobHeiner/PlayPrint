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
}

/** Sizes up to 30 medals to fit the popup; only exceptional retroactive groups scroll. */
export function achievementCelebrationGridSpec(count: number, viewportWidth: number, viewportHeight: number): AchievementCelebrationGridSpec {
  const safeCount = Math.max(1, Math.floor(count));
  const width = Math.max(280, viewportWidth);
  const height = Math.max(480, viewportHeight);
  const gap = Math.min(12, Math.max(6, width * .022));
  const gridWidth = Math.max(200, width - 52);
  const scroll = safeCount > 30;

  let fixedColumns: number | null = safeCount <= 3 ? safeCount
    : safeCount === 4 ? 2
      : safeCount <= 6 ? 3 : null;
  let best = { columns: fixedColumns || 1, medalSize: 30 };
  const preferred = safeCount <= 2 ? 148 : safeCount === 3 ? 118 : safeCount <= 4 ? 118 : safeCount <= 6 ? 100 : safeCount <= 10 ? 86 : 76;
  const gridHeight = scroll ? Math.min(360, height * .40) : Math.min(470, height * .48);
  const maxColumns = fixedColumns || Math.max(2, Math.min(8, Math.floor(gridWidth / (scroll ? 72 : 40))));
  const minColumns = fixedColumns || 2;
  let bestSize = -1;

  for (let columns = minColumns; columns <= maxColumns; columns += 1) {
    const rows = Math.ceil(safeCount / columns);
    const tileWidth = (gridWidth - gap * (columns - 1)) / columns;
    const tileHeight = (gridHeight - gap * (rows - 1)) / rows;
    const labelSpace = safeCount <= 6 ? 22 : 18;
    const size = Math.floor(Math.min(preferred, tileWidth - 8, tileHeight - labelSpace));
    if (size > bestSize) {
      bestSize = size;
      best = { columns, medalSize: Math.max(scroll ? 36 : 28, size) };
    }
  }

  const rows = Math.ceil(safeCount / best.columns);
  const tilePercent = Math.max(8, (100 - (gap * (best.columns - 1) / gridWidth * 100)) / best.columns);
  return { ...best, rows, tilePercent, scroll };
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
