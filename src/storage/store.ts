/** The part of localStorage the game uses. Any call may throw: blocked, full or missing. */
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function readJson(store: Store, key: string): unknown {
  try {
    const text = store.getItem(key);
    return text === null ? null : JSON.parse(text);
  } catch {
    return null;
  }
}

/** Returns whether the value was saved. The game carries on either way. */
export function writeJson(store: Store, key: string, value: unknown): boolean {
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(store: Store, key: string): void {
  try {
    store.removeItem(key);
  } catch {
    // Nothing to do: storage is blocked, so nothing was saved.
  }
}

/**
 * Keeps a value in memory when the real store refuses it, so scores and settings
 * last until the page closes even if storage is full or blocked.
 */
export function withMemory(open: () => Store): Store {
  const memory = new Map<string, string>();
  return {
    getItem(key) {
      const kept = memory.get(key);
      if (kept !== undefined) return kept;
      try {
        return open().getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        open().setItem(key, value);
        memory.delete(key);
      } catch {
        memory.set(key, value);
      }
    },
    removeItem(key) {
      memory.delete(key);
      try {
        open().removeItem(key);
      } catch {
        // Storage is blocked, so there is nothing to remove.
      }
    },
  };
}

export const browserStore = (): Store => withMemory(() => window.localStorage);
