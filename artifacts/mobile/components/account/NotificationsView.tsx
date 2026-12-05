import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAccountQueryKey,
  getListAccountNotificationsQueryKey,
  useListAccountNotifications,
  useReadAccountNotification,
  useReadAllAccountNotifications,
  useUpdateAccount,
  type AccountData,
  type AccountPreferences,
} from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import {
  Button, Card, EmptyState, ErrorState, LoadingState, Notice, SectionHeader, errorMessage, formatDate, s, useDir, type Locale,
} from './shared';

export function PreferenceToggles({ locale, account }: { locale: Locale; account: AccountData }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const qc = useQueryClient();
  const update = useUpdateAccount();
  const [error, setError] = useState<string | null>(null);
  const prefs = account.preferences;
  const toggle = async (key: keyof AccountPreferences, value: boolean) => {
    setError(null);
    try {
      const next = await update.mutateAsync({ data: { preferences: { ...prefs, [key]: value } } });
      qc.setQueryData(getGetAccountQueryKey(), next);
    } catch (e) {
      setError(errorMessage(e, d.t('تعذر حفظ التفضيل.', 'Could not save preference.')));
    }
  };
  const row = (key: keyof AccountPreferences, label: string) => (
    <View style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between', minHeight: 50 }}>
      <Text style={[s.body, { color: c.foreground, flex: 1, textAlign: d.textAlign }]}>{label}</Text>
      <Switch testID={`pref-${key}`} accessibilityLabel={label} value={prefs[key]} disabled={update.isPending} onValueChange={(v) => toggle(key, v)} trackColor={{ false: c.border, true: c.accent }} thumbColor={prefs[key] ? c.primary : undefined} />
    </View>
  );
  return (
    <Card style={{ padding: 16, gap: 4 }}>
      <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('تفضيلات الإشعارات', 'Notification preferences')}</Text>
      {row('inAppNotifications', d.t('إشعارات داخل التطبيق', 'In-app notifications'))}
      {row('emailNotifications', d.t('إشعارات البريد الإلكتروني', 'Email notifications'))}
      <Notice locale={locale} text={d.t('هذه المفاتيح تحفظ تفضيلك فقط. إرسال الإشعارات الفورية والبريدية غير مُفعّل حاليًا.', 'These switches only save your preference. Push and email delivery are not configured yet.')} />
      {error ? <Notice locale={locale} tone="error" text={error} /> : null}
    </Card>
  );
}

export function NotificationsView({ locale, enabled, account, onBack }: { locale: Locale; enabled: boolean; account: AccountData; onBack: () => void }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const qc = useQueryClient();
  const q = useListAccountNotifications({ query: { enabled } });
  const readOne = useReadAccountNotification();
  const readAll = useReadAllAccountNotifications();
  const [error, setError] = useState<string | null>(null);
  const items = q.data?.notifications ?? [];
  const unread = items.filter((n) => !n.readAt).length;
  const refresh = () => qc.invalidateQueries({ queryKey: getListAccountNotificationsQueryKey() });

  const markOne = async (id: string) => {
    setError(null);
    try { await readOne.mutateAsync({ notificationId: id }); await refresh(); }
    catch (e) { setError(errorMessage(e, d.t('تعذر تحديث الإشعار.', 'Could not update notification.'))); }
  };
  const markAll = async () => {
    setError(null);
    try { await readAll.mutateAsync(); await refresh(); }
    catch (e) { setError(errorMessage(e, d.t('تعذر تحديث الإشعارات.', 'Could not update notifications.'))); }
  };

  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('الإشعارات', 'Notifications')} onBack={onBack} />
      {error ? <Notice locale={locale} tone="error" text={error} /> : null}
      {q.isLoading ? <LoadingState /> : q.isError ? (
        <ErrorState locale={locale} message={errorMessage(q.error, d.t('تعذر تحميل الإشعارات.', 'Could not load notifications.'))} onRetry={() => q.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState locale={locale} icon="bell-sleep-outline" title={d.t('لا توجد إشعارات', 'No notifications')} body={d.t('ستظهر هنا التحديثات المتعلقة بحسابك وطلباتك.', 'Updates about your account and orders will appear here.')} />
      ) : (
        <>
          {unread > 0 ? <Button label={d.t(`تعليم الكل كمقروء (${unread})`, `Mark all as read (${unread})`)} onPress={markAll} loading={readAll.isPending} variant="outline" icon="check-all" testID="notifications-read-all" /> : null}
          <Card>
            {items.map((n, i) => (
              <Pressable key={n.id} accessibilityRole="button" disabled={Boolean(n.readAt) || readOne.isPending} onPress={() => markOne(n.id)} testID={`notification-${n.id}`}
                style={{ padding: 16, gap: 4, backgroundColor: n.readAt ? 'transparent' : c.secondary, borderBottomWidth: i === items.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
                <Text style={[s.sectionTitle, { marginBottom: 0, color: c.foreground, textAlign: d.textAlign }]}>{d.isArabic ? n.titleAr : n.titleEn}</Text>
                <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign }]}>{d.isArabic ? n.bodyAr : n.bodyEn}</Text>
                <Text style={[s.hint, { color: c.mutedForeground, textAlign: d.textAlign }]}>
                  {formatDate(n.createdAt, locale)}{n.readAt ? '' : d.t(' - اضغط للتعليم كمقروء', ' - tap to mark read')}
                </Text>
              </Pressable>
            ))}
          </Card>
        </>
      )}
      <PreferenceToggles locale={locale} account={account} />
    </View>
  );
}
