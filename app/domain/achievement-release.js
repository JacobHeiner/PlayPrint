/** Explicit switch for the public achievement launch. Keep true in later releases once V7 is activated. */
export const achievementReleaseConfiguration = {
    officialReleaseEnabled: false,
    /**
     * Creator-controlled client configuration. When closing an award, set
     * enabled=false and cutoffAt to the UTC epoch-millisecond cutoff. Accounts
     * registered before that cutoff remain eligible when they return later.
     */
    legacyAwards: {
        'achievement-63': { enabled: true, cutoffAt: null },
        'achievement-64': { enabled: true, cutoffAt: null },
    },
};
export function isLegacyAchievementEligible(id, registeredAt) {
    if (!Number.isFinite(registeredAt) || registeredAt <= 0)
        return false;
    const config = achievementReleaseConfiguration.legacyAwards[id];
    if (config.cutoffAt !== null) {
        return Number.isFinite(config.cutoffAt) && registeredAt < config.cutoffAt;
    }
    return config.enabled;
}
export function isAchievementDevelopmentPreview(location) {
    const current = location ?? (typeof window !== 'undefined' ? window.location : null);
    if (!current)
        return false;
    const params = new URLSearchParams(current.search);
    const local = current.hostname === 'localhost' || current.hostname === '127.0.0.1';
    const previewQuery = !achievementReleaseConfiguration.officialReleaseEnabled &&
        params.get('devPreview') === 'achievement-celebration';
    return local || previewQuery;
}
export function isAchievementExperienceEnabled(location, officialReleaseEnabled = achievementReleaseConfiguration.officialReleaseEnabled) {
    return officialReleaseEnabled || isAchievementDevelopmentPreview(location);
}
