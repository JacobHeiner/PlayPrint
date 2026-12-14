import { reviewWeek } from './feed-order.js';
export function priorHomeVisit(value, now) {
    return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= now ? value : null;
}
export function homeActivityCutoff(now, previousVisit) {
    return Math.min(now - reviewWeek, priorHomeVisit(previousVisit, now) ?? Infinity);
}
