import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { biometricKind, enableQuickLogin, quickLoginEnabled } from '@/lib/quickLogin';

const ASKED_KEY = 'honeyflow.quick-login.asked';

/** Asked once, after the first sign-in with a password. The settings page has the switch. */
export async function offerQuickLogin(locale: 'ar' | 'en'): Promise<void> {
  try {
    const kind = await biometricKind();
    if (!kind || (await quickLoginEnabled()) || (await AsyncStorage.getItem(ASKED_KEY))) return;
    await AsyncStorage.setItem(ASKED_KEY, '1');
    const t = (ar: string, en: string) => (locale === 'ar' ? ar : en);
    Alert.alert(
      kind === 'face' ? t('تدخل بوجهك المرة الجاية؟', 'Sign in with your face next time?') : t('تدخل ببصمتك المرة الجاية؟', 'Sign in with your fingerprint next time?'),
      t('بلا كلمة سر، وحسابك بيضل مقفول لغيرك.', 'No password to type, and your account stays locked for others.'),
      [
        { text: t('مو هلأ', 'Not now'), style: 'cancel' },
        { text: t('فعّلها', 'Turn on'), onPress: () => void enableQuickLogin(locale).catch(() => undefined) },
      ],
    );
  } catch {
    // Signing in already worked; the switch in the settings is still there.
  }
}
