import { normalizeSearch } from './search.js';
const zelda = 'the legend of zelda: ';
const shortTitle = (name) => name.trim().replace(/^(?:the legend of zelda|zelda):\s*/i, '');
export function sameGameTitle(a, b) {
    const title = normalizeSearch(shortTitle(a));
    return title !== '' && title === normalizeSearch(shortTitle(b));
}
// Creator-confirmed historical review correction. This is a read-side review
// association, not a general catalog alias. Do not use it for achievements,
// status history, writes, or interaction IDs.
const ocarinaReviewCorrection = {
    legacy: 'game-01',
    target: 'igdb:405460',
    title: 'the legend of zelda ocarina of time',
    cutoff: Date.parse('2026-12-08T06:35:23.943Z'),
};
export function correctedReviewDisplayGameId(review) {
    const time = review.time ?? review.saved;
    return (review.type === undefined || review.type === 'review') &&
        review.gameId === ocarinaReviewCorrection.legacy && typeof review.name === 'string' &&
        normalizeSearch(review.name) === ocarinaReviewCorrection.title &&
        typeof time === 'number' && Number.isFinite(time) && time > 0 && time <= ocarinaReviewCorrection.cutoff
        ? ocarinaReviewCorrection.target : undefined;
}
function isOcarinaCorrectionDestination(game) {
    return game.id === ocarinaReviewCorrection.target;
}
export function correctedReviewSourceIds(target) {
    return isOcarinaCorrectionDestination(target) ? [ocarinaReviewCorrection.legacy] : [];
}
/** For other games, undefined delegates to the pre-existing associations. */
export function historicalReviewDisplayDecision(review, target) {
    const corrected = correctedReviewDisplayGameId(review);
    if (corrected)
        return corrected === target.id;
    if (isOcarinaCorrectionDestination(target))
        return review.gameId === target.id;
}
export function reviewGameIds(game, catalog, canonical) {
    const matches = catalog.filter(candidate => sameGameTitle(candidate.name, game.name));
    const authoritative = new Set(matches.filter(candidate => candidate.id.startsWith('igdb:')).map(candidate => candidate.id));
    if (game.id.startsWith('igdb:'))
        authoritative.add(game.id);
    if (authoritative.size > 1)
        return [game.id]; // A title alone cannot disambiguate identical editions.
    const ids = new Set([game.id, ...matches.map(candidate => candidate.id)]);
    for (const name of [game.name, ...matches.map(candidate => candidate.name)]) {
        ids.add('custom:' + canonical(name));
        const short = shortTitle(name);
        if (short !== name.trim()) {
            const suffix = canonical(short);
            ids.add('custom:' + suffix);
            ids.add('custom:' + zelda + suffix);
            ids.add('custom:zelda: ' + suffix);
        }
    }
    return [...ids];
}
export function scoreHistory(posts) {
    let total = 0;
    return [...posts].sort((a, b) => a.time - b.time || (a.postId ?? '').localeCompare(b.postId ?? ''))
        .map((post, i) => ({ time: post.time, average: (total += post.score) / (i + 1) }));
}
