import { useCallback, useEffect, useMemo, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import {
  getGetAccountQueryKey,
  getListAccountNotificationsQueryKey,
  listAccountNotifications,
  useReadAccountNotification,
  useReadAllAccountNotifications,
  useDeleteAccountNotification,
  useUpdateAccount,
  type AccountNotification,
  type ListAccountNotificationsParams,
  type AccountData,
} from '@workspace/api-client-react';
import { HorizontalRow } from '@/components/HorizontalRow';
import { PushCard } from '@/components/PushCard';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import {
  Card, EmptyState, ErrorState, Notice, SectionHeader, errorMessage, s, useDir, type Locale,
} from './shared';
import { createTrackingSocket } from '@/lib/trackingSocket';
import { perkScreen } from '@/lib/perkNotice';
import { useAuth } from '@/providers/AuthProvider';

type NotificationCategory = NonNullable<ListAccountNotificationsParams['category']>;

const notificationCategories: Array<{ id: NotificationCategory; ar: string; en: string }> = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'orders', ar: 'الطلبات', en: 'Orders' },
  { id: 'delivery', ar: 'التوصيل', en: 'Delivery' },
  { id: 'account', ar: 'الحساب', en: 'Account' },
  { id: 'offers', ar: 'عروض', en: 'Offers' },
];

function notificationDate(value: Date | string, locale: Locale) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return locale === 'ar' ? 'التاريخ غير متاح' : 'Date unavailable';
  const language = locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-US';
  return new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function notificationIcon(item: AccountNotification) {
  if (item.category === 'delivery') return 'truck-delivery-outline' as const;
  if (item.type === 'support_reply') return 'message-reply-text-outline' as const;
  if (item.category === 'account') return 'shield-check-outline' as const;
  if (item.type === 'reorder_reminder') return 'bee' as const;
  if (item.category === 'offers') return 'fire' as const;
  return 'archive-outline' as const;
}

function navigateToNotification(item: AccountNotification, locale: Locale, accountType: string) {
  const perk = perkScreen(item.type);
  if (perk) {
    router.push(perk as never);
    return;
  }
  if (item.category === 'offers' && item.type !== 'reorder_reminder') {
    router.push({ pathname: '/home', params: { lang: locale } });
    return;
  }
  // The store's answer is the notification itself.
  if (item.type === 'support_reply') return;
  if (!item.relatedEntityId) return;
  if (item.category === 'orders' || item.type === 'reorder_reminder') {
    router.push({
      pathname: '/account',
      params: { section: 'order', orderId: item.relatedEntityId, lang: locale },
    } as never);
    return;
  }
  if (item.category === 'delivery') {
    router.push(
      accountType === 'delivery_agent'
        ? { pathname: '/delivery-details', params: { orderId: item.relatedEntityId, lang: locale } }
        : { pathname: '/order-tracking', params: { orderId: item.relatedEntityId, lang: locale } },
    );
    return;
  }
  if (item.category === 'account') {
    router.push({ pathname: '/account-verification-status', params: { lang: locale } } as never);
    return;
  }
}

export function PreferenceToggles({ locale, account }: { locale: Locale; account: AccountData }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const qc = useQueryClient();
  const update = useUpdateAccount();
  const [error, setError] = useState<string | null>(null);
  const prefs = account.preferences;
  const toggle = async (key: 'inAppNotifications' | 'emailNotifications', value: boolean) => {
    setError(null);
    try {
      const next = await update.mutateAsync({ data: { preferences: { ...prefs, [key]: value } } });
      qc.setQueryData(getGetAccountQueryKey(), next);
    } catch (e) {
      setError(errorMessage(e, d.t('تعذر حفظ التفضيل.', 'Could not save preference.')));
    }
  };
  const row = (key: 'inAppNotifications' | 'emailNotifications', label: string) => (
    <View style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between', minHeight: 50 }}>
      <Text style={[s.body, { color: c.foreground, flex: 1, textAlign: d.textAlign }]}>{label}</Text>
      <Switch testID={`pref-${key}`} accessibilityLabel={label} value={prefs[key]} disabled={update.isPending} onValueChange={(v) => toggle(key, v)} trackColor={{ false: c.border, true: c.accent }} thumbColor={prefs[key] ? c.primary : undefined} />
    </View>
  );
  return (
    <Card style={{ padding: 16, gap: 4 }}>
      <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('تفضيلات الإشعارات', 'Notification preferences')}</Text>
      {row('inAppNotifications', d.t('إشعارات داخل التطبيق', 'In-app notifications'))}
      <Text style={[s.hint, { color: c.mutedForeground, textAlign: d.textAlign }]}>
        {d.t('شريط صغير بينزل من فوق أول ما تتغير حالة طلبك وإنت فاتح التطبيق.', 'A small banner slides down when your order moves forward while the app is open.')}
      </Text>
      {error ? <Notice locale={locale} tone="error" text={error} /> : null}
    </Card>
  );
}

export function NotificationsView({ locale, enabled, account, onBack }: { locale: Locale; enabled: boolean; account: AccountData; onBack: () => void }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const qc = useQueryClient();
  const { accessToken } = useAuth();
  const [category, setCategory] = useState<NotificationCategory>('all');
  const [error, setError] = useState<string | null>(null);
  const queryParams = useMemo<ListAccountNotificationsParams>(
    () => ({ category, limit: 20 }),
    [category],
  );
  const q = useInfiniteQuery({
    queryKey: [...getListAccountNotificationsQueryKey(queryParams), 'infinite'],
    queryFn: ({ pageParam }) =>
      listAccountNotifications({
        ...queryParams,
        cursor: pageParam ?? undefined,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled,
    retry: false,
    refetchInterval: enabled ? 30_000 : false,
  });
  const readOne = useReadAccountNotification();
  const readAll = useReadAllAccountNotifications();
  const deleteOne = useDeleteAccountNotification();
  const pages = q.data?.pages ?? [];
  const items = useMemo(() => {
    const unique = new Map<string, AccountNotification>();
    for (const page of pages) {
      for (const item of page.notifications) {
        if (!unique.has(item.id)) unique.set(item.id, item);
      }
    }
    return [...unique.values()];
  }, [pages]);
  const unread = pages[0]?.unreadCount ?? 0;
  const totalCount = pages[0]?.totalCount ?? 0;
  const refresh = () =>
    qc.invalidateQueries({ queryKey: getListAccountNotificationsQueryKey() });

  useEffect(() => {
    if (!enabled || !accessToken) return;
    const socket = createTrackingSocket(accessToken);
    if (!socket) return;
    const onChanged = () => {
      void qc.invalidateQueries({ queryKey: getListAccountNotificationsQueryKey() });
    };
    socket.on('notifications:changed', onChanged);
    return () => {
      socket.off('notifications:changed', onChanged);
      socket.disconnect();
    };
  }, [accessToken, enabled, qc]);

  useFocusEffect(
    useCallback(() => {
      if (enabled) void q.refetch({ cancelRefetch: false });
    }, [enabled, q.refetch]),
  );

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

  const deleteNotification = async (id: string) => {
    setError(null);
    try {
      await deleteOne.mutateAsync({ notificationId: id });
      await refresh();
    } catch (e) {
      setError(errorMessage(e, d.t('تعذر حذف الإشعار.', 'Could not delete notification.')));
    }
  };

  const openNotification = async (item: AccountNotification) => {
    if (!item.readAt) {
      try {
        await readOne.mutateAsync({ notificationId: item.id });
        await refresh();
      } catch (e) {
        setError(errorMessage(e, d.t('تعذر تحديث الإشعار.', 'Could not update notification.')));
        return;
      }
    }
    navigateToNotification(item, locale, account.user.accountType);
  };

  const emptyTitle = category === 'all'
    ? d.t('لا توجد إشعارات', 'No notifications')
    : d.t(
        `لا توجد إشعارات في تصنيف ${notificationCategories.find((item) => item.id === category)?.ar ?? ''}`,
        `No ${notificationCategories.find((item) => item.id === category)?.en ?? ''} notifications`,
      );

  const renderEmpty = () => {
    if (q.isLoading) {
      return (
        <View style={notificationStyles.loading}>
          <ActivityIndicator size="large" color={c.primary} />
          <Text style={[s.body, { color: c.mutedForeground }]}>
            {d.t('جارٍ تحميل الإشعارات…', 'Loading notifications…')}
          </Text>
        </View>
      );
    }
    if (q.isError) {
      return (
        <ErrorState
          locale={locale}
          message={errorMessage(q.error, d.t('تعذر تحميل الإشعارات.', 'Could not load notifications.'))}
          onRetry={() => void q.refetch()}
        />
      );
    }
    return (
      <EmptyState
        locale={locale}
        icon="bell-sleep-outline"
        title={emptyTitle}
        body={d.t(
          'كل جديد عن طلباتك والعروض بيوصلك لهون.',
          'News about your orders and offers arrives here.',
        )}
      />
    );
  };

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => {
        const isUnread = !item.readAt;
        return (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${d.isArabic ? item.titleAr : item.titleEn}. ${d.t('عرض التفاصيل', 'Open details')}`}
            onPress={() => void openNotification(item)}
            style={[
              notificationStyles.card,
              {
                backgroundColor: isUnread ? c.secondary : c.card,
                borderColor: isUnread ? c.primary : c.border,
                flexDirection: d.row,
              },
            ]}
            testID={`notification-${item.id}`}
          >
            <View
              style={[
                notificationStyles.iconCircle,
                { backgroundColor: c.card, borderColor: c.border },
              ]}
            >
              <MaterialCommunityIcons
                name={notificationIcon(item)}
                size={20}
                color={
                  item.category === 'account' && !isUnread
                    ? c.successForeground
                    : isUnread ? c.primary : c.foreground
                }
              />
            </View>
            <View style={notificationStyles.cardBody}>
              <View style={[notificationStyles.titleRow, { flexDirection: d.row }]}>
                <Text
                  style={[
                    s.sectionTitle,
                    notificationStyles.cardTitle,
                    { color: c.foreground, textAlign: d.textAlign },
                  ]}
                >
                  {d.isArabic ? item.titleAr : item.titleEn}
                </Text>
                {isUnread ? <View style={[notificationStyles.unreadDot, { backgroundColor: c.primary }]} /> : null}
              </View>
              <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign }]}>
                {d.isArabic ? item.bodyAr : item.bodyEn}
              </Text>
              <View style={[notificationStyles.cardDivider, { backgroundColor: c.border }]} />
              <View style={[notificationStyles.cardFooter, { flexDirection: d.row }]}>
                <Text
                  style={[
                    s.hint,
                    notificationStyles.dateText,
                    { color: c.mutedForeground, textAlign: d.textAlign, writingDirection: d.writingDirection },
                  ]}
                >
                  {notificationDate(item.createdAt, locale)}
                </Text>
                <View style={[notificationStyles.actions, { flexDirection: d.row }]}>
                  {isUnread ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={d.t('تحديد كمقروء', 'Mark as read')}
                      disabled={readOne.isPending}
                      onPress={(event) => {
                        event.stopPropagation();
                        void markOne(item.id);
                      }}
                      style={[notificationStyles.readButton, { backgroundColor: c.card, borderColor: c.border }]}
                      testID={`notification-read-${item.id}`}
                    >
                      <MaterialCommunityIcons name="check" size={15} color={c.successForeground} />
                      <Text style={[notificationStyles.readButtonText, { color: c.foreground }]}>
                        {d.t('تحديد كمقروء', 'Mark as read')}
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={d.t('حذف الإشعار', 'Delete notification')}
                    disabled={deleteOne.isPending}
                    onPress={(event) => {
                      event.stopPropagation();
                      void deleteNotification(item.id);
                    }}
                    style={[notificationStyles.deleteButton, { backgroundColor: c.card, borderColor: c.border }]}
                    testID={`notification-delete-${item.id}`}
                  >
                    <MaterialCommunityIcons name="delete-outline" size={17} color={c.destructive} />
                  </Pressable>
                </View>
              </View>
            </View>
            <MaterialCommunityIcons
              name={d.isArabic ? 'chevron-left' : 'chevron-right'}
              size={20}
              color={isUnread ? c.foreground : c.mutedForeground}
            />
          </Pressable>
        );
      }}
      ListHeaderComponent={
        <View style={notificationStyles.headerContent}>
          <SectionHeader locale={locale} title={d.t('الإشعارات', 'Notifications')} onBack={onBack} />
          <View style={[notificationStyles.summaryRow, { flexDirection: d.row }]}>
            <Text style={[s.body, { color: c.foreground }]}>
              {d.isArabic ? `${unread} إشعارات غير مقروءة` : `${unread} unread notifications`}
            </Text>
            {unread > 0 ? (
              <Pressable
                accessibilityRole="button"
                disabled={readAll.isPending}
                onPress={() => void markAll()}
                style={[notificationStyles.markAllButton, { borderColor: c.border }]}
                testID="notifications-read-all"
              >
                <MaterialCommunityIcons name="check-all" size={17} color={c.primary} />
                <Text style={[notificationStyles.markAllText, { color: c.foreground }]}>
                  {d.t('تعليم الكل كمقروء', 'Mark all read')}
                </Text>
              </Pressable>
            ) : null}
          </View>
          <HorizontalRow
            rtl={d.isArabic}
            contentContainerStyle={notificationStyles.categoryTabs}
            testID="notification-categories"
          >
            {notificationCategories.map((item) => {
              const selected = category === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setCategory(item.id)}
                  style={[
                    notificationStyles.categoryTab,
                    {
                      backgroundColor: selected ? c.foreground : c.card,
                      borderColor: selected ? c.foreground : c.border,
                    },
                  ]}
                  testID={`notification-category-${item.id}`}
                >
                  <Text style={[notificationStyles.categoryText, { color: selected ? c.card : c.foreground }]}>
                    {d.isArabic ? item.ar : item.en}
                  </Text>
                </Pressable>
              );
            })}
          </HorizontalRow>
          <View style={[notificationStyles.resultRow, { flexDirection: d.row }]}>
            <Text style={[s.hint, { color: c.mutedForeground }]}>
              {d.isArabic ? `${items.length} من ${totalCount} إشعارات` : `${items.length} of ${totalCount} notifications`}
            </Text>
            {error ? <Text style={[s.hint, { color: c.destructive, textAlign: d.textAlign }]}>{error}</Text> : null}
          </View>
          {q.isError && items.length > 0 ? (
            <Notice
              locale={locale}
              tone="error"
              text={errorMessage(q.error, d.t('تعذر تحديث الإشعارات.', 'Could not refresh notifications.'))}
            />
          ) : null}
        </View>
      }
      ListEmptyComponent={renderEmpty}
      ListFooterComponent={
        <View style={notificationStyles.listFooter}>
          {q.isFetchingNextPage ? (
            <View style={notificationStyles.loadingMore}>
              <ActivityIndicator size="small" color={c.primary} />
              <Text style={[s.hint, { color: c.mutedForeground }]}>
                {d.t('جارٍ تحميل المزيد…', 'Loading more…')}
              </Text>
            </View>
          ) : q.hasNextPage ? (
            <Pressable
              accessibilityRole="button"
              disabled={q.isFetching}
              onPress={() => void q.fetchNextPage({ cancelRefetch: false })}
              style={[notificationStyles.loadMore, { borderColor: c.border }]}
              testID="notifications-load-more"
            >
              <Text style={[notificationStyles.loadMoreText, { color: c.foreground }]}>
                {d.t('تحميل المزيد', 'Load more')}
              </Text>
            </Pressable>
          ) : null}
          <PushCard always reason={d.t('منخبرك وين صار طلبك، حتى والتطبيق مسكّر.', 'We tell you where your order is, even while the app is closed.')} />
          <PreferenceToggles locale={locale} account={account} />
        </View>
      }
      contentContainerStyle={[
        notificationStyles.listContent,
        {
          paddingTop: 8,
          paddingBottom: Platform.OS === 'web' ? 118 : 104,
          flexGrow: 1,
        },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={q.isRefetching && !q.isFetchingNextPage}
          onRefresh={() => void q.refetch({ cancelRefetch: false })}
          tintColor={c.primary}
          colors={[c.primary]}
        />
      }
      onEndReached={() => {
        if (q.hasNextPage && !q.isFetching) void q.fetchNextPage({ cancelRefetch: false });
      }}
      onEndReachedThreshold={0.45}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      testID="notifications-list"
    />
  );
}

const notificationStyles = StyleSheet.create({
  listContent: { paddingHorizontal: 18, gap: 12, width: '100%', maxWidth: 596, alignSelf: 'center' },
  headerContent: { width: '100%', gap: 13, paddingBottom: 5 },
  summaryRow: { minHeight: 32, alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  markAllButton: { minHeight: 34, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 5 },
  markAllText: { fontFamily: 'Cairo_500Medium', fontSize: 9 },
  categoryTabs: { gap: 8, paddingVertical: 2 },
  categoryTab: { minWidth: 64, minHeight: 38, borderWidth: 1, borderRadius: 999, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center' },
  categoryText: { fontFamily: 'Cairo_500Medium', fontSize: 10 },
  resultRow: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  card: { width: '100%', alignSelf: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 22, padding: 14, gap: 9 },
  iconCircle: { width: 42, height: 42, borderRadius: 21, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  cardBody: { flex: 1, gap: 7 },
  titleRow: { alignItems: 'center', gap: 6 },
  cardTitle: { flex: 1, marginBottom: 0 },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  cardDivider: { height: StyleSheet.hairlineWidth, width: '100%', marginTop: 3 },
  cardFooter: { minHeight: 31, alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dateText: { writingDirection: 'ltr' },
  actions: { alignItems: 'center', gap: 6 },
  readButton: { minHeight: 30, borderWidth: StyleSheet.hairlineWidth, borderRadius: 999, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 3 },
  readButtonText: { fontFamily: 'Cairo_400Regular', fontSize: 8 },
  deleteButton: { width: 30, height: 30, borderWidth: StyleSheet.hairlineWidth, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  loading: { minHeight: 190, alignItems: 'center', justifyContent: 'center', gap: 10 },
  listFooter: { gap: 14, paddingTop: 6 },
  loadingMore: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  loadMore: { minHeight: 42, borderWidth: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  loadMoreText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
});
