import { groups } from '../domain/scoring.js';
function newDraft(profileWeights) {
    return {
        reviewLayout: null,
        ppNewFlow: true,
        quickBonus: 0,
        collapsed: [false, false, false],
        detailDefault: false,
        id: null,
        name: '',
        overall: null,
        deep: false,
        weights: [...profileWeights],
        direct: [null, null, null],
        expanded: [false, false, false],
        details: groups.map(() => Array(6).fill(null)),
        awards: {},
        cursor: [0, 0, 0],
        note: '',
        containsSpoilers: false,
    };
}
export const reviewSession = {
    profileWeights: [2, 2, 2],
    d: newDraft([2, 2, 2]),
    stage: 'select',
    g: 0,
    settings: false,
    warning: false,
    notice: '',
    busy: false,
};
export const blank = () => newDraft(reviewSession.profileWeights);
export const key = () => reviewSession.stage === 'overall'
    ? 'o'
    : detailView()
        ? `d${reviewSession.g}:${reviewSession.d.cursor[reviewSession.g]}`
        : `g${reviewSession.g}`;
export function detailView(i = reviewSession.g) {
    return reviewSession.d.expanded[i] && !reviewSession.d.collapsed?.[i];
}
export function openDetail() {
    reviewSession.d.collapsed ??= [false, false, false];
    reviewSession.d.collapsed[reviewSession.g] = false;
    reviewSession.d.expanded[reviewSession.g] = true;
    reviewSession.d.detailDefault = true;
}
export function collapseDetail() {
    reviewSession.d.collapsed ??= [false, false, false];
    reviewSession.d.collapsed[reviewSession.g] = true;
}
export function visitGroup(i) {
    reviewSession.g = i;
    reviewSession.d.collapsed ??= [false, false, false];
    if (reviewSession.d.detailDefault &&
        !reviewSession.d.expanded[i] &&
        reviewSession.d.direct[i] === null &&
        !reviewSession.d.collapsed[i])
        reviewSession.d.expanded[i] = true;
}
export function groupReady(i) {
    return reviewSession.d.expanded[i]
        ? reviewSession.d.details[i].every((v) => v !== null)
        : reviewSession.d.direct[i] !== null;
}
export function set(k, v) {
    if (k === 'o')
        reviewSession.d.overall = v;
    else if (k[0] === 'g')
        reviewSession.d.direct[+k[1]] = v;
    else {
        let [i, j] = k.slice(1).split(':').map(Number);
        reviewSession.d.details[i][j] = v;
    }
    if (v !== 5)
        delete reviewSession.d.awards[k];
}
