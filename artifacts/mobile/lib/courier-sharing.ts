import { startDeliveryTracking, updateDeliveryLocation } from '@workspace/api-client-react';
import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';

/**
 * The courier's live location while driving to one customer. It lives outside the screens, so it
 * keeps going when the courier opens another page of the app. Starting it for one order stops it
 * for the previous one, on this phone and on the server.
 */
export type CourierSharing = {
  assignmentId: string | null;
  problem: 'permission' | 'signal' | null;
};

let state: CourierSharing = { assignmentId: null, problem: null };
let watcher: Location.LocationSubscription | null = null;
let run = 0;
const listeners = new Set<() => void>();

function set(next: CourierSharing) {
  state = next;
  listeners.forEach((listener) => listener());
}

function dropWatcher() {
  try {
    watcher?.remove();
  } catch {
    // Some browsers have already closed it.
  }
  watcher = null;
}

export function stopSharing() {
  run += 1;
  dropWatcher();
  set({ assignmentId: null, problem: null });
}

async function allowed(ask: boolean) {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted || !ask) return current.granted;
  return (await Location.requestForegroundPermissionsAsync()).granted;
}

/** Starts sharing for this order. With ask = false it only continues when the phone already allows it. */
export async function startSharing(assignmentId: string, ask = true): Promise<boolean> {
  if (state.assignmentId === assignmentId && watcher) return true;
  stopSharing();
  const mine = run;
  try {
    if (!(await allowed(ask))) {
      if (mine === run && ask) set({ assignmentId: null, problem: 'permission' });
      return false;
    }
    await startDeliveryTracking(assignmentId);
    if (mine !== run) return false;
    set({ assignmentId, problem: null });

    const send = async (position: Location.LocationObject) => {
      try {
        await updateDeliveryLocation(assignmentId, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy ?? null,
          recordedAt: new Date(position.timestamp || Date.now()).toISOString(),
        });
        if (mine === run && state.problem) set({ assignmentId, problem: null });
      } catch (error) {
        if (mine !== run) return;
        const status = (error as { status?: unknown } | null)?.status;
        // The store closed the order, or it was given to someone else: nothing left to share.
        if (typeof status === 'number' && status >= 400 && status < 500 && status !== 429) stopSharing();
        else set({ assignmentId, problem: 'signal' });
      }
    };
    const next = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, timeInterval: 10_000, distanceInterval: 25 },
      (position) => void send(position),
    );
    if (mine !== run) {
      next.remove();
      return false;
    }
    watcher = next;
    void Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      .then((position) => (mine === run ? send(position) : undefined))
      .catch(() => undefined);
    return true;
  } catch {
    if (mine === run) {
      dropWatcher();
      set({ assignmentId: null, problem: 'signal' });
    }
    return false;
  }
}

export function useCourierSharing() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}
