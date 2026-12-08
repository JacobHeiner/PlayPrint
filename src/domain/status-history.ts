import type { ActivityEvent } from './models.js';

/** Keep independent changes from two devices; tombstone filtering is required before this step. */
export function mergeActivityHistory(base: string | null, local: string | null, remote: string | null,
  identify: (row: ActivityEvent) => string) {
  const parse = (raw: string | null) => new Map((JSON.parse(raw ?? '[]') as ActivityEvent[]).map(row => [identify(row), row]));
  const b = parse(base), l = parse(local), r = parse(remote);
  const out: ActivityEvent[] = [];
  for (const id of new Set([...l.keys(), ...r.keys()])) {
    const left = l.get(id), right = r.get(id), prior = b.get(id);
    if (!left || !right) {
      // Legacy omissions alone are not deletions; synchronized stable tombstones remove them.
      out.push((left ?? right)!);
      continue;
    }
    if (JSON.stringify(left) === JSON.stringify(prior)) out.push(right);
    else if (JSON.stringify(right) === JSON.stringify(prior)) out.push(left);
    else if ((left.editedAt ?? left.time) !== (right.editedAt ?? right.time))
      out.push((left.editedAt ?? left.time) > (right.editedAt ?? right.time) ? left : right);
    else out.push(JSON.stringify(left) >= JSON.stringify(right) ? left : right);
  }
  return JSON.stringify(out.sort((a,b) => b.time - a.time || identify(a).localeCompare(identify(b))));
}
