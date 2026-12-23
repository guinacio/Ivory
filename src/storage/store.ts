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

/** localStorage, or memory when the browser blocks it. */
export function browserStore(): Store {
  try {
    const store = window.localStorage;
    store.getItem('ivory');
    return store;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => void memory.set(key, value),
      removeItem: (key) => void memory.delete(key),
    };
  }
}
