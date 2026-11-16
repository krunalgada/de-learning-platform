/** Single gateway for all browser state. Keys are prefixed with `delp:`. */
const PREFIX = 'delp:';

export interface Store {
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
  subscribe(key: string, cb: (value: unknown) => void): () => void;
}

function usable(backend: Storage | null | undefined): backend is Storage {
  if (!backend) return false;
  try {
    backend.setItem(PREFIX + '__probe', '1');
    backend.removeItem(PREFIX + '__probe');
    return true;
  } catch {
    return false;
  }
}

export function createStore(
  backend?: Storage | null,
  events?: Pick<EventTarget, 'addEventListener'> | null,
): Store {
  const memory = new Map<string, string>();
  const listeners = new Map<string, Set<(value: unknown) => void>>();
  const persistent = usable(backend) ? backend : null;

  // Keys whose LAST backend write/remove threw: for these, memory is the truth
  // (a missing memory entry means "removed"). Cleared by the next successful one.
  const failed = new Set<string>();

  // The backend is the truth whenever it works, so other tabs' writes are seen.
  const read = (k: string): string | null => {
    if (!failed.has(k) && persistent) {
      try {
        return persistent.getItem(k);
      } catch {
        /* fall back to memory */
      }
    }
    return memory.get(k) ?? null;
  };

  const write = (k: string, v: string): void => {
    memory.set(k, v);
    if (!persistent) return;
    try {
      persistent.setItem(k, v);
      failed.delete(k);
    } catch {
      failed.add(k);
    }
  };

  const notify = (key: string, value: unknown): void => {
    listeners.get(key)?.forEach((cb) => {
      try {
        cb(value);
      } catch {
        /* one broken subscriber must not stop the others */
      }
    });
  };

  const parse = (raw: string | null): unknown => {
    if (raw === null) return undefined;
    try {
      return JSON.parse(raw);
    } catch {
      return undefined;
    }
  };

  const store: Store = {
    get<T>(key: string, fallback: T): T {
      const raw = read(PREFIX + key);
      if (raw === null) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    set<T>(key: string, value: T): void {
      write(PREFIX + key, JSON.stringify(value));
      notify(key, value);
    },
    remove(key: string): void {
      const k = PREFIX + key;
      memory.delete(k);
      if (persistent) {
        try {
          persistent.removeItem(k);
          failed.delete(k);
        } catch {
          failed.add(k);
        }
      }
      notify(key, undefined);
    },
    subscribe(key, cb) {
      let set = listeners.get(key);
      if (!set) listeners.set(key, (set = new Set()));
      set.add(cb);
      return () => {
        set!.delete(cb);
      };
    },
  };

  // Another tab changed storage: tell our subscribers so the page re-renders.
  events?.addEventListener('storage', (e) => {
    const key = (e as Event & { key?: string | null }).key;
    if (key == null) {
      // storage.clear(): refresh everything we know about
      for (const k of listeners.keys()) notify(k, parse(read(PREFIX + k)));
    } else if (key.startsWith(PREFIX) && key !== PREFIX + '__probe') {
      const k = key.slice(PREFIX.length);
      notify(k, parse(read(key)));
    }
  });

  return store;
}

function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export const store: Store = createStore(
  browserStorage(),
  typeof window !== 'undefined' ? window : null,
);
