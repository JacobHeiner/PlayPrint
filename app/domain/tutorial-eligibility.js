const introducedAt = Date.UTC(2026, 11, 12, 0, 17);
export function firstTourEligible(created, signedIn) {
    const createdAt = Date.parse(created || '');
    return Number.isFinite(createdAt) && createdAt >= introducedAt && Date.parse(signedIn || '') === createdAt;
}
export function reviewGuideStep(stage, weights) {
    if (weights)
        return 1;
    switch (stage) {
        case 'select':
        case 'overall': return 0;
        case 'group': return 3;
        case 'bonus':
        case 'confirm': return 2;
        case 'adjust': return 4;
        case 'summary': return 5;
        default: return null;
    }
}
