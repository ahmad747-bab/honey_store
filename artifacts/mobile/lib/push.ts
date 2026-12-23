import { customFetch } from '@workspace/api-client-react';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Notifications while the app is closed, on an installed phone app (APK).
 * Expo Go cannot receive them, so the package is only loaded outside of it.
 */
export type PushState =
  | 'off'
  | 'on'
  | 'blocked' // refused in the phone's settings
  | 'needs-install' // iPhone: works after "Add to Home Screen"
  | 'unavailable';

type Locale = 'ar' | 'en';

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
const available = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && Boolean(projectId);
let address: string | null = null;

async function load() {
  const notifications = await import('expo-notifications');
  notifications.setNotificationHandler({
    // While the app is open its own banner tells the news.
    handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  return notifications;
}

export async function pushState(): Promise<PushState> {
  if (!available) return 'unavailable';
  const permission = await (await load()).getPermissionsAsync();
  return permission.granted ? 'on' : permission.canAskAgain ? 'off' : 'blocked';
}

/** Asks for permission if needed, then tells the store where to reach this phone. */
export async function enablePush(locale: Locale): Promise<PushState> {
  if (!available) return 'unavailable';
  const notifications = await load();
  if (Platform.OS === 'android') {
    await notifications.setNotificationChannelAsync('orders', {
      name: locale === 'ar' ? 'الطلبات والعروض' : 'Orders and offers',
      importance: notifications.AndroidImportance.HIGH,
      lightColor: '#f2a516',
    });
  }
  const permission = await notifications.requestPermissionsAsync();
  if (!permission.granted) return permission.canAskAgain ? 'off' : 'blocked';
  address = (await notifications.getExpoPushTokenAsync({ projectId })).data;
  await customFetch('/api/devices', { method: 'POST', body: JSON.stringify({ channel: 'expo', address, locale }) });
  return 'on';
}

/** Before signing out: this phone must not get the previous person's news. */
export async function forgetPush(): Promise<void> {
  if (address) await customFetch('/api/devices/forget', { method: 'POST', body: JSON.stringify({ address }) });
  address = null;
}

/** Opens the right screen when a notification is tapped. */
export function onPushOpened(open: (path: string) => void): () => void {
  if (!available) return () => undefined;
  let remove = () => undefined as void;
  let stopped = false;
  void load().then((notifications) => {
    if (stopped) return;
    const go = (response: { notification: { request: { content: { data?: Record<string, unknown> | null } } } } | null) => {
      const path = response?.notification.request.content.data?.path;
      if (typeof path === 'string') open(path);
    };
    go(notifications.getLastNotificationResponse());
    const subscription = notifications.addNotificationResponseReceivedListener(go);
    remove = () => subscription.remove();
  });
  return () => {
    stopped = true;
    remove();
  };
}
