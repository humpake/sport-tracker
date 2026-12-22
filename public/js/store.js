import { cleanState } from "./core/backup.js";
import { emptyState } from "./core/model.js";

const KEY = "sport-tracker";

/**
 * Keeps everything in one entry of the given storage (localStorage on the web).
 * An Android wrapper can pass any object with getItem and setItem instead.
 */
export function createStore(storage) {
  const listeners = new Set();
  let damaged = false;

  function read() {
    const raw = storage.getItem(KEY);
    if (raw === null) return emptyState();
    try {
      return cleanState(JSON.parse(raw));
    } catch {
      // Never throw entries away: keep what was there under another name.
      if (storage.getItem(`${KEY}-damaged`) === null) storage.setItem(`${KEY}-damaged`, raw);
      damaged = true;
      return emptyState();
    }
  }

  let state = read();
  const notify = () => listeners.forEach((fn) => fn());

  return {
    get state() { return state; },
    get damaged() { return damaged; },
    /** Applies a change to the latest saved data. Throws if it can't be saved. */
    update(change) {
      const next = read();
      const result = change(next) ?? next;
      storage.setItem(KEY, JSON.stringify(result));
      state = result;
      notify();
    },
    /** Picks up changes made in another tab. */
    refresh() {
      state = read();
      notify();
    },
    subscribe(fn) { listeners.add(fn); },
    isOwnKey: (key) => key === KEY || key === null,
  };
}
