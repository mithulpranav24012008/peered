import { useCallback, useMemo, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";

/**
 * Work in progress, kept while the tab is open. Next.js keeps only the last three pages alive, so a note being
 * written or a half-made test was gone after opening three others. The value lives here, not in the page, so what
 * finishes while the page is away (a kit, a recording, a save) is there on return too. It is in this tab's memory
 * only, and is emptied when a teacher signs in or out.
 */
const kept = new Map<string, unknown>();
const listeners = new Set<() => void>();
/** Goes up when the work is emptied, so a reply that belongs to the teacher before is not written. */
let era = 0;

const changed = () => listeners.forEach((f) => f());
const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));

export function forgetWork() {
  kept.clear();
  era++;
  changed();
}

/** useState whose value outlives the page. On the server, and until the page is live, it is `initial`. */
export function useKept<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const first = useMemo(() => (typeof initial === "function" ? (initial as () => T)() : initial), [key]);
  const now = useCallback(() => (kept.has(key) ? (kept.get(key) as T) : first), [key, first]);
  const value = useSyncExternalStore(subscribe, now, () => first);
  const mine = useSyncExternalStore(subscribe, () => era, () => 0);
  const set = useCallback(
    (next: SetStateAction<T>) => {
      if (mine !== era) return;
      const to = typeof next === "function" ? (next as (v: T) => T)(now()) : next;
      if (Object.is(to, now())) return;
      kept.set(key, to);
      changed();
    },
    [key, now, mine],
  );
  return [value, set];
}
