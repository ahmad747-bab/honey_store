import { customFetch, type SessionResult } from '@workspace/api-client-react';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Sign in with a fingerprint or face. The phone checks the person; the store only sees a
 * key that this phone keeps in its secure storage and swaps for a new session.
 */
const KEY = 'honeyflow.quick-login.key';

export type BiometricKind = 'face' | 'fingerprint';

/** Null when this phone cannot do it (a browser, no sensor, or nothing registered yet). */
export async function biometricKind(): Promise<BiometricKind | null> {
  if (Platform.OS === 'web') return null;
  const ready = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  if (!ready) return null;
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  return types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT) ? 'fingerprint' : 'face';
}

export async function quickLoginEnabled(): Promise<boolean> {
  return Platform.OS !== 'web' && Boolean(await SecureStore.getItemAsync(KEY));
}

export async function confirmPerson(locale: 'ar' | 'en'): Promise<boolean> {
  const isArabic = locale === 'ar';
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: isArabic ? 'عسل إسراء الملكي' : 'Esraa Royal Honey',
    promptSubtitle: isArabic ? 'أكّد إنك صاحب الحساب' : 'Confirm it is you',
    cancelLabel: isArabic ? 'إلغاء' : 'Cancel',
    requireConfirmation: false,
  });
  return result.success;
}

/** Needs an open session. Returns false when the person cancels. */
export async function enableQuickLogin(locale: 'ar' | 'en'): Promise<boolean> {
  if (!(await confirmPerson(locale))) return false;
  const { key } = await customFetch<{ key: string }>('/api/auth/quick-login/enable', { method: 'POST' });
  await SecureStore.setItemAsync(KEY, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return true;
}

export async function disableQuickLogin(): Promise<void> {
  const key = await SecureStore.getItemAsync(KEY);
  await SecureStore.deleteItemAsync(KEY);
  if (key) {
    // The phone already forgot the key; the store's copy is useless without it.
    await customFetch('/api/auth/quick-login/disable', { method: 'POST', body: JSON.stringify({ key }) }).catch(() => undefined);
  }
}

/** A new session, or null when the person cancels. */
export async function quickLogin(locale: 'ar' | 'en'): Promise<SessionResult | null> {
  const key = await SecureStore.getItemAsync(KEY);
  if (!key || !(await confirmPerson(locale))) return null;
  try {
    return await customFetch<SessionResult>('/api/auth/quick-login', { method: 'POST', body: JSON.stringify({ key }) });
  } catch (error) {
    // The password was changed: this key will never work again.
    if ((error as { status?: number }).status === 401) await SecureStore.deleteItemAsync(KEY);
    throw error;
  }
}
