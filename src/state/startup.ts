// Keep a startup deadline separate from retryable background requests. A deadline
// aborts the caller's staged work before the app can reveal an incomplete account.
export type StartupResult<T> =
  | { state: 'ready'; value: T }
  | { state: 'failed'; error: unknown }
  | { state: 'timeout' }
  | { state: 'cancelled' };

export function startupDeadline<T>(
  task: (signal: AbortSignal) => Promise<T>, timeoutMs: number, parent?: AbortSignal,
): Promise<StartupResult<T>> {
  return new Promise(resolve => {
    if (parent?.aborted) { resolve({ state: 'cancelled' }); return; }
    const controller = new AbortController();
    let done = false;
    const finish = (result: StartupResult<T>, abort = false) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      parent?.removeEventListener('abort', cancel);
      if (abort) controller.abort();
      resolve(result);
    };
    const cancel = () => finish({ state: 'cancelled' }, true);
    const timer = setTimeout(() => finish({ state: 'timeout' }, true), timeoutMs);
    parent?.addEventListener('abort', cancel, { once: true });
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      return task(controller.signal);
    }).then(
      value => finish({ state: 'ready', value: value as T }),
      error => finish({ state: 'failed', error }),
    );
  });
}
