import { customFetch } from '@workspace/api-client-react';
import type { PushState } from './push';

export type { PushState } from './push';

/** Notifications in the web version of the app: Android and computer browsers, and iPhone from the home screen. */
type Locale = 'ar' | 'en';

const SUBSCRIBE_TIMEOUT = 40_000;
const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '');
const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iPhone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const subscription = async () => (await navigator.serviceWorker.getRegistration(`${base}/`))?.pushManager.getSubscription() ?? null;

export async function pushState(): Promise<PushState> {
  if (!supported()) return iPhone() ? 'needs-install' : 'unavailable';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && (await subscription()) ? 'on' : 'off';
}

function bytes(base64url: string): Uint8Array<ArrayBuffer> {
  const raw = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'));
  const result = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) result[i] = raw.charCodeAt(i);
  return result;
}

export async function enablePush(locale: Locale): Promise<PushState> {
  if (!supported()) return pushState();
  // First, straight from the tap: Safari ignores the question otherwise.
  if ((await Notification.requestPermission()) !== 'granted') return pushState();
  const { publicKey } = await customFetch<{ publicKey: string | null }>('/api/devices/push-key');
  if (!publicKey) return 'unavailable';
  await navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` });
  const { pushManager } = await navigator.serviceWorker.ready;
  const current =
    (await pushManager.getSubscription()) ??
    (await Promise.race([
      pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) }),
      // A browser that cannot reach its notification service keeps waiting without an error.
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('PUSH_TIMEOUT')), SUBSCRIBE_TIMEOUT)),
    ]));
  const { endpoint, keys } = current.toJSON();
  await customFetch('/api/devices', { method: 'POST', body: JSON.stringify({ channel: 'web', address: endpoint, keys, locale }) });
  return 'on';
}

export async function forgetPush(): Promise<void> {
  const current = supported() ? await subscription() : null;
  if (current) await customFetch('/api/devices/forget', { method: 'POST', body: JSON.stringify({ address: current.endpoint }) });
}

export function onPushOpened(open: (path: string) => void): () => void {
  if (!supported()) return () => undefined;
  const onMessage = ({ data }: MessageEvent) => {
    if (typeof data?.path === 'string') open(data.path);
  };
  navigator.serviceWorker.addEventListener('message', onMessage);
  return () => navigator.serviceWorker.removeEventListener('message', onMessage);
}
