import { igdbId, validTitle } from './game-metadata.js';
import { eligibleRelease, isPromotionalBrowserGame, normalizeSearch } from './search.js';
const casual = [0.7, 0.2, 0.1];
const mixed = [0.5, 0.3, 0.2];
const niche = [0.3, 0.3, 0.4];
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const scoreValue = (value) => typeof value === 'number' && Number.isFinite(value);
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
function ratingCount(game) {
    const count = game?.meta?.igdbRatingCount;
    return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : undefined;
}
export function popularityTier(game) {
    const count = ratingCount(game);
    // Fixed rating-volume bands keep tiers comparable across accounts and searches.
    // This measures IGDB engagement. The low band is narrower than Explore's Hidden Gems cutoff.
    return count === undefined ? undefined : count >= 500 ? 0 : count >= 100 ? 1 : 2;
}
function sentiment(score, average) {
    const absolute = (score - 75) / 25;
    const relative = (score - average) / 25;
    return clamp(0.65 * absolute + 0.35 * relative + (score >= 85 ? 0.22 : 0), -1, 1);
}
export function discoveryMix(history) {
    if (!history.length)
        return casual;
    const average = mean(history.map(review => review.score));
    let obscureAffinity = 0;
    let evidence = 0;
    let known = 0;
    for (const { game, score } of history) {
        const tier = popularityTier(game);
        if (tier === undefined)
            continue;
        known++;
        const liking = sentiment(score, average);
        evidence += 0.65 + 0.35 * Math.abs(liking);
        if (tier > 0 && liking > 0)
            obscureAffinity += (tier === 2 ? 1 : 0.35) * Math.sqrt(liking);
    }
    // Missing popularity reduces confidence. A prior of six games keeps early changes gradual.
    const affinity = clamp(obscureAffinity / (6 + evidence + 0.25 * (history.length - known)));
    const [from, to, progress] = affinity <= 0.33
        ? [casual, mixed, affinity / 0.33]
        : [mixed, niche, clamp((affinity - 0.33) / 0.27)];
    return [
        from[0] + (to[0] - from[0]) * progress,
        from[1] + (to[1] - from[1]) * progress,
        from[2] + (to[2] - from[2]) * progress,
    ];
}
function names(values) {
    return Array.isArray(values)
        ? [...new Set(values.filter((value) => typeof value === 'string')
                .map(normalizeSearch).filter(Boolean))]
        : [];
}
function family(game) {
    const explicit = names(game.meta?.franchises);
    if (explicit.length)
        return explicit;
    // A title stem is a diversity heuristic only. It never supplies a similarity explanation.
    const title = normalizeSearch(game.name.split(':')[0]);
    const stem = title.replace(/ (?:[1-9][0-9]*|ii|iii|iv|vi|vii|viii|ix)$/i, '');
    return (stem !== title || game.name.includes(':')) && stem.length >= 4 ? [stem] : [title];
}
const features = [
    ['genres', 0.38], ['themes', 0.28], ['gameModes', 0.12],
    ['perspectives', 0.08], ['franchises', 0.14],
];
function describe(game) {
    return {
        tags: features.map(([key]) => names(game.meta?.[key])),
        franchise: family(game),
        developers: names(game.meta?.developers),
    };
}
function similarity(left, right) {
    let value = 0;
    let overlap = 0;
    let distinguishing = 0;
    features.forEach(([, weight], index) => {
        const a = left.tags[index], b = right.tags[index];
        if (!a.length || !b.length)
            return;
        const shared = a.filter(tag => b.includes(tag)).length;
        value += weight * shared / new Set([...a, ...b]).size;
        overlap += weight;
        if (index === 1 || index === 4)
            distinguishing += shared;
    });
    // Sparse records cannot reach the same confidence as a rich, multi-field match.
    return { value: value / Math.max(0.7, overlap), distinguishing };
}
function uniqueReviews(posts, byId, currentUser) {
    const games = new Map();
    for (const post of posts) {
        if (post.type !== 'review' || !post.gameId || !post.authorId || post.authorId === currentUser ||
            !scoreValue(post.score) || !scoreValue(post.time))
            continue;
        const title = byId.get(post.gameId)?.name ?? post.name;
        const key = validTitle(title, post.gameId) ? normalizeSearch(title) : post.gameId;
        const reviews = games.get(key) ?? new Map();
        if ((reviews.get(post.authorId)?.time ?? -Infinity) < post.time)
            reviews.set(post.authorId, post);
        games.set(key, reviews);
    }
    return games;
}
export function recommendGames(games, reviews, community, currentUser, limit = 20) {
    const pool = games.filter(game => {
        const label = typeof game.meta?.label === 'string' ? game.meta.label : '';
        return game.id && validTitle(game.name, game.id) && !game.meta?.excludedFromSearch &&
            eligibleRelease(label || (game.exactOnly ? '' : 'Main Game'), game.name) &&
            !isPromotionalBrowserGame(game.name, game.meta);
    });
    const byId = new Map(pool.map(game => [game.id, game]));
    const byName = new Map();
    for (const game of pool) {
        const title = normalizeSearch(game.name);
        const previous = byName.get(title);
        if (!previous || (ratingCount(previous) === undefined && ratingCount(game) !== undefined) ||
            (igdbId(previous.id) === undefined && igdbId(game.id) !== undefined))
            byName.set(title, game);
    }
    const reviewedIds = new Set(reviews.map(review => review.id));
    const reviewedNames = new Set(reviews.map(review => normalizeSearch(review.name)));
    const historyByTitle = new Map();
    for (const review of reviews) {
        if (!scoreValue(review.score))
            continue;
        const title = normalizeSearch(review.name);
        const exact = byId.get(review.id);
        const alias = byName.get(title);
        const game = exact && igdbId(exact.id) !== undefined ? exact : alias ?? exact;
        const key = game ? normalizeSearch(game.name) : title;
        reviewedNames.add(key);
        const entry = historyByTitle.get(key) ?? { game, scores: [] };
        entry.scores.push(review.score);
        historyByTitle.set(key, entry);
    }
    const history = [...historyByTitle.values()].map(({ game, scores }) => ({ game, score: mean(scores) }));
    const mix = discoveryMix(history);
    const reviewAverage = history.length ? mean(history.map(review => review.score)) : 75;
    const taste = history.flatMap(({ game, score }) => game
        ? [{ game, tags: describe(game), score, liking: sentiment(score, reviewAverage) }] : []);
    const ratings = uniqueReviews(community, byId, currentUser);
    const counts = [0, 0, 0];
    const franchises = new Map(), developers = new Map();
    const genres = new Map();
    const increment = (map, tags) => tags.forEach(tag => map.set(tag, (map.get(tag) ?? 0) + 1));
    const repeats = (map, tags) => Math.max(0, ...tags.map(tag => map.get(tag) ?? 0));
    const candidates = [...byName.entries()].flatMap(([title, game]) => {
        if (!title || reviewedIds.has(game.id) || reviewedNames.has(title) ||
            (!game.cover && !game.meta?.image && !game.meta?.genres?.length && igdbId(game.id) === undefined))
            return [];
        const tags = describe(game);
        const signals = taste.map(review => ({ review, ...similarity(tags, review.tags) }))
            .filter(match => match.value > 0 && match.review.liking !== 0);
        const positives = signals.filter(match => match.review.liking > 0)
            .sort((a, b) => b.review.liking * b.value - a.review.liking * a.value ||
            a.review.game.id.localeCompare(b.review.game.id));
        const best = positives[0];
        const positive = positives.slice(0, 3).reduce((sum, match, i) => sum + match.value * match.review.liking * [0.74, 0.18, 0.08][i], 0);
        const negatives = signals.filter(match => match.review.liking < 0)
            .map(match => -match.value * match.review.liking).sort((a, b) => b - a).slice(0, 4);
        const negative = negatives.reduce((sum, weight) => sum + weight, 0) / (negatives.length + 5);
        const fit = best ? best.value * Math.sqrt(best.review.liking) : 0;
        const count = ratingCount(game);
        const popularity = count === undefined ? 0 : clamp(Math.log10(1 + count) / 3.8) - 0.5;
        const posts = ratings.get(title) ?? ratings.get(game.id);
        const scores = posts ? [...posts.values()].map(post => post.score) : [];
        // Scores from fewer than two independent players contribute no community signal.
        const quality = scores.length < 2 ? 0 : clamp((mean(scores) - 75) / 25, -1, 1) *
            scores.length / (scores.length + 8);
        const value = 0.4 * (positive - negative) + 0.3 * fit +
            0.2 * (mix[0] < 0.5 ? 0.65 : 1) * popularity + 0.1 * quality;
        const reason = best && best.review.score >= 85 && best.distinguishing > 0 && best.value >= 0.48
            ? 'Because you enjoyed ' + best.review.game.name
            : positives.filter(match => match.review.score >= 80 && match.value >= 0.25).length >= 2
                ? "Similar to games you've rated highly" : undefined;
        return [{ game, tags, value, reason, tier: popularityTier(game), similarityPenalty: 0 }];
    }).sort((a, b) => b.value - a.value || a.game.name.localeCompare(b.game.name) ||
        a.game.id.localeCompare(b.game.id));
    const selected = [];
    const usedIds = new Set();
    while (selected.length < limit && candidates.length) {
        const priority = (candidate) => {
            const { value, tier, tags } = candidate;
            const deficit = tier === undefined ? -0.14 :
                clamp((selected.length + 1) * mix[tier] - counts[tier], -1, 2);
            return value + 0.13 * deficit - 0.11 * repeats(franchises, tags.franchise) -
                0.065 * repeats(developers, tags.developers) - 0.027 * repeats(genres, tags.tags[0]) -
                0.05 * candidate.similarityPenalty;
        };
        let best = 0;
        let highest = -Infinity;
        for (const [i, candidate] of candidates.entries()) {
            const value = priority(candidate);
            if (value > highest) {
                highest = value;
                best = i;
            }
        }
        const [candidate] = candidates.splice(best, 1);
        if (usedIds.has(candidate.game.id))
            continue;
        usedIds.add(candidate.game.id);
        selected.push(candidate);
        for (const remaining of candidates) {
            const similarityPenalty = clamp((similarity(candidate.tags, remaining.tags).value - 0.75) * 4);
            remaining.similarityPenalty = Math.max(remaining.similarityPenalty, similarityPenalty);
        }
        if (candidate.tier !== undefined)
            counts[candidate.tier]++;
        increment(franchises, candidate.tags.franchise);
        increment(developers, candidate.tags.developers);
        increment(genres, candidate.tags.tags[0]);
    }
    return selected.map(({ game, reason }) => ({ game, reason }));
}
