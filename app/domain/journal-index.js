// A render-local projection. Never retain notes or activity between accounts.
export function summarizeJournals(manual, activity) {
    const summaries = new Map();
    const irregular = new Set();
    for (const source of [manual, activity])
        for (const row of source) {
            if (!Number.isFinite(row.time))
                irregular.add(row.gameId);
            const current = summaries.get(row.gameId);
            if (!current)
                summaries.set(row.gameId, { gameId: row.gameId, count: 1, latest: row.time });
            else {
                current.count++;
                if (row.time > current.latest)
                    current.latest = row.time;
            }
        }
    if (irregular.size) {
        // Preserve the legacy stable sort for historic entries without valid dates.
        const entries = new Map();
        for (const source of [manual, activity])
            for (const row of source) {
                if (!irregular.has(row.gameId))
                    continue;
                const group = entries.get(row.gameId) ?? [];
                group.push(row);
                entries.set(row.gameId, group);
            }
        for (const [id, group] of entries)
            summaries.get(id).latest = group.sort((a, b) => b.time - a.time)[0].time;
    }
    return [...summaries.values()].sort((a, b) => b.latest - a.latest);
}
