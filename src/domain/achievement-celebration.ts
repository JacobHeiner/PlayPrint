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

/** Keep the first medals individually paced, then compress arrivals to cap a 30-medal group. */
export function achievementCelebrationArrivalDelay(index: number): number {
  const safeIndex = Math.min(29, Math.max(0, Math.floor(index)));
  return safeIndex < 3 ? safeIndex * 190 : 380 + (safeIndex - 2) * 34;
}
