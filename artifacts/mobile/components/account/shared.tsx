import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';

export type Locale = 'ar' | 'en';
export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export type AccountSection =
  | 'profile'
  | 'personal'
  | 'orders'
  | 'order'
  | 'addresses'
  | 'notifications'
  | 'language'
  | 'settings'
  | 'password'
  | 'security'
  | 'help'
  | 'contact'
  | 'privacy'
  | 'privacy-center'
  | 'about';

export const ACCOUNT_SECTIONS: AccountSection[] = [
  'profile', 'personal', 'orders', 'order', 'addresses',
  'notifications', 'language', 'settings', 'password', 'security',
  'help', 'contact', 'privacy', 'privacy-center', 'about',
];

export function useDir(locale: Locale) {
  const isArabic = locale === 'ar';
  const { automaticDirection, layoutDirection } = useAppPreferences();
  const isRtl = automaticDirection ? isArabic : layoutDirection === 'rtl';
  return {
    isArabic,
    isRtl,
    row: (isRtl ? 'row-reverse' : 'row') as 'row-reverse' | 'row',
    writingDirection: (isArabic ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    textAlign: (isRtl ? 'right' : 'left') as 'right' | 'left',
    t: (ar: string, en: string) => (isArabic ? ar : en),
    chevron: (isRtl ? 'chevron-left' : 'chevron-right') as IconName,
  };
}

export function errorMessage(error: unknown, fallback: string): string {
  const e = error as {
    status?: number;
    data?: { message?: unknown } | null;
    message?: unknown;
  } | null;
  const isArabic = /[\u0600-\u06ff]/.test(fallback);
  const statusMessage: Record<number, [string, string]> = {
    401: ['انتهت الجلسة. سجّل الدخول مجددًا.', 'Your session ended. Sign in again.'],
    403: ['ليس لديك إذن لتنفيذ هذا الإجراء.', 'You are not allowed to do this.'],
    429: ['توجد طلبات كثيرة الآن. انتظر قليلًا ثم حاول مجددًا.', 'Too many requests. Wait a moment and try again.'],
  };
  if (typeof e?.status === 'number' && statusMessage[e.status]) {
    return statusMessage[e.status][isArabic ? 0 : 1];
  }
  if (typeof e?.status === 'number' && e.status >= 500) {
    return isArabic
      ? 'الخدمة تواجه مشكلة مؤقتة. حاول مرة أخرى لاحقًا.'
      : 'The service is temporarily unavailable. Please try again later.';
  }
  const serverMessage = typeof e?.data?.message === 'string'
    ? e.data.message.trim()
    : '';
  const candidate = serverMessage || (typeof e?.message === 'string' ? e.message.trim() : '');
  if (
    !candidate ||
    /failed to fetch|network request failed|fetch failed|typeerror|ecconn(?:refused|reset)|econnreset|etimedout|enotfound|sqlstate|stack trace| at .+\(.+\)/i.test(candidate)
  ) {
    return fallback;
  }
  return candidate;
}

export function formatDate(value: string, locale: Locale) {
  try {
    return new Date(value).toLocaleDateString(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', {
      year: 'numeric', month: 'short', day: 'numeric',
    });
  } catch {
    return value;
  }
}

export function formatSyp(value: string, locale: Locale) {
  const n = Number(value);
  const formatted = Number.isFinite(n)
    ? n.toLocaleString(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-US', { maximumFractionDigits: 2 })
    : value;
  return locale === 'ar' ? `${formatted} ليرة جديدة` : `${formatted} new SYP`;
}

export function SectionHeader({
  locale, title, onBack, action,
}: { locale: Locale; title: string; onBack?: () => void; action?: ReactNode }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  return (
    <View style={[s.header, { borderBottomColor: c.border, flexDirection: d.row }]}>
      <Text accessibilityRole="header" style={[s.headerTitle, { color: c.foreground, writingDirection: d.writingDirection, textAlign: d.textAlign }]}>
        {title}
      </Text>
      <View style={{ flexDirection: d.row, alignItems: 'center', gap: 10 }}>
        {action}
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={d.t('رجوع', 'Back')}
            hitSlop={8}
            onPress={onBack}
            style={[s.backBtn, { borderColor: c.border, backgroundColor: c.card }]}
            testID="account-back"
          >
          <MaterialCommunityIcons name={d.isRtl ? 'arrow-right' : 'arrow-left'} size={18} color={c.foreground} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  const c = useOnboardingColors();
  return <View style={[s.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
}

export function MenuRow({
  locale, icon, label, value, onPress, last, testID, danger,
}: {
  locale: Locale; icon: IconName; label: string; value?: string; onPress: () => void;
  last?: boolean; testID: string; danger?: boolean;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        s.row,
        { flexDirection: d.row, borderBottomColor: c.border, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, backgroundColor: pressed ? c.muted : 'transparent' },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={20} color={danger ? c.destructive : c.primary} />
      <Text style={[s.rowLabel, { color: danger ? c.destructive : c.foreground, writingDirection: d.writingDirection, textAlign: d.textAlign }]}>{label}</Text>
      {value ? <Text style={[s.rowValue, { color: c.mutedForeground }]}>{value}</Text> : null}
      <MaterialCommunityIcons name={d.chevron} size={18} color={c.foreground} />
    </Pressable>
  );
}

export function Button({
  label, onPress, loading, disabled, variant = 'primary', icon, testID,
}: {
  label: string; onPress: () => void; loading?: boolean; disabled?: boolean;
  variant?: 'primary' | 'outline' | 'danger'; icon?: IconName; testID: string;
}) {
  const c = useOnboardingColors();
  const bg = variant === 'primary' ? c.foreground : variant === 'danger' ? c.destructive : c.card;
  const fg = variant === 'outline' ? c.foreground : c.card;
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      testID={testID}
      style={[s.button, { backgroundColor: bg, borderColor: variant === 'outline' ? c.border : bg, opacity: off ? 0.55 : 1 }]}
    >
      {loading ? <ActivityIndicator size="small" color={fg} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          {icon ? <MaterialCommunityIcons name={icon} size={17} color={fg} /> : null}
          <Text style={[s.buttonText, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Field({
  locale, label, hint, trailingIcon, ...input
}: { locale: Locale; label: string; hint?: string; trailingIcon?: IconName } & TextInputProps) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const inputAppearance = {
    backgroundColor: input.editable === false ? c.muted : c.card,
    borderColor: c.border,
    color: c.foreground,
    textAlign: d.textAlign,
    writingDirection: d.writingDirection,
  } as const;
  return (
    <View style={{ gap: 6 }}>
      <Text style={[s.fieldLabel, { color: c.foreground, writingDirection: d.writingDirection, textAlign: d.textAlign }]}>{label}</Text>
      {trailingIcon ? (
        <View style={[s.input, inputAppearance, { flexDirection: d.row, alignItems: 'center', gap: 8 }]}>
          <TextInput
            placeholderTextColor={c.mutedForeground}
            {...input}
            style={[
              input.style,
              {
                flex: 1,
                minHeight: 46,
                paddingHorizontal: 0,
                paddingVertical: 0,
                borderWidth: 0,
                borderRadius: 0,
                backgroundColor: 'transparent',
                color: c.foreground,
                fontFamily: 'Cairo_400Regular',
                fontSize: 14,
                textAlign: d.textAlign,
                writingDirection: d.writingDirection,
              },
            ]}
          />
          <MaterialCommunityIcons accessible={false} name={trailingIcon} size={18} color={c.mutedForeground} />
        </View>
      ) : (
        <TextInput
          placeholderTextColor={c.mutedForeground}
          {...input}
          style={[s.input, inputAppearance]}
        />
      )}
      {hint ? <Text style={[s.hint, { color: c.mutedForeground, writingDirection: d.writingDirection, textAlign: d.textAlign }]}>{hint}</Text> : null}
    </View>
  );
}

export function Notice({ locale, text, tone = 'info', icon }: { locale: Locale; text: string; tone?: 'info' | 'error' | 'success'; icon?: IconName }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const bg = tone === 'error' ? c.secondary : tone === 'success' ? c.success : c.muted;
  const fg = tone === 'error' ? c.destructive : tone === 'success' ? c.successForeground : c.foreground;
  return (
    <View style={[s.notice, { backgroundColor: bg, flexDirection: d.row }]}>
      <MaterialCommunityIcons name={icon ?? (tone === 'error' ? 'alert-circle-outline' : tone === 'success' ? 'check-circle-outline' : 'information-outline')} size={17} color={fg} />
      <Text style={[s.noticeText, { color: fg, writingDirection: d.writingDirection, textAlign: d.textAlign }]}>{text}</Text>
    </View>
  );
}

export function SkeletonBlock({ height = 64 }: { height?: number }) {
  const c = useOnboardingColors();
  return <View style={{ height, borderRadius: 18, backgroundColor: c.muted, opacity: 0.8 }} />;
}

export function LoadingState() {
  return (
    <View style={{ gap: 12 }} testID="account-loading">
      <SkeletonBlock height={110} />
      <SkeletonBlock height={170} />
      <SkeletonBlock height={120} />
    </View>
  );
}

export function ErrorState({ locale, message, onRetry }: { locale: Locale; message: string; onRetry: () => void }) {
  const d = useDir(locale);
  return (
    <Card style={{ padding: 18, gap: 14 }}>
      <Notice locale={locale} tone="error" text={message} />
      <Button label={d.t('إعادة المحاولة', 'Try again')} onPress={onRetry} icon="refresh" variant="outline" testID="account-retry" />
    </Card>
  );
}

export function EmptyState({ locale, icon, title, body, action }: { locale: Locale; icon: IconName; title: string; body: string; action?: ReactNode }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  return (
    <Card style={{ paddingVertical: 30, paddingHorizontal: 22, alignItems: 'center', gap: 10 }}>
      <View style={[s.emptyIcon, { backgroundColor: c.secondary, borderColor: c.primary }]}>
        <MaterialCommunityIcons name={icon} size={28} color={c.primary} />
      </View>
      <Text style={[s.emptyTitle, { color: c.foreground, writingDirection: d.writingDirection }]}>{title}</Text>
      <Text style={[s.emptyBody, { color: c.mutedForeground, writingDirection: d.writingDirection }]}>{body}</Text>
      {action}
    </Card>
  );
}

export function ConfirmModal({
  visible, locale, title, body, confirmLabel, onConfirm, onCancel, busy, error, testID,
}: {
  visible: boolean; locale: Locale; title: string; body: string; confirmLabel: string;
  onConfirm: () => void; onCancel: () => void; busy?: boolean; error?: string | null; testID: string;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={s.scrim}>
        <View style={[s.dialog, { backgroundColor: c.background, borderColor: c.border }]} testID={testID}>
          <Text style={[s.dialogTitle, { color: c.foreground, writingDirection: d.writingDirection, textAlign: d.textAlign }]}>{title}</Text>
          <Text style={[s.dialogBody, { color: c.mutedForeground, writingDirection: d.writingDirection, textAlign: d.textAlign }]}>{body}</Text>
          {error ? <Notice locale={locale} tone="error" text={error} /> : null}
          <View style={{ flexDirection: d.row, gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button label={confirmLabel} onPress={onConfirm} loading={busy} variant="danger" testID={`${testID}-confirm`} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={d.t('إلغاء', 'Cancel')} onPress={onCancel} disabled={busy} variant="outline" testID={`${testID}-cancel`} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export const s = StyleSheet.create({
  header: { minHeight: 58, gap: 12, alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 18 },
  headerTitle: { flex: 1, fontFamily: 'ElMessiri_700Bold', fontSize: 21 },
  backBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 22, overflow: 'hidden' },
  row: { minHeight: 58, alignItems: 'center', paddingHorizontal: 18, gap: 12 },
  rowLabel: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 15 },
  rowValue: { fontFamily: 'Cairo_400Regular', fontSize: 12 },
  button: { minHeight: 48, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  buttonText: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  fieldLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  input: { minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, paddingHorizontal: 13, fontFamily: 'Cairo_400Regular', fontSize: 14 },
  hint: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17 },
  notice: { gap: 8, padding: 12, borderRadius: 13, alignItems: 'flex-start' },
  noticeText: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  emptyIcon: { width: 62, height: 62, borderRadius: 31, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: 'Cairo_700Bold', fontSize: 16, textAlign: 'center' },
  emptyBody: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 21, textAlign: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(24, 17, 11, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 22 },
  dialog: { width: '100%', maxWidth: 400, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 20, gap: 14 },
  dialogTitle: { fontFamily: 'Cairo_700Bold', fontSize: 17 },
  dialogBody: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 21 },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 14, marginBottom: 8 },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 22 },
});
