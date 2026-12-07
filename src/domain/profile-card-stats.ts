import type { AchievementAccountState } from './achievement-engine.js';
import { earnedNonlegacyFamilyCount } from './achievement-presentation.js';

export function profileCardStats(
  reviewScores: readonly (number | null)[],
  reviewsPublic: boolean,
  achievementsPublic: boolean,
  achievementState: AchievementAccountState | null,
) {
  const scored = reviewScores.filter((score): score is number => typeof score === 'number' && Number.isFinite(score));
  const average = scored.length ? (scored.reduce((sum, value) => sum + value, 0) / scored.length).toFixed(1) : 'N/A';
  return [
    { value: reviewsPublic ? String(reviewScores.length) : 'Private', label: 'Total Reviews' },
    { value: reviewsPublic ? average : 'Private', label: 'Average Review Score' },
    { value: !achievementsPublic ? 'Private' : achievementState
      ? String(earnedNonlegacyFamilyCount(achievementState)) : 'N/A', label: 'Achievements' },
  ];
}
