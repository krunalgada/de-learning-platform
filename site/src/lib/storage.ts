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

export function createStore(backend?: Storage | null): Store {
  const memory = new Map<string, string>();
  const listeners = new Map<string, Set<(value: unknown) => void>>();
  const persistent = usable(backend) ? backend : null;

  // Keys removed in this session whose backend removal may have failed.
  const removed = new Set<string>();

  // Memory wins (it always holds the latest write); the backend hydrates on a miss.
  const read = (k: string): string | null => {
    if (removed.has(k)) return null;
    const cached = memory.get(k);
    if (cached !== undefined) return cached;
    if (persistent) {
      try {
        return persistent.getItem(k);
      } catch {
        /* nothing more to try */
      }
    }
    return null;
  };

  const write = (k: string, v: string): void => {
    memory.set(k, v);
    removed.delete(k);
    if (persistent) {
      try {
        persistent.setItem(k, v);
      } catch {
        /* memory copy keeps the value */
      }
    }
  };

  const notify = (key: string, value: unknown): void => {
    listeners.get(key)?.forEach((cb) => cb(value));
  };

  return {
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
      memory.delete(PREFIX + key);
      removed.add(PREFIX + key);
      if (persistent) {
        try {
          persistent.removeItem(PREFIX + key);
        } catch {
          /* ignore */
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
}

function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export const store: Store = createStore(browserStorage());
