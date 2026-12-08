export const maxPlayHours = 9999;

export function enteredPlayHours(raw: string): { valid: true; hours?: number } | { valid: false } {
  const value = raw.trim();
  if (!value) return { valid: true };
  if (!/^\d{1,4}(?:\.\d)?$/.test(value)) return { valid: false };
  const hours = Number(value);
  return hours > 0 && hours <= maxPlayHours ? { valid: true, hours } : { valid: false };
}

export function validPlayHours(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) &&
    value > 0 && value <= maxPlayHours && Number.isInteger(value * 10);
}

type TimedHours = { time: number; hours: unknown };

/** Reported total and completion snapshot are independent. An empty update does not erase another record. */
export function newestPlayHours(records: readonly TimedHours[]) {
  return [...records].filter(row => Number.isFinite(row.time) && validPlayHours(row.hours))
    .sort((a,b) => b.time - a.time)[0]?.hours as number | undefined;
}

export function isPostedHoursTenths(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= maxPlayHours * 10;
}

export function postedHoursIntent(hours: number | undefined, prior: number | null | undefined, intentional: boolean) {
  if (!intentional) return prior;
  if (validPlayHours(hours)) return Math.round(hours * 10);
  return prior === undefined ? undefined : null;
}

export function validHoursTimestamp(value: unknown, now = Date.now()): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= now + 300000;
}

export function publishedHoursField<K extends string, T extends string>(key: K, timestampKey: T, value: unknown,
  timestamp: unknown, available: boolean): Partial<Record<K, number | null> & Record<T, number>> {
  return available && (value === null || isPostedHoursTenths(value)) && validHoursTimestamp(timestamp) ?
    { [key]: value, [timestampKey]: timestamp } as Partial<Record<K, number | null> & Record<T, number>> : {};
}

export function statusOffersPlayedHours(status: string | undefined) {
  return status === 'Completed' || status === 'Dropped';
}
