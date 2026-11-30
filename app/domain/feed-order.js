export const reviewWeek = 7 * 24 * 60 * 60 * 1000;
export function newest(a, b) {
    return b.time - a.time || (a.postId < b.postId ? 1 : a.postId === b.postId ? 0 : -1);
}
export function friendsOrder(rows, own = [], more = false) {
    const authors = new Set();
    const latest = [];
    const older = [];
    for (const row of [...rows].sort(newest)) {
        const author = row.authorId;
        (authors.has(author) ? older : latest).push(row);
        authors.add(author);
    }
    const last = older.at(-1);
    const visibleOwn = more ? own.filter(row => last && newest(row, last) <= 0) : own;
    return { latest, older: [...older, ...visibleOwn].sort(newest) };
}
export function popularOrder(cutoff) {
    return (a, b) => Number(b.time >= cutoff) - Number(a.time >= cutoff) ||
        (b.feedLikes ?? 0) - (a.feedLikes ?? 0) || newest(a, b);
}
