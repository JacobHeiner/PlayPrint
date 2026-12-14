import { reviewWeek } from './feed-order.js';

export function priorHomeVisit(value: unknown, now: number): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= now ? value : null;
}

export function homeActivityCutoff(now: number, previousVisit: number | null) {
  return Math.min(now - reviewWeek, priorHomeVisit(previousVisit, now) ?? Infinity);
}
