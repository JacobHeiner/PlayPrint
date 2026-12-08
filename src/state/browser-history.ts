export interface BrowserRouteEntry {
  identity: string;
  data: Record<string, unknown>;
  scroll: number;
  overlays: string[];
  id: string;
}

interface HistoryEnvelope {
  __playPrintHistory: true;
  entry: BrowserRouteEntry;
}

interface HistoryPort {
  state: unknown;
  pushState(data: unknown, unused: string, url?: string | URL | null): void;
  replaceState(data: unknown, unused: string, url?: string | URL | null): void;
  go(delta?: number): void;
}

interface HistoryCoordinatorOptions {
  history: HistoryPort;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  onPop(entry: BrowserRouteEntry): void;
  getScroll(): number;
  getUrl(): string;
}

const storageKey = 'playprint.browserHistory.v1';
const isEnvelope = (value: unknown): value is HistoryEnvelope =>
  !!value && typeof value === 'object' && (value as HistoryEnvelope).__playPrintHistory === true;

export function createBrowserHistoryCoordinator(options: HistoryCoordinatorOptions) {
  let entries: BrowserRouteEntry[] = [];
  let current = -1;
  let started = false;
  let suppressSync = false;
  let pendingPop = false;

  function persist() {
    try {
      options.storage.setItem(storageKey, JSON.stringify(entries));
    } catch {
      // History still works for this page when session storage is unavailable.
    }
  }

  function stateEntry(): BrowserRouteEntry | null {
    const state = options.history.state;
    if (!isEnvelope(state)) return null;
    return state.entry;
  }

  function begin(entry: Omit<BrowserRouteEntry, 'id'>) {
    const next = { ...entry, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}` };
    entries = [next];
    current = 0;
    options.history.replaceState({ __playPrintHistory: true, entry: next } satisfies HistoryEnvelope, '', options.getUrl());
    persist();
  }

  function start(entry: Omit<BrowserRouteEntry, 'id'>) {
    if (started) return;
    started = true;
    let stored: BrowserRouteEntry[] = [];
    try {
      const parsed = JSON.parse(options.storage.getItem(storageKey) || '[]');
      if (Array.isArray(parsed)) stored = parsed.filter((item) => item && typeof item.id === 'string');
    } catch {
      stored = [];
    }
    const active = stateEntry();
    let index = active ? stored.findIndex((item) => item.id === active.id) : -1;
    if (active) {
      entries = stored;
      if (index < 0) {
        entries = [active];
        index = 0;
      }
      current = index;
      const restored = active.overlays.length
        ? { ...active, identity: active.identity.replace(/\|overlay:.*$/, ''), overlays: [] }
        : active;
      entries[index] = restored;
      options.history.replaceState({ __playPrintHistory: true, entry: restored } satisfies HistoryEnvelope, '', options.getUrl());
      persist();
      suppressSync = true;
      try {
        options.onPop(restored);
      } finally {
        suppressSync = false;
      }
    } else begin(entry);
  }

  function sync(next: Omit<BrowserRouteEntry, 'id'>, push = false) {
    if (!started || suppressSync || pendingPop) return;
    const active = stateEntry();
    if (active && active.identity === next.identity &&
        JSON.stringify(active.overlays) === JSON.stringify(next.overlays)) {
      const scroll = options.getScroll();
      // Cosmetic DOM updates (covers, counts and gesture feedback) are not
      // browser navigation. WebKit rate-limits redundant History API writes.
      if (active.scroll === scroll && JSON.stringify(active.data) === JSON.stringify(next.data)) return;
      const updated = { ...active, data: next.data, scroll };
      if (current >= 0) entries[current] = updated;
      options.history.replaceState({ __playPrintHistory: true, entry: updated } satisfies HistoryEnvelope, '', options.getUrl());
      persist();
      return;
    }
    if (active?.identity === 'onboarding') {
      replaceCurrent(next);
      return;
    }
    const priorIndex = entries.slice(0, current).map((item) => item.identity + '|' + item.overlays.join('/')).lastIndexOf(
      next.identity + '|' + next.overlays.join('/'),
    );
    if (!push && priorIndex >= 0) {
      const delta = priorIndex - current;
      if (delta) {
        pendingPop = true;
        options.history.go(delta);
      }
      return;
    }
    const updated = { ...next, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}` };
    entries = entries.slice(0, current + 1);
    entries.push(updated);
    current = entries.length - 1;
    options.history.pushState({ __playPrintHistory: true, entry: updated } satisfies HistoryEnvelope, '', options.getUrl());
    persist();
  }

  function updateScroll() {
    const active = stateEntry();
    if (!active || current < 0) return;
    const scroll = options.getScroll();
    if (active.scroll === scroll) return;
    const updated = { ...active, scroll };
    entries[current] = updated;
    options.history.replaceState({ __playPrintHistory: true, entry: updated } satisfies HistoryEnvelope, '', options.getUrl());
    persist();
  }

  function replaceCurrent(entry: Omit<BrowserRouteEntry, 'id'>) {
    const active = stateEntry();
    if (!active) return;
    const updated = { ...entry, id: active.id };
    if (current >= 0) entries[current] = updated;
    options.history.replaceState({ __playPrintHistory: true, entry: updated } satisfies HistoryEnvelope, '', options.getUrl());
    persist();
  }

  function pop(state: unknown) {
    pendingPop = false;
    if (!isEnvelope(state)) return;
    const index = entries.findIndex((item) => item.id === state.entry.id);
    if (index < 0) return;
    current = index;
    entries[index] = state.entry;
    persist();
    suppressSync = true;
    try {
      options.onPop(state.entry);
    } finally {
      suppressSync = false;
    }
  }

  function back() {
    if (!started || current <= 0 || !stateEntry() || pendingPop) return false;
    pendingPop = true;
    options.history.go(-1);
    return true;
  }

  return {
    start,
    sync,
    updateScroll,
    replaceCurrent,
    pop,
    back,
    get started() { return started; },
    get currentEntry() { return stateEntry(); },
  };
}
