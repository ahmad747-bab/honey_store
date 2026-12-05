import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { AccountData } from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { PreferenceToggles } from './NotificationsView';
import { Card, MenuRow, Notice, SectionHeader, errorMessage, s, useDir, type AccountSection, type Locale } from './shared';

function Choice({ locale, label, selected, onPress, testID }: { locale: Locale; label: string; selected: boolean; onPress: () => void; testID: string }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} testID={testID}
      style={{ flexDirection: d.row, alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 16, backgroundColor: selected ? c.secondary : 'transparent' }}>
      <MaterialCommunityIcons name={selected ? 'radiobox-marked' : 'radiobox-blank'} size={20} color={selected ? c.primary : c.mutedForeground} />
      <Text style={[s.body, { color: c.foreground, flex: 1, textAlign: d.textAlign, fontFamily: 'Cairo_500Medium' }]}>{label}</Text>
    </Pressable>
  );
}

export function LanguageView({ locale, onBack }: { locale: Locale; onBack: () => void }) {
  const d = useDir(locale);
  const { setLocale } = useAppPreferences();
  const [error, setError] = useState<string | null>(null);
  const pick = async (l: Locale) => {
    setError(null);
    try { await setLocale(l); } catch (e) { setError(errorMessage(e, d.t('تعذر حفظ اللغة.', 'Could not save language.'))); }
  };
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('اللغة', 'Language')} onBack={onBack} />
      <Card>
        <Choice locale={locale} label="العربية" selected={locale === 'ar'} onPress={() => pick('ar')} testID="language-ar" />
        <Choice locale={locale} label="English" selected={locale === 'en'} onPress={() => pick('en')} testID="language-en" />
      </Card>
      <Notice locale={locale} text={d.t('يتم تطبيق اللغة على التطبيق بالكامل وحفظها على هذا الجهاز.', 'The language applies across the app and is saved on this device.')} />
      {error ? <Notice locale={locale} tone="error" text={error} /> : null}
    </View>
  );
}

export function SettingsView({
  locale, account, onBack, onOpen, onResetPassword,
}: { locale: Locale; account: AccountData; onBack: () => void; onOpen: (s: AccountSection) => void; onResetPassword: () => void }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const { theme, setTheme } = useAppPreferences();
  const [error, setError] = useState<string | null>(null);
  const pick = async (t: 'system' | 'light' | 'dark') => {
    setError(null);
    try { await setTheme(t); } catch (e) { setError(errorMessage(e, d.t('تعذر حفظ المظهر.', 'Could not save theme.'))); }
  };
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('الإعدادات', 'Settings')} onBack={onBack} />
      <Card>
        <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign, padding: 16, paddingBottom: 0 }]}>{d.t('المظهر', 'Appearance')}</Text>
        <Choice locale={locale} label={d.t('حسب النظام', 'System')} selected={theme === 'system'} onPress={() => pick('system')} testID="theme-system" />
        <Choice locale={locale} label={d.t('فاتح', 'Light')} selected={theme === 'light'} onPress={() => pick('light')} testID="theme-light" />
        <Choice locale={locale} label={d.t('داكن', 'Dark')} selected={theme === 'dark'} onPress={() => pick('dark')} testID="theme-dark" />
      </Card>
      {error ? <Notice locale={locale} tone="error" text={error} /> : null}
      <Card>
        <MenuRow locale={locale} icon="lock-reset" label={d.t('تغيير كلمة المرور', 'Change password')} onPress={onResetPassword} testID="settings-reset-password" />
        <MenuRow locale={locale} icon="web" label={d.t('اللغة', 'Language')} value={d.t('العربية', 'English')} onPress={() => onOpen('language')} testID="settings-language" />
        <MenuRow locale={locale} icon="bell-outline" label={d.t('الإشعارات', 'Notifications')} onPress={() => onOpen('notifications')} testID="settings-notifications" last />
      </Card>
      <PreferenceToggles locale={locale} account={account} />
    </View>
  );
}
