import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'honeyflow.device-id';
let id: Promise<string> | null = null;

/** A random name for this phone. The store uses it to remember who revealed the hidden offer. */
export function deviceId(): Promise<string> {
  id ??= AsyncStorage.getItem(KEY)
    .catch(() => null)
    .then((saved) => {
      if (saved) return saved;
      const created = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('');
      void AsyncStorage.setItem(KEY, created).catch(() => undefined);
      return created;
    });
  return id;
}
