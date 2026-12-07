import { earnedNonlegacyFamilyCount } from './achievement-presentation.js';
export function profileCardStats(reviewScores, reviewsPublic, achievementsPublic, achievementState) {
    const scored = reviewScores.filter((score) => typeof score === 'number' && Number.isFinite(score));
    const average = scored.length ? (scored.reduce((sum, value) => sum + value, 0) / scored.length).toFixed(1) : 'N/A';
    return [
        { value: reviewsPublic ? String(reviewScores.length) : 'Private', label: 'Total Reviews' },
        { value: reviewsPublic ? average : 'Private', label: 'Average Review Score' },
        { value: !achievementsPublic ? 'Private' : achievementState
                ? String(earnedNonlegacyFamilyCount(achievementState)) : 'N/A', label: 'Achievements' },
    ];
}
