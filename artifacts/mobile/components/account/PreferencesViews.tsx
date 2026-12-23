import { MaterialCommunityIcons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAccountQueryKey,
  useChangePassword,
  useUpdateAccount,
  type AccountData,
} from '@workspace/api-client-react';
import { PushCard } from '@/components/PushCard';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppColorScheme, useAppPreferences } from '@/providers/AppPreferencesProvider';
import { QuickLoginSetting } from './QuickLoginSetting';
import {
  Button,
  Card,
  Field,
  MenuRow,
  Notice,
  SectionHeader,
  errorMessage,
  s,
  useDir,
  type AccountSection,
  type Locale,
} from './shared';

function Choice({
  locale,
  label,
  selected,
  onPress,
  testID,
}: {
  locale: Locale;
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={testID}
      style={{
        flexDirection: d.row,
        alignItems: 'center',
        gap: 12,
        minHeight: 54,
        paddingHorizontal: 16,
        backgroundColor: selected ? c.secondary : 'transparent',
      }}
    >
      <MaterialCommunityIcons
        name={selected ? 'radiobox-marked' : 'radiobox-blank'}
        size={20}
        color={selected ? c.primary : c.mutedForeground}
      />
      <Text
        style={[
          s.body,
          {
            color: c.foreground,
            flex: 1,
            textAlign: d.textAlign,
            fontFamily: 'Cairo_500Medium',
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function LanguageView({
  locale,
  onBack,
}: {
  locale: Locale;
  onBack: () => void;
}) {
  const d = useDir(locale);
  const { setLocale } = useAppPreferences();
  const [error, setError] = useState<string | null>(null);
  const pick = async (value: Locale) => {
    setError(null);
    try {
      await setLocale(value);
    } catch (e) {
      setError(errorMessage(e, d.t('تعذر حفظ اللغة.', 'Could not save language.')));
    }
  };
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('اللغة', 'Language')} onBack={onBack} />
      <Card>
        <Choice
          locale={locale}
          label="العربية"
          selected={locale === 'ar'}
          onPress={() => pick('ar')}
          testID="language-ar"
        />
        <Choice
          locale={locale}
          label="English"
          selected={locale === 'en'}
          onPress={() => pick('en')}
          testID="language-en"
        />
      </Card>
      <Notice
        locale={locale}
        text={d.t(
          'تُطبّق اللغة على التطبيق بالكامل وتُحفظ للحساب أو على هذا الجهاز للزوار.',
          'Language applies across the app and is saved to your account, or on this device for guests.',
        )}
      />
      {error ? <Notice locale={locale} tone="error" text={error} /> : null}
    </View>
  );
}

type NotificationCategoryKey = keyof AccountData['preferences']['notificationCategories'];

function NotificationCategorySettings({
  locale,
  account,
}: {
  locale: Locale;
  account: AccountData;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const queryClient = useQueryClient();
  const update = useUpdateAccount();
  const [error, setError] = useState<string | null>(null);
  const rows: Array<{ key: NotificationCategoryKey; label: string; icon: 'shopping-outline' | 'truck-outline' | 'account-cog-outline' | 'fire' }> = [
    { key: 'orders', label: d.t('إشعارات الطلبات', 'Order notifications'), icon: 'shopping-outline' },
    { key: 'delivery', label: d.t('إشعارات التوصيل', 'Delivery notifications'), icon: 'truck-outline' },
    { key: 'account', label: d.t('إشعارات الحساب', 'Account notifications'), icon: 'account-cog-outline' },
    { key: 'offers', label: d.t('العروض والتذكيرات', 'Offers and reminders'), icon: 'fire' },
  ];
  const isOn = (key: NotificationCategoryKey) => account.preferences.notificationCategories[key] !== false;
  const toggle = async (key: NotificationCategoryKey, enabled: boolean) => {
    setError(null);
    try {
      const next = await update.mutateAsync({
        data: {
          preferences: {
            ...account.preferences,
            notificationCategories: {
              ...account.preferences.notificationCategories,
              [key]: enabled,
            },
          },
        },
      });
      queryClient.setQueryData(getGetAccountQueryKey(), next);
    } catch (e) {
      setError(errorMessage(e, d.t('تعذر حفظ تفضيل الإشعار.', 'Could not save notification preference.')));
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign, paddingHorizontal: 4 }]}>
        {d.t('الإشعارات', 'Notifications')}
      </Text>
      <PushCard always reason={d.t('منخبرك وين صار طلبك، حتى والتطبيق مسكّر.', 'We tell you where your order is, even while the app is closed.')} />
      <Card>
        {rows.map((row, index) => (
          <View
            key={row.key}
            style={{
              flexDirection: d.row,
              alignItems: 'center',
              gap: 12,
              minHeight: 64,
              paddingHorizontal: 16,
              borderBottomWidth: index === rows.length - 1 ? 0 : 1,
              borderBottomColor: c.border,
            }}
          >
            <View style={{ width: 38, height: 38, borderRadius: 20, backgroundColor: c.secondary, alignItems: 'center', justifyContent: 'center' }}>
              <MaterialCommunityIcons name={row.icon} size={19} color={c.foreground} />
            </View>
            <Text style={[s.body, { color: c.foreground, flex: 1, textAlign: d.textAlign }]}>
              {row.label}
            </Text>
            <Switch
              accessibilityLabel={row.label}
              accessibilityRole="switch"
              accessibilityState={{ checked: isOn(row.key), disabled: update.isPending }}
              disabled={update.isPending}
              value={isOn(row.key)}
              onValueChange={(enabled) => void toggle(row.key, enabled)}
              trackColor={{ false: c.border, true: c.accent }}
              thumbColor={isOn(row.key) ? c.primary : undefined}
              testID={`settings-notification-${row.key}`}
            />
          </View>
        ))}
      </Card>
      {error ? <Notice locale={locale} tone="error" text={error} /> : null}
    </View>
  );
}

function ThemeSegment({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}) {
  const c = useOnboardingColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={testID}
      style={{
        minWidth: 64,
        minHeight: 36,
        paddingHorizontal: 13,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 18,
        backgroundColor: selected ? c.foreground : c.muted,
      }}
    >
      <Text style={{ color: selected ? c.card : c.foreground, fontFamily: 'Cairo_500Medium', fontSize: 12 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SettingsView({
  locale,
  account,
  onBack,
  onOpen,
  onLogout,
  onSignIn,
}: {
  locale: Locale;
  account: AccountData | null;
  onBack: () => void;
  onOpen: (section: AccountSection) => void;
  onLogout: () => void;
  onSignIn: () => void;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const {
    theme,
    setTheme,
    automaticDirection,
    setAutomaticDirection,
  } = useAppPreferences();
  const resolvedScheme = useAppColorScheme();
  const [error, setError] = useState<string | null>(null);
  const currentTheme = theme === 'system' ? (resolvedScheme === 'dark' ? 'dark' : 'light') : theme;
  const version = Constants.expoConfig?.version ?? '—';

  const saveTheme = async (value: 'light' | 'dark') => {
    setError(null);
    try {
      await setTheme(value);
    } catch (e) {
      setError(errorMessage(e, d.t('تعذر حفظ المظهر.', 'Could not save the appearance.')));
    }
  };
  const saveDirection = async (value: boolean) => {
    setError(null);
    try {
      await setAutomaticDirection(value);
    } catch (e) {
      setError(errorMessage(e, d.t('تعذر حفظ اتجاه الواجهة.', 'Could not save interface direction.')));
    }
  };

  return (
    <View style={{ gap: 18 }}>
      <SectionHeader locale={locale} title={d.t('الإعدادات', 'Settings')} onBack={onBack} />

      {account ? (
        <View style={{ gap: 8 }}>
          <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign, paddingHorizontal: 4 }]}>
            {d.t('الحساب', 'Account')}
          </Text>
          <Card>
            <MenuRow locale={locale} icon="account-outline" label={d.t('الملف الشخصي', 'Profile')} onPress={() => onOpen('profile')} testID="settings-profile" />
            <MenuRow locale={locale} icon="pencil-outline" label={d.t('تعديل بيانات الحساب', 'Edit account details')} onPress={() => onOpen('personal')} testID="settings-edit-account" />
            <MenuRow locale={locale} icon="lock-reset" label={d.t('تغيير كلمة المرور', 'Change password')} onPress={() => onOpen('password')} testID="settings-change-password" last />
          </Card>
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign, paddingHorizontal: 4 }]}>
          {d.t('المظهر واللغة', 'Appearance & language')}
        </Text>
        <Card>
          <MenuRow
            locale={locale}
            icon="web"
            label={d.t('اللغة', 'Language')}
            value={locale === 'ar' ? 'العربية' : 'English'}
            onPress={() => onOpen('language')}
            testID="settings-language"
          />
          <View style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 68, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: c.border }}>
            <View style={{ flexDirection: d.row, alignItems: 'center', gap: 12, flex: 1 }}>
              <View style={{ width: 38, height: 38, borderRadius: 20, backgroundColor: c.muted, alignItems: 'center', justifyContent: 'center' }}>
                <MaterialCommunityIcons name="palette-outline" size={19} color={c.foreground} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('المظهر', 'Appearance')}</Text>
                <Text style={[s.hint, { color: c.mutedForeground, textAlign: d.textAlign }]}>{d.t('اختيار الوضع الفاتح أو الداكن', 'Choose light or dark mode')}</Text>
              </View>
            </View>
            <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <ThemeSegment label={d.t('فاتح', 'Light')} selected={currentTheme === 'light'} onPress={() => void saveTheme('light')} testID="theme-light" />
              <ThemeSegment label={d.t('داكن', 'Dark')} selected={currentTheme === 'dark'} onPress={() => void saveTheme('dark')} testID="theme-dark" />
            </View>
          </View>
          <View style={{ flexDirection: d.row, alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: 16 }}>
            <View style={{ width: 38, height: 38, borderRadius: 20, backgroundColor: c.muted, alignItems: 'center', justifyContent: 'center' }}>
              <MaterialCommunityIcons name="format-text-rotation-none" size={19} color={c.foreground} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('اتجاه الواجهة تلقائيًا', 'Automatic interface direction')}</Text>
              <Text style={[s.hint, { color: c.mutedForeground, textAlign: d.textAlign }]}>{d.t('التبديل بين RTL و LTR مع تغيير اللغة', 'Switch between RTL and LTR when language changes')}</Text>
            </View>
            <Switch
              accessibilityRole="switch"
              accessibilityLabel={d.t('اتجاه الواجهة تلقائيًا', 'Automatic interface direction')}
              accessibilityState={{ checked: automaticDirection }}
              value={automaticDirection}
              onValueChange={(value) => void saveDirection(value)}
              trackColor={{ false: c.border, true: c.accent }}
              thumbColor={automaticDirection ? c.primary : undefined}
              testID="settings-automatic-direction"
            />
          </View>
        </Card>
        {error ? <Notice locale={locale} tone="error" text={error} /> : null}
      </View>

      {account ? (
        <NotificationCategorySettings locale={locale} account={account} />
      ) : (
        <View style={{ gap: 8 }}>
          <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign, paddingHorizontal: 4 }]}>
            {d.t('الإشعارات', 'Notifications')}
          </Text>
          <Card style={{ padding: 14, gap: 10 }}>
            <Notice locale={locale} text={d.t('سجّل الدخول لإدارة تفضيلات إشعارات حسابك.', 'Sign in to manage your account notification preferences.')} />
            <Button label={d.t('تسجيل الدخول', 'Sign in')} onPress={onSignIn} testID="settings-guest-sign-in" />
          </Card>
        </View>
      )}

      <View style={{ gap: 8 }}>
        <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign, paddingHorizontal: 4 }]}>
          {d.t('الخصوصية والأمان', 'Privacy & security')}
        </Text>
        {account ? <QuickLoginSetting locale={locale} /> : null}
        <Card>
          <MenuRow locale={locale} icon="shield-outline" label={d.t('الخصوصية', 'Privacy')} onPress={() => onOpen('privacy-center')} testID="settings-privacy" />
          {account ? <MenuRow locale={locale} icon="shield-check-outline" label={d.t('أمان الحساب', 'Account security')} onPress={() => onOpen('security')} testID="settings-security" /> : null}
          <MenuRow locale={locale} icon="file-document-outline" label={d.t('سياسة الخصوصية', 'Privacy policy')} onPress={() => onOpen('privacy')} testID="settings-privacy-policy" last />
        </Card>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign, paddingHorizontal: 4 }]}>
          {d.t('معلومات التطبيق', 'App information')}
        </Text>
        <Card>
          <MenuRow locale={locale} icon="information-outline" label={d.t('حول عسل إسراء الملكي', 'About Esraa Royal Honey')} onPress={() => onOpen('about')} testID="settings-about" />
          <View style={{ flexDirection: d.row, alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 16 }}>
            <View style={{ width: 38, height: 38, borderRadius: 20, backgroundColor: c.muted, alignItems: 'center', justifyContent: 'center' }}>
              <MaterialCommunityIcons name="pound" size={19} color={c.foreground} />
            </View>
            <Text style={[s.body, { color: c.foreground, flex: 1, textAlign: d.textAlign }]}>{d.t('رقم إصدار التطبيق', 'App version')}</Text>
            <Text accessibilityLabel={d.t(`الإصدار ${version}`, `Version ${version}`)} style={[s.body, { color: c.mutedForeground, fontFamily: 'Cairo_600SemiBold' }]} testID="settings-app-version">
              v{version}
            </Text>
          </View>
        </Card>
      </View>

      {account ? (
        <Button
          label={d.t('تسجيل الخروج', 'Sign out')}
          icon="logout"
          variant="danger"
          onPress={onLogout}
          testID="settings-logout"
        />
      ) : null}
    </View>
  );
}

export function PasswordChangeView({
  locale,
  onBack,
  onForgotPassword,
}: {
  locale: Locale;
  onBack: () => void;
  onForgotPassword: () => void;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const changePassword = useChangePassword();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const submit = async () => {
    setError(null);
    setSaved(false);
    if (!currentPassword) {
      setError(d.t('أدخل كلمة المرور الحالية.', 'Enter your current password.'));
      return;
    }
    if (newPassword.length < 8) {
      setError(d.t('يجب ألا تقل كلمة المرور الجديدة عن 8 أحرف.', 'The new password must be at least 8 characters.'));
      return;
    }
    if (newPassword.length > 128) {
      setError(d.t('كلمة المرور الجديدة طويلة جدًا.', 'The new password is too long.'));
      return;
    }
    if (newPassword !== confirmation) {
      setError(d.t('تأكيد كلمة المرور غير مطابق.', 'The password confirmation does not match.'));
      return;
    }
    try {
      await changePassword.mutateAsync({ data: { currentPassword, newPassword } });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setSaved(true);
    } catch (e) {
      setError(errorMessage(e, d.t('تعذر تغيير كلمة المرور. تحقق منها وحاول مجددًا.', 'Could not change the password. Check it and try again.')));
    }
  };

  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('تغيير كلمة المرور', 'Change password')} onBack={onBack} />
      <Card style={{ padding: 16, gap: 14 }}>
        <Field
          locale={locale}
          label={d.t('كلمة المرور الحالية', 'Current password')}
          value={currentPassword}
          onChangeText={(value) => { setCurrentPassword(value); setError(null); setSaved(false); }}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          maxLength={128}
          testID="password-current"
        />
        <Field
          locale={locale}
          label={d.t('كلمة المرور الجديدة', 'New password')}
          value={newPassword}
          onChangeText={(value) => { setNewPassword(value); setError(null); setSaved(false); }}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          maxLength={128}
          testID="password-new"
        />
        <Field
          locale={locale}
          label={d.t('تأكيد كلمة المرور الجديدة', 'Confirm new password')}
          value={confirmation}
          onChangeText={(value) => { setConfirmation(value); setError(null); setSaved(false); }}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          maxLength={128}
          testID="password-confirm"
        />
        {error ? <Notice locale={locale} tone="error" text={error} /> : null}
        {saved ? <Notice locale={locale} tone="success" text={d.t('تم تغيير كلمة المرور. ستظل هذه الجلسة مفتوحة وسيتم إنهاء الجلسات الأخرى.', 'Password changed. This session remains open and other sessions have been ended.')} /> : null}
        <Button
          label={d.t('حفظ كلمة المرور', 'Save password')}
          loading={changePassword.isPending}
          onPress={() => void submit()}
          testID="password-change-submit"
        />
        <Pressable accessibilityRole="link" onPress={onForgotPassword} testID="password-forgot-link">
          <Text style={{ color: c.link, textAlign: d.textAlign, fontFamily: 'Cairo_600SemiBold' }}>
            {d.t('نسيت كلمة المرور؟', 'Forgot your password?')}
          </Text>
        </Pressable>
      </Card>
    </View>
  );
}
