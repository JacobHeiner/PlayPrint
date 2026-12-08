import type { ActivityPost } from './models.js';
import { isPostedHoursTenths, statusOffersPlayedHours, validHoursTimestamp } from './playtime.js';

export const minimumReportedPlaytimePlayers = 5;
export type PublicPlaytimeReport = {
  authorId: string; section: 'reviews' | 'activity'; id: string; updatedAt: number; tenths: number | null;
};

const newer = (a: PublicPlaytimeReport, b: PublicPlaytimeReport) =>
  a.updatedAt > b.updatedAt || (a.updatedAt === b.updatedAt && a.id > b.id);

export function publicPlaytimeReports(rows: readonly ActivityPost[], exactEdition: string,
  resolveEdition: (gameId: string, name?: string) => string, now = Date.now()) {
  // Keep independent latest candidates for each audience. The caller validates who can view each.
  const latest = new Map<string, PublicPlaytimeReport>();
  for (const row of rows) {
    if (!row.authorId || !row.postId || row.local || resolveEdition(row.gameId, row.name) !== exactEdition) continue;
    const section = row.type === 'review' ? 'reviews' :
      row.type === 'status' && statusOffersPlayedHours(row.action) ? 'activity' : undefined;
    if (!section) continue;
    const tenths = section === 'reviews' ? row.reviewHoursTenths : row.statusHoursTenths;
    const updatedAt = section === 'reviews' ? row.reviewHoursUpdatedAt : row.statusHoursUpdatedAt;
    if (!(tenths === null || isPostedHoursTenths(tenths)) || !validHoursTimestamp(updatedAt, now)) continue;
    const report: PublicPlaytimeReport = { authorId: row.authorId, section, id: row.postId, updatedAt, tenths };
    const key = JSON.stringify([report.authorId, section]);
    const before = latest.get(key);
    if (!before || newer(report, before)) latest.set(key, report);
  }
  return [...latest.values()];
}

export function averageReportedPlaytime(authorizedPublicReports: readonly PublicPlaytimeReport[]) {
  const players = new Map<string, PublicPlaytimeReport>();
  for (const row of authorizedPublicReports) {
    const before = players.get(row.authorId);
    if (!before || newer(row, before)) players.set(row.authorId, row);
  }
  let tenths = 0, count = 0;
  for (const { tenths: hours } of players.values()) {
    if (!isPostedHoursTenths(hours)) continue;
    tenths += hours;
    count++;
  }
  return count >= minimumReportedPlaytimePlayers ? { hours: tenths / count / 10, count } : undefined;
}
