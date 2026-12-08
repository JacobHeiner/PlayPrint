// Coalesce overlapping reads only. Never retain settled data (including
// permission results), and allow a fresh read after either outcome.
export function coalesceRead<T>(pending: Map<string, Promise<T>>, key: string, read: () => Promise<T>): Promise<T> {
  const existing = pending.get(key);
  if (existing) return existing;
  const request = Promise.resolve().then(read).finally(() => {
    if (pending.get(key) === request) pending.delete(key);
  });
  pending.set(key, request);
  return request;
}
