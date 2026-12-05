/** Explicit switch for the public achievement launch. Keep true in later releases once V7 is activated. */
export const achievementReleaseConfiguration = {
  officialReleaseEnabled: false as boolean,
};

export interface AchievementReleaseLocation {
  hostname: string;
  search: string;
}

export function isAchievementDevelopmentPreview(location?: AchievementReleaseLocation | null) {
  const current = location ?? (typeof window !== 'undefined' ? window.location : null);
  if (!current) return false;
  const params = new URLSearchParams(current.search);
  const local = current.hostname === 'localhost' || current.hostname === '127.0.0.1';
  const previewQuery = !achievementReleaseConfiguration.officialReleaseEnabled &&
    params.get('devPreview') === 'achievement-celebration';
  return local || previewQuery;
}

export function isAchievementExperienceEnabled(
  location?: AchievementReleaseLocation | null,
  officialReleaseEnabled = achievementReleaseConfiguration.officialReleaseEnabled,
) {
  return officialReleaseEnabled || isAchievementDevelopmentPreview(location);
}
