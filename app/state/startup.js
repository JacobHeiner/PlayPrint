export function startupDeadline(task, timeoutMs, parent) {
    return new Promise(resolve => {
        if (parent?.aborted) {
            resolve({ state: 'cancelled' });
            return;
        }
        const controller = new AbortController();
        let done = false;
        const finish = (result, abort = false) => {
            if (done)
                return;
            done = true;
            clearTimeout(timer);
            parent?.removeEventListener('abort', cancel);
            if (abort)
                controller.abort();
            resolve(result);
        };
        const cancel = () => finish({ state: 'cancelled' }, true);
        const timer = setTimeout(() => finish({ state: 'timeout' }, true), timeoutMs);
        parent?.addEventListener('abort', cancel, { once: true });
        void Promise.resolve().then(() => {
            if (controller.signal.aborted)
                return;
            return task(controller.signal);
        }).then(value => finish({ state: 'ready', value: value }), error => finish({ state: 'failed', error }));
    });
}
