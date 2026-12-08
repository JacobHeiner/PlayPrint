export const maxPlayHours = 9999;
export function enteredPlayHours(raw) {
    const value = raw.trim();
    if (!value)
        return { valid: true };
    if (!/^\d{1,4}(?:\.\d)?$/.test(value))
        return { valid: false };
    const hours = Number(value);
    return hours > 0 && hours <= maxPlayHours ? { valid: true, hours } : { valid: false };
}
export function validPlayHours(value) {
    return typeof value === 'number' && Number.isFinite(value) &&
        value > 0 && value <= maxPlayHours && Number.isInteger(value * 10);
}
/** Reported total and completion snapshot are independent. An empty update does not erase another record. */
export function newestPlayHours(records) {
    return [...records].filter(row => Number.isFinite(row.time) && validPlayHours(row.hours))
        .sort((a, b) => b.time - a.time)[0]?.hours;
}
export function isPostedHoursTenths(value) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= maxPlayHours * 10;
}
export function postedHoursIntent(hours, prior, intentional) {
    if (!intentional)
        return prior;
    if (validPlayHours(hours))
        return Math.round(hours * 10);
    return prior === undefined ? undefined : null;
}
export function validHoursTimestamp(value, now = Date.now()) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= now + 300000;
}
export function publishedHoursField(key, timestampKey, value, timestamp, available) {
    return available && (value === null || isPostedHoursTenths(value)) && validHoursTimestamp(timestamp) ?
        { [key]: value, [timestampKey]: timestamp } : {};
}
export function statusOffersPlayedHours(status) {
    return status === 'Completed' || status === 'Dropped';
}
