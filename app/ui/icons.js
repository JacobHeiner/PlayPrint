import { groups, val as reviewRating } from '../domain/scoring.js';
import { reviewSession } from '../state/review-session.js';
import { esc } from './dom.js';
import { v623svg } from './tier-lists.js';
function val(key, review = reviewSession.d) {
    return reviewRating(key, review);
}
export function pp633Icon(n) {
    const p = {
        settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="8"/>',
        'balance-scale': '<path d="M12 3v18M7 21h10M4 7h16M2 15l3-8 3 8a3 3 0 0 1-6 0ZM16 15l3-8 3 8a3 3 0 0 1-6 0Z"/>',
        lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/>',
        joystick: '<circle cx="12" cy="5" r="3"/><path d="M12 8v8M4 16h16v5H4zM7 13h2"/>',
        swords: '<path d="m3 3 5 1 12 12-4 4L4 8zM21 3l-5 1-5 5M3 21l6-6M14 18l4-4M6 14l4 4"/>',
        map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16"/>',
        trend: '<path d="m3 18 7-7 4 4 7-9m-6 0h6v6"/>',
        users: '<circle cx="9" cy="7" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 4 5v2"/>',
        globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
        shapes: '<circle cx="6" cy="6" r="3"/><path d="m16 3 5 8H11zM4 14h7v7H4zM15 15h6v6h-6z"/>',
        repeat: '<path d="M4 7h15l-4-4m4 4-4 4M20 17H5l4 4m-4-4 4-4M4 7v5m16 0v5"/>',
        eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        palette: '<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4c-2-2 0-4 2-4h2c5 0 2-10-7-10z"/><path d="M7 9h.1M11 6h.1M16 7h.1M6 14h.1" stroke-width="3"/>',
        music: '<path d="M9 18V5l12-3v13M9 9l12-3"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="15" rx="3" ry="2"/>',
        headphones: '<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v8H5a2 2 0 0 1-2-2zM21 13h-4v8h2a2 2 0 0 0 2-2z"/>',
        gauge: '<path d="M4 19a10 10 0 1 1 16 0zM12 13l5-5"/><circle cx="12" cy="13" r="1"/>',
        grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M10 9v12"/>',
        share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 11 6-4m-6 6 6 4"/>',
        play: '<path d="m8 5 12 7-12 7z"/>',
        pause: '<path d="M9 5v14M15 5v14"/>',
        full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
        restart: '<path d="M3 12a9 9 0 1 1 3 6.7M3 12V5m0 7h7"/>',
    };
    if (n === 'book')
        return ppIcon('book');
    if (!p[n])
        return v623svg(n);
    return `<svg class="v623icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p[n]}</svg>`;
}
export function pp633Star(n) {
    return `<svg class="exceptional" viewBox="0 0 40 40" aria-label="Bonus awarded"><path fill="#efc44e" d="M20 1 26 13 39 15 29.5 25 32 38 20 31.5 8 38 10.5 25 1 15 14 13Z"/><text x="20" y="26" text-anchor="middle" fill="#111" font-size="19" font-weight="800">${esc(n)}</text></svg>`;
}
const paths = {
    Home: '<path d="M3 10 12 3l9 7v11h-6v-7H9v7H3z"/>',
    Browse: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
    Review: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>',
    Profile: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    Reviews: '<path d="m4 16 12-12 4 4L8 20H4zM14 6l4 4"/>',
    Rankings: '<path d="M7 3h10v8a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4M17 5h4v3a4 4 0 0 1-4 4M12 16v5M7 21h10"/>',
    Statistics: '<path d="M4 3v18h17M8 16v-5M13 16V6M18 16V9"/>',
    Playprint: '<path d="M4 13v-1a8 8 0 0 1 16 0v3M7 18v-6a5 5 0 0 1 10 0v7M10 21v-9a2 2 0 0 1 4 0v9"/>',
    Backlog: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    'Play Activity': '<path d="M7 7h10c3 0 5 9 3 11-2 2-5-3-6-3h-4c-1 0-4 5-6 3S4 7 7 7zM7 10v4M5 12h4M16 11h.1M18 13h.1"/>',
    Collections: '<path d="M3 5h7l2 3h9v12H3z"/>',
    Achievements: '<circle cx="12" cy="15" r="6"/><path d="m9 9-4-7h5l2 4 2-4h5l-4 7"/>',
    Settings: '<path d="M10 2h4l.7 3 2 .9 2.7-1.5 2 3.5-2.2 2.1v2.3l2.2 2.1-2 3.5-2.7-1.5-2 .9-.7 3h-4l-.7-3-2-.9-2.7 1.5-2-3.5 2.2-2.1V10L2.6 7.9l2-3.5 2.7 1.5 2-.9z"/><circle cx="12" cy="11.5" r="3"/>',
    Back: '<path d="m12 5-7 7 7 7M5 12h15"/>',
};
export const ico = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[n]}</svg>`;
export function pp64icons() {
    return [
        'M4 20V10a8 8 0 0 1 16 0v10l-4-3-4 3-4-3z M9 10h.1 M15 10h.1',
        'M4 4l16 16M20 4L4 20M3 8l5-5M16 21l5-5',
        'M12 3l8 3v7q0 5-8 8-8-3-8-8V6z',
        'M7 7h10q4 0 5 9l-3 3-5-4h-4l-5 4-3-3q1-9 5-9z M6 11h5M8.5 8.5v5M17 11h.1M19 13h.1',
        'M5 7h14v13H5z M12 3v4M9 12h.1M15 12h.1M9 16h6',
        'M8 16L5 19l1-6 9-9 5-1-1 5-9 9z M12 12l-3-3M15 7h.1',
        'M3 6l5 5 4-7 4 7 5-5-2 13H5z',
        'M12 3q2 6 6 9 5 9-6 9-10 0-6-9l3-4 1 6z',
        'M19 16A9 9 0 0 1 8 4a9 9 0 1 0 11 12z',
        'M3 9l5-5h8l5 5-9 12z M3 9h18M8 4l4 17 4-17',
        'M4 4l5 4h6l5-4v12q-8 10-16 0z M8 12h.1M16 12h.1M10 16h4',
        'M6 17a9 9 0 1 1 12 0v4H6z M8 11h.1M16 11h.1M12 14v2',
        'M5 19q-4-8 3-10 0-8 8-5 7 4 0 10l-3 5z M15 8h.1',
        'M13 2L4 14h7l-1 8 10-13h-7z',
        'M2 20L9 5l5 9 3-5 5 11z',
        'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M16 8l-3 5-5 3 3-5z',
        'M4 4h6q-2 6 2 6t2-6h6v6q-6-2-6 2t6 2v6h-6q2-6-2-6t-2 6H4z',
        'M3 12q7-10 15 0l4-5v10l-4-5Q10 22 3 12z M8 12h.1',
        'M12 4q0 7-6 10M12 4q5 4 6 10M6 14a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M18 14a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
        'M4 20l5-5M6 12l6 6M9 15L20 4l-1 6-7 7',
        'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M2 15Q0 7 12 5t10 4Q24 17 12 19T2 15z',
        'M4 8h13v8q0 5-6 5t-7-5z M17 9h3q4 5-3 6M7 3v2M12 3v2',
        'M12 3v18M9 5a3 3 0 1 0 6 0 3 3 0 0 0-6 0z M3 13q0 8 9 8t9-8M3 13l4 2M21 13l-4 2',
        'M3 17q6 0 7-8 5-7 9 0l3 2-4 2q-3 9-15 4z M16 9h.1',
    ];
}
export function pp64svg(path) {
    return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
export function ppIcon(n) {
    let paths = {
        list: '<circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/><path d="M9 6h12M9 12h12M9 18h12"/>',
        link: '<path d="M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2"/>',
        undo: '<path d="M9 14 4 9 9 4 M4 9 H14 A6 6 0 0 1 14 21 H11"/>',
        book: '<path d="M12 6v15M3 4h4a5 5 0 0 1 5 3 5 5 0 0 1 5-3h4v15h-4a5 5 0 0 0-5 2 5 5 0 0 0-5-2H3z"/>',
    };
    return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${n === 'redo' ? '<g transform="translate(24 0) scale(-1 1)">' + paths.undo + '</g>' : paths[n]}</svg>`;
}
export function ppMissingKeys() {
    if (!reviewSession.d.deep)
        return reviewSession.d.overall === null ? ['o'] : [];
    return groups.flatMap((q, i) => reviewSession.d.expanded[i]
        ? q.items.map((_, j) => `d${i}:${j}`).filter((k) => val(k) === null)
        : reviewSession.d.direct[i] === null
            ? [`g${i}`]
            : []);
}
export function pp645hex(c) {
    return /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#3478bb';
}
export function registerSocialIcons() {
    paths.Like = '<path d="M7 10v11H3V10zM7 10l5-8c3 0 3 3 2 7h5c2 0 2 2 1 4l-2 8H7"/>';
    paths.Comment = '<path d="M21 11a9 9 0 0 1-9 9H3l2-5a9 9 0 1 1 16-4z"/>';
    paths.Trash = '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7M14 10v7"/>';
    paths.Share =
        '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-4M9 14l6 4"/>';
}
export function commentIcon() {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.8 7.8 0 0 1-8 7.5 8.7 8.7 0 0 1-3.3-.6L4 20l1.4-4.1A7.1 7.1 0 0 1 4 11.5 7.8 7.8 0 0 1 12 4a7.8 7.8 0 0 1 8 7.5Z"/></svg>';
}
