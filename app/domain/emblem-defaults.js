// Do not reclassify previously registered accounts without a saved profile.
const firstEligibleRegistration = Date.UTC(2026, 11, 11, 23, 20);
export function isEligibleForNewAccountEmblem(creationTime, lastSignInTime) {
    const created = Date.parse(creationTime || '');
    const signedIn = Date.parse(lastSignInTime || '');
    return Number.isFinite(created) && created >= firstEligibleRegistration && signedIn === created;
}
export function initialGhostEmblem(name) {
    // ID 0 is the existing default ghost. It is not a customization achievement.
    return { name, icon: 0, color: '#8265bd', iconColor: '#ffffff', ringColor: '#ffffff', image: '' };
}
export function hasExplicitEmblemBorder(value) {
    return value === 'transparent' || /^#[0-9a-f]{6}$/i.test(value || '');
}
export function clearedEmblemFields(profile) {
    return {
        emblemCleared: true,
        emblemLayers: undefined,
        emblemRecoveredImage: undefined,
        emblemBorderThickness: undefined,
        emblemSavedRingColor: undefined,
        icon: 0, color: '#8265bd', iconColor: '#ffffff', ringColor: '#ffffff',
        image: profile.image || profile.savedImage || '',
    };
}
