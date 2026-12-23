import { useCallback, useSyncExternalStore } from "react";
import type { PublicEvent } from "../utils/publicEvents";

/**
 * Saved ("liked") events live on this device, per signed-in user. A snapshot of
 * each event is kept so the list renders even before the catalog loads.
 */
const PREFIX = "randevu_saved_v1";
const keyFor = (userId?: string) => `${PREFIX}:${userId || "anon"}`;
const MAX_SAVED = 100;

const listeners = new Set<() => void>();
const cache = new Map<string, PublicEvent[]>();

function read(userId?: string): PublicEvent[] {
  const key = keyFor(userId);
  const hit = cache.get(key);
  if (hit) return hit;
  let list: PublicEvent[] = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(parsed)) list = parsed.filter((e) => e && typeof e.id === "string");
  } catch {
    /* corrupt or unavailable storage: start empty */
  }
  cache.set(key, list);
  return list;
}

function write(userId: string | undefined, list: PublicEvent[]) {
  const key = keyFor(userId);
  cache.set(key, list);
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    /* storage full: keep the in-memory copy */
  }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith(PREFIX)) {
      cache.delete(e.key);
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
};

export function useSavedEvents(userId?: string) {
  const saved = useSyncExternalStore(subscribe, () => read(userId));

  const isSaved = useCallback((id: string) => saved.some((e) => e.id === id), [saved]);

  const toggle = useCallback(
    (event: PublicEvent) => {
      const list = read(userId);
      const next = list.some((e) => e.id === event.id)
        ? list.filter((e) => e.id !== event.id)
        : [event, ...list].slice(0, MAX_SAVED);
      write(userId, next);
    },
    [userId],
  );

  return { saved, isSaved, toggle };
}
