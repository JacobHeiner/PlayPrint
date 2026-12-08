import { newestPlayHours, validPlayHours } from './playtime.js';
/** Only stable, verified identities are comparable. Do not borrow from a same-title edition. */
export function suggestedReviewPlayHours(draft, reviews, activity, identify) {
    if (!draft.gameId)
        return;
    const edition = identify(draft.gameId, draft.name);
    const matches = (row) => !!row.gameId && identify(row.gameId, row.name) === edition;
    return newestPlayHours([
        ...reviews.filter(matches).map(row => ({ hours: row.reportedHours, time: row.reportedHoursAt ?? row.saved })),
        ...activity.filter(matches).map(row => ({
            hours: row.statusHours,
            time: row.postedStatusHoursAt ?? row.time,
        })),
    ]);
}
/** A blank after explicit input stays blank if a draft is restored. A saved review never borrows another review's hours. */
export function reviewHoursValue(draft, existing, suggested) {
    if (validPlayHours(draft.reportedHours))
        return draft.reportedHours;
    return !existing && draft.reportedHoursAt === undefined && validPlayHours(suggested) ? suggested : '';
}
export function setReviewPlayHours(draft, hours, previous, now = Date.now(), explicitInput = false) {
    if (validPlayHours(hours))
        draft.reportedHours = hours;
    else
        delete draft.reportedHours;
    if (previous && previous.reportedHours === draft.reportedHours) {
        if (previous.reportedHoursAt === undefined)
            delete draft.reportedHoursAt;
        else
            draft.reportedHoursAt = previous.reportedHoursAt;
    }
    else if (draft.reportedHours !== undefined || previous?.reportedHours !== undefined ||
        explicitInput || draft.reportedHoursAt !== undefined) {
        draft.reportedHoursAt = now;
    }
}
/**
 * Only an explicit new submission, hours change or deliberate re-entry can
 * report hours to the review audience. Unrelated edits never promote older
 * private hours or bump the report's publication timestamp.
 */
export function commitReviewPlayHours(draft, hours, previous, now = Date.now(), explicitInput = false) {
    setReviewPlayHours(draft, hours, previous, now);
    const valid = validPlayHours(hours);
    if (valid && (!previous || previous.reportedHours !== hours || explicitInput)) {
        draft.reportedHoursAt = now;
        draft.postedReviewHoursTenths = Math.round(hours * 10);
        draft.postedReviewHoursAt = now;
        return;
    }
    if (!valid && typeof previous?.postedReviewHoursTenths === 'number') {
        draft.postedReviewHoursTenths = null;
        draft.postedReviewHoursAt = now;
        return;
    }
    // Do not infer intent from the private total or from unsaved draft metadata.
    if (previous?.postedReviewHoursTenths === undefined)
        delete draft.postedReviewHoursTenths;
    else
        draft.postedReviewHoursTenths = previous.postedReviewHoursTenths;
    if (previous?.postedReviewHoursAt === undefined)
        delete draft.postedReviewHoursAt;
    else
        draft.postedReviewHoursAt = previous.postedReviewHoursAt;
}
/** Keep authoritative review identity, original date and score when only play metadata changed. */
export function isReviewPlayMetadataOnlyEdit(draft, previous) {
    if (!previous || (previous.reportedHours === draft.reportedHours && previous.postedReviewHoursTenths === draft.postedReviewHoursTenths &&
        previous.postedReviewHoursAt === draft.postedReviewHoursAt && (previous.platform ?? null) === (draft.platform ?? null)))
        return false;
    const ignored = new Set(['reportedHours', 'reportedHoursAt', 'postedReviewHoursTenths', 'postedReviewHoursAt', 'platform']);
    const stable = (review) => JSON.stringify(Object.fromEntries(Object.entries(review).filter(([key]) => !ignored.has(key)).sort(([a], [b]) => a.localeCompare(b))));
    return stable(previous) === stable(draft);
}
