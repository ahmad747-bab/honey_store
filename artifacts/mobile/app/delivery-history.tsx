import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  getDeliveryHistory,
  getGetDeliveryHistoryQueryKey,
  useGetCurrentUser,
  type DeliveryHistoryItem,
  type GetDeliveryHistoryParams,
} from '@workspace/api-client-react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import {
  DeliveryBottomNavigation,
  openDeliveryDetails,
} from '@/components/delivery/DeliveryDashboardComponents';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

type HistoryFilter = NonNullable<GetDeliveryHistoryParams['status']>;
type DatePreset = 'all' | 'today' | 'last7' | 'last30' | 'custom';
type DateRange = {
  preset: DatePreset;
  from?: string;
  to?: string;
  label?: string;
};

function errorStatus(error: unknown) {
  return error && typeof error === 'object' && 'status' in error
    ? Number((error as { status?: unknown }).status)
    : null;
}

function createLocalDateRange(preset: Exclude<DatePreset, 'all' | 'custom'>) {
  const now = new Date();
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  if (preset === 'last7') from.setDate(from.getDate() - 6);
  if (preset === 'last30') from.setDate(from.getDate() - 29);
  return { from: from.toISOString(), to: now.toISOString() };
}

function parseLocalDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatHistoryDate(value: Date | string, locale: 'ar' | 'en') {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { date: locale === 'ar' ? 'التاريخ غير متاح' : 'Date unavailable', time: '' };
  }
  const language = locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-US';
  return {
    date: new Intl.DateTimeFormat(language, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date),
    time: new Intl.DateTimeFormat(language, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date),
  };
}

function historyStatusLabel(status: DeliveryHistoryItem['status'], locale: 'ar' | 'en') {
  if (status === 'delivered') return locale === 'ar' ? 'تم التسليم' : 'Delivered';
  return locale === 'ar' ? 'ملغي' : 'Cancelled';
}

function HistoryStat({
  icon,
  label,
  value,
  tone,
}: {
  icon: 'clipboard-list-outline' | 'check-circle-outline' | 'alert-circle-outline';
  label: string;
  value: number | undefined;
  tone: 'neutral' | 'success' | 'danger';
}) {
  const colors = useOnboardingColors();
  const valueColor =
    tone === 'success'
      ? colors.successForeground
      : tone === 'danger'
        ? colors.destructive
        : colors.foreground;
  return (
    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <MaterialCommunityIcons name={icon} size={18} color={valueColor} />
      <Text style={[styles.statValue, { color: valueColor }]}>{value ?? '—'}</Text>
      <Text numberOfLines={2} style={[styles.statLabel, { color: colors.mutedForeground }]}>
        {label}
      </Text>
    </View>
  );
}

function HistoryFilterChip({
  active,
  label,
  count,
  onPress,
}: {
  active: boolean;
  label: string;
  count: number;
  onPress: () => void;
}) {
  const colors = useOnboardingColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        styles.filterChip,
        {
          backgroundColor: active ? colors.foreground : colors.card,
          borderColor: active ? colors.foreground : colors.border,
        },
      ]}
    >
      <Text style={[styles.filterText, { color: active ? colors.card : colors.foreground }]}>
        {label}
      </Text>
      <Text style={[styles.filterCount, { color: active ? colors.card : colors.mutedForeground }]}>
        {count}
      </Text>
    </Pressable>
  );
}

function HistoryCard({
  item,
  locale,
  onPress,
}: {
  item: DeliveryHistoryItem;
  locale: 'ar' | 'en';
  onPress: () => void;
}) {
  const colors = useOnboardingColors();
  const isArabic = locale === 'ar';
  const delivered = item.status === 'delivered';
  const location = [
    locale === 'ar' ? item.cityAr : item.cityEn,
    item.area,
    item.street,
  ]
    .filter(Boolean)
    .join(isArabic ? '، ' : ', ');
  const date = formatHistoryDate(item.finalizedAt, locale);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        isArabic
          ? `الطلب ${item.orderReference}، ${historyStatusLabel(item.status, locale)}، عرض التفاصيل`
          : `Order ${item.orderReference}, ${historyStatusLabel(item.status, locale)}, view details`
      }
      onPress={onPress}
      style={[styles.historyCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      testID={`delivery-history-order-${item.orderId}`}
    >
      <View style={[styles.cardHeading, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <Text style={[styles.reference, { color: colors.foreground }]}>{item.orderReference}</Text>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: delivered ? colors.success : colors.muted },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              { color: delivered ? colors.successForeground : colors.mutedForeground },
            ]}
          >
            {historyStatusLabel(item.status, locale)}
          </Text>
        </View>
      </View>
      <View style={[styles.metaRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <MaterialCommunityIcons name="account-outline" size={17} color={colors.mutedForeground} />
        <Text
          numberOfLines={1}
          style={[
            styles.recipient,
            { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' },
          ]}
        >
          {item.recipientName}
        </Text>
      </View>
      <View style={[styles.metaRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <MaterialCommunityIcons name="map-marker-outline" size={17} color={colors.mutedForeground} />
        <Text
          numberOfLines={2}
          style={[
            styles.location,
            { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' },
          ]}
        >
          {location || (isArabic ? 'العنوان غير متاح' : 'Address unavailable')}
        </Text>
      </View>
      <View style={[styles.dateRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <Text style={[styles.dateText, { color: colors.mutedForeground }]}>{date.date}</Text>
        <Text style={[styles.dateText, { color: colors.mutedForeground }]}>
          {date.time
            ? isArabic
              ? delivered
                ? `وقت التسليم: ${date.time}`
                : `وقت الإلغاء: ${date.time}`
              : delivered
                ? `Completed: ${date.time}`
                : `Cancelled: ${date.time}`
            : isArabic
              ? 'لم يكتمل التسليم'
              : 'Not delivered'}
        </Text>
      </View>
      <View
        style={[
          styles.detailsButton,
          { borderColor: colors.border, flexDirection: isArabic ? 'row-reverse' : 'row' },
        ]}
      >
        <Text style={[styles.detailsText, { color: colors.foreground }]}>
          {isArabic ? 'عرض التفاصيل' : 'View details'}
        </Text>
        <MaterialCommunityIcons
          name={isArabic ? 'arrow-left' : 'arrow-right'}
          size={17}
          color={colors.foreground}
        />
      </View>
    </Pressable>
  );
}

export default function DeliveryHistoryScreen() {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const { accessToken, isSessionReady, saveSession } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dateRange, setDateRange] = useState<DateRange>({ preset: 'all' });
  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);
  const hasFocusedRef = useRef(false);

  const userQuery = useGetCurrentUser({
    query: { enabled: authenticated, retry: false },
  });
  const isAgent = userQuery.data?.user.accountType === 'delivery_agent';
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(searchText.trim()), 350);
    return () => clearTimeout(timeout);
  }, [searchText]);

  const queryParams = useMemo<GetDeliveryHistoryParams>(
    () => ({
      status: filter,
      limit: 20,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(dateRange.from ? { from: dateRange.from } : {}),
      ...(dateRange.to ? { to: dateRange.to } : {}),
    }),
    [dateRange.from, dateRange.to, debouncedSearch, filter],
  );
  const historyQuery = useInfiniteQuery({
    queryKey: [...getGetDeliveryHistoryQueryKey(queryParams), 'infinite'],
    queryFn: ({ pageParam }) =>
      getDeliveryHistory({
        ...queryParams,
        cursor: pageParam ?? undefined,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: authenticated && isAgent,
    retry: false,
  });
  useFocusEffect(
    useCallback(() => {
      if (hasFocusedRef.current && authenticated && isAgent) {
        void historyQuery.refetch({ cancelRefetch: false });
      }
      hasFocusedRef.current = true;
    }, [authenticated, historyQuery.refetch, isAgent]),
  );

  const pages = historyQuery.data?.pages ?? [];
  const history = useMemo(() => {
    const unique = new Map<string, DeliveryHistoryItem>();
    for (const page of pages) {
      for (const item of page.items) {
        if (!unique.has(item.assignmentId)) unique.set(item.assignmentId, item);
      }
    }
    return [...unique.values()];
  }, [pages]);
  const statistics = pages[0]?.statistics;
  const totalCount = pages[0]?.totalCount ?? 0;
  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 8);

  const openLogin = async (sessionExpired = false) => {
    if (sessionExpired && accessToken) await saveSession(null);
    router.push({
      pathname: '/login',
      params: { lang: locale, returnTo: 'delivery-history' },
    });
  };

  const chooseDatePreset = (preset: Exclude<DatePreset, 'custom'>) => {
    setDateError(null);
    if (preset === 'all') {
      setDateRange({ preset: 'all' });
    } else {
      setDateRange({ preset, ...createLocalDateRange(preset) });
    }
    setDateModalVisible(false);
  };

  const applyCustomDateRange = () => {
    const fromDate = parseLocalDate(customFrom);
    const throughDate = parseLocalDate(customTo);
    if (!fromDate || !throughDate) {
      setDateError(
        isArabic
          ? 'أدخل تاريخ البداية والنهاية بصيغة YYYY-MM-DD.'
          : 'Enter both dates in YYYY-MM-DD format.',
      );
      return;
    }
    if (fromDate > throughDate) {
      setDateError(
        isArabic
          ? 'يجب أن يسبق تاريخ البداية تاريخ النهاية أو يساويه.'
          : 'The start date must be on or before the end date.',
      );
      return;
    }
    const untilExclusive = new Date(throughDate);
    untilExclusive.setDate(untilExclusive.getDate() + 1);
    setDateRange({
      preset: 'custom',
      from: fromDate.toISOString(),
      to: untilExclusive.toISOString(),
      label: `${customFrom} – ${customTo}`,
    });
    setDateError(null);
    setDateModalVisible(false);
    Keyboard.dismiss();
  };

  const dateRangeLabel =
    dateRange.preset === 'today'
      ? isArabic ? 'اليوم' : 'Today'
      : dateRange.preset === 'last7'
        ? isArabic ? 'آخر 7 أيام' : 'Last 7 days'
        : dateRange.preset === 'last30'
          ? isArabic ? 'آخر 30 يومًا' : 'Last 30 days'
          : dateRange.preset === 'custom'
            ? dateRange.label ?? (isArabic ? 'فترة مخصصة' : 'Custom range')
            : isArabic ? 'كل الفترات' : 'All dates';

  const statsHeader = authenticated && isAgent && !userQuery.isError ? (
    <View style={styles.listHeader}>
      <View style={[styles.statsRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <HistoryStat
          icon="clipboard-list-outline"
          label={isArabic ? 'إجمالي التوصيلات' : 'Total deliveries'}
          value={statistics?.total}
          tone="neutral"
        />
        <HistoryStat
          icon="check-circle-outline"
          label={isArabic ? 'تم التسليم' : 'Delivered'}
          value={statistics?.delivered}
          tone="success"
        />
        <HistoryStat
          icon="alert-circle-outline"
          label={isArabic ? 'تعذر التسليم' : 'Failed delivery'}
          value={statistics?.failedDelivery}
          tone="danger"
        />
      </View>

      <View
        style={[
          styles.searchBox,
          { backgroundColor: colors.card, borderColor: colors.border, flexDirection: isArabic ? 'row-reverse' : 'row' },
        ]}
      >
        <MaterialCommunityIcons name="magnify" size={20} color={colors.mutedForeground} />
        <TextInput
          accessibilityLabel={isArabic ? 'البحث برقم الطلب' : 'Search by order reference'}
          autoCapitalize="characters"
          autoCorrect={false}
          onChangeText={setSearchText}
          placeholder={isArabic ? 'ابحث برقم الطلب (مثال: HF-2026-1041)' : 'Search order reference'}
          placeholderTextColor={colors.mutedForeground}
          returnKeyType="search"
          style={[
            styles.searchInput,
            {
              color: colors.foreground,
              textAlign: isArabic ? 'right' : 'left',
              writingDirection: isArabic ? 'rtl' : 'ltr',
            },
          ]}
          value={searchText}
          testID="delivery-history-search"
        />
        {searchText.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isArabic ? 'مسح البحث' : 'Clear search'}
            onPress={() => setSearchText('')}
            testID="delivery-history-clear-search"
          >
            <MaterialCommunityIcons name="close-circle" size={19} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.filters,
          { flexDirection: isArabic ? 'row-reverse' : 'row' },
        ]}
      >
        {([
          { id: 'all', label: isArabic ? 'الكل' : 'All', count: statistics?.total ?? 0 },
          { id: 'delivered', label: isArabic ? 'تم التسليم' : 'Delivered', count: statistics?.delivered ?? 0 },
          { id: 'failed_delivery', label: isArabic ? 'تعذر التسليم' : 'Failed', count: statistics?.failedDelivery ?? 0 },
          { id: 'cancelled', label: isArabic ? 'ملغي' : 'Cancelled', count: statistics?.cancelled ?? 0 },
        ] as Array<{ id: HistoryFilter; label: string; count: number }>).map((option) => (
          <HistoryFilterChip
            key={option.id}
            active={filter === option.id}
            label={option.label}
            count={option.count}
            onPress={() => setFilter(option.id)}
          />
        ))}
      </ScrollView>

      <View style={[styles.resultsRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <Text style={[styles.resultsText, { color: colors.mutedForeground }]}>
          {isArabic
            ? `عرض ${history.length} من ${totalCount} توصيلات`
            : `Showing ${history.length} of ${totalCount} deliveries`}
        </Text>
        <Text
          numberOfLines={1}
          style={[styles.rangeText, { color: colors.mutedForeground, textAlign: isArabic ? 'left' : 'right' }]}
        >
          {dateRangeLabel}
        </Text>
      </View>
      {filter === 'failed_delivery' ? (
        <Text style={[styles.modelNotice, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
          {isArabic
            ? 'نموذج الحالات الحالي لا يسجل حالة مستقلة لتعذر التسليم.'
            : 'The current status model does not record failed delivery separately.'}
        </Text>
      ) : null}
      {historyQuery.isError && history.length > 0 ? (
        <Pressable
          onPress={() => void historyQuery.refetch()}
          style={[styles.staleNotice, { backgroundColor: colors.muted }]}
        >
          <Text style={[styles.modelNotice, { color: colors.destructive }]}>
            {isArabic ? 'تعذر تحديث النتائج. اضغط لإعادة المحاولة.' : 'Could not refresh results. Tap to retry.'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  ) : null;

  const renderEmpty = () => {
    let icon: 'account-lock-outline' | 'shield-lock-outline' | 'history' | 'magnify' | 'cloud-alert-outline' = 'history';
    let title = '';
    let message = '';
    let actionLabel: string | null = null;
    let onAction: (() => void) | null = null;
    const historyError = errorStatus(historyQuery.error);
    const userError = errorStatus(userQuery.error);

    if (!isSessionReady || (authenticated && userQuery.isLoading)) {
      return (
        <View style={styles.state}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.body, { color: colors.mutedForeground }]}>
            {isArabic ? 'جارٍ التحقق من الحساب…' : 'Checking account…'}
          </Text>
        </View>
      );
    }

    if (!authenticated || userError === 401 || historyError === 401) {
      icon = 'account-lock-outline';
      title = isArabic ? 'تسجيل الدخول مطلوب' : 'Sign-in required';
      message = isArabic
        ? 'سجّل الدخول بحساب مندوب نشط لعرض سجل التوصيلات.'
        : 'Sign in with an active delivery-agent account to view its history.';
      actionLabel = isArabic ? 'تسجيل الدخول' : 'Sign in';
      onAction = () => void openLogin(userError === 401 || historyError === 401);
    } else if (userQuery.isError || !isAgent || historyError === 403) {
      icon = 'shield-lock-outline';
      title = isArabic ? 'هذه الصفحة لمندوبي التوصيل النشطين فقط' : 'Active delivery-agent access required';
      message = isArabic
        ? 'لا يمكن لهذا الحساب الوصول إلى سجل التوصيلات.'
        : 'This account cannot access delivery history.';
      actionLabel = isArabic ? 'العودة إلى الطلبات' : 'Back to orders';
      onAction = () => router.replace('/delivery-dashboard');
    } else if (historyQuery.isLoading) {
      return (
        <View style={styles.state}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.body, { color: colors.mutedForeground }]}>
            {isArabic ? 'جارٍ تحميل سجل التوصيل…' : 'Loading delivery history…'}
          </Text>
        </View>
      );
    } else if (historyQuery.isError) {
      icon = 'cloud-alert-outline';
      title = isArabic ? 'تعذر تحميل سجل التوصيل' : 'Could not load delivery history';
      message = isArabic
        ? 'تحقق من اتصالك ثم أعد المحاولة.'
        : 'Check your connection and retry.';
      actionLabel = isArabic ? 'إعادة المحاولة' : 'Retry';
      onAction = () => void historyQuery.refetch();
    } else if (debouncedSearch) {
      icon = 'magnify';
      title = isArabic ? 'لا توجد نتائج مطابقة لبحثك' : 'No matching results';
      message = isArabic ? 'جرّب رقم طلب آخر أو امسح البحث.' : 'Try another order reference or clear the search.';
    } else if (filter === 'failed_delivery') {
      title = isArabic ? 'لا توجد حالات تعذر تسليم مسجلة' : 'No failed deliveries recorded';
      message = isArabic
        ? 'نموذج الحالات الحالي لا يتضمن حالة تعذر التسليم.'
        : 'The current delivery model does not include a failed-delivery status.';
    } else if (filter !== 'all') {
      title = isArabic ? 'لا توجد توصيلات بهذا التصنيف' : 'No deliveries in this filter';
      message = isArabic ? 'اختر تصنيفًا آخر لعرض سجل التوصيلات.' : 'Choose another filter to view delivery history.';
    } else if (dateRange.preset !== 'all') {
      title = isArabic ? 'لا توجد توصيلات في هذه الفترة' : 'No deliveries in this date range';
      message = isArabic ? 'غيّر الفترة أو اعرض كل السجل.' : 'Change the date range or show all history.';
    } else {
      title = isArabic ? 'لا توجد توصيلات في سجلك حتى الآن' : 'No delivery history yet';
      message = isArabic
        ? 'ستظهر هنا الطلبات التي تم تسليمها أو إلغاؤها والمسندة إلى حسابك.'
        : 'Delivered or cancelled orders assigned to your account will appear here.';
    }

    return (
      <View style={[styles.state, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name={icon} size={32} color={colors.primary} />
        <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>{message}</Text>
        {actionLabel && onAction ? (
          <Pressable
            accessibilityRole="button"
            onPress={onAction}
            style={[styles.action, { backgroundColor: colors.foreground }]}
            testID="delivery-history-retry"
          >
            <Text style={[styles.actionText, { color: colors.card }]}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  const refreshHistory = () => {
    if (historyQuery.isFetching) return;
    if (authenticated) void userQuery.refetch();
    if (isAgent) void historyQuery.refetch({ cancelRefetch: false });
  };

  const filterOptions = [
    { preset: 'all' as const, label: isArabic ? 'كل الفترات' : 'All dates' },
    { preset: 'today' as const, label: isArabic ? 'اليوم' : 'Today' },
    { preset: 'last7' as const, label: isArabic ? 'آخر 7 أيام' : 'Last 7 days' },
    { preset: 'last30' as const, label: isArabic ? 'آخر 30 يومًا' : 'Last 30 days' },
  ];

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: topInset,
            borderBottomColor: colors.border,
            flexDirection: isArabic ? 'row-reverse' : 'row',
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'العودة إلى لوحة التوصيل' : 'Back to delivery dashboard'}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/delivery-dashboard')}
          style={[styles.headerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="delivery-history-back"
        >
          <MaterialCommunityIcons name={isArabic ? 'arrow-right' : 'arrow-left'} size={19} color={colors.foreground} />
        </Pressable>
        <View style={styles.headerTitleBlock}>
          <Text style={[styles.headerTitle, { color: colors.foreground, textAlign: 'center' }]}>
            {isArabic ? 'سجل التوصيلات' : 'Delivery history'}
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.mutedForeground, textAlign: 'center' }]}>
            {isArabic ? 'الطلبات المسندة إلى حسابك فقط' : 'Only orders assigned to your account'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'تصفية حسب التاريخ' : 'Filter by date'}
          disabled={!isAgent}
          onPress={() => setDateModalVisible(true)}
          style={[styles.headerButton, { backgroundColor: colors.card, borderColor: colors.border, opacity: isAgent ? 1 : 0.5 }]}
          testID="delivery-history-date-filter"
        >
          <MaterialCommunityIcons name="calendar-month-outline" size={19} color={colors.foreground} />
        </Pressable>
      </View>

      <FlatList
        data={history}
        keyExtractor={(item) => item.assignmentId}
        renderItem={({ item }) => (
          <HistoryCard
            item={item}
            locale={locale}
            onPress={() => openDeliveryDetails(item.orderId)}
          />
        )}
        ListHeaderComponent={statsHeader ?? undefined}
        ListEmptyComponent={renderEmpty}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListFooterComponent={
          historyQuery.isFetchingNextPage ? (
            <View style={styles.footerLoading}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.body, { color: colors.mutedForeground }]}>
                {isArabic ? 'جارٍ تحميل المزيد…' : 'Loading more…'}
              </Text>
            </View>
          ) : historyQuery.hasNextPage ? (
            <Pressable
              accessibilityRole="button"
              disabled={historyQuery.isFetching}
              onPress={() => void historyQuery.fetchNextPage({ cancelRefetch: false })}
              style={[styles.loadMore, { borderColor: colors.border }]}
              testID="delivery-history-load-more"
            >
              <Text style={[styles.loadMoreText, { color: colors.foreground }]}>
                {isArabic ? 'تحميل المزيد' : 'Load more'}
              </Text>
            </Pressable>
          ) : undefined
        }
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: bottomInset + 92 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={
              authenticated &&
              (userQuery.isFetching || (historyQuery.isRefetching && !historyQuery.isFetchingNextPage))
            }
            onRefresh={refreshHistory}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        onEndReached={() => {
          if (historyQuery.hasNextPage && !historyQuery.isFetching) {
            void historyQuery.fetchNextPage({ cancelRefetch: false });
          }
        }}
        onEndReachedThreshold={0.35}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        testID="delivery-history-list"
      />
      <DeliveryBottomNavigation active="history" locale={locale} bottomInset={bottomInset} />

      <Modal
        animationType="fade"
        transparent
        visible={dateModalVisible}
        onRequestClose={() => setDateModalVisible(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isArabic ? 'إغلاق' : 'Close'}
            onPress={() => setDateModalVisible(false)}
            style={[styles.modalBackdrop, { backgroundColor: colors.foreground, opacity: 0.42 }]}
          />
          <View
            style={[
              styles.dateSheet,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                paddingBottom: Math.max(bottomInset, 18),
              },
            ]}
          >
            <View style={[styles.sheetHeading, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
                {isArabic ? 'تصفية حسب التاريخ' : 'Filter by date'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isArabic ? 'إغلاق' : 'Close'}
                onPress={() => setDateModalVisible(false)}
                style={styles.closeButton}
                testID="delivery-history-date-close"
              >
                <MaterialCommunityIcons name="close" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            <View style={styles.presetList}>
              {filterOptions.map((option) => (
                <Pressable
                  key={option.preset}
                  accessibilityRole="button"
                  onPress={() => chooseDatePreset(option.preset)}
                  style={[
                    styles.presetButton,
                    {
                      backgroundColor: dateRange.preset === option.preset ? colors.secondary : colors.card,
                      borderColor: colors.border,
                      flexDirection: isArabic ? 'row-reverse' : 'row',
                    },
                  ]}
                  testID={`delivery-history-date-${option.preset}`}
                >
                  <Text style={[styles.presetText, { color: colors.foreground }]}>{option.label}</Text>
                  {dateRange.preset === option.preset ? (
                    <MaterialCommunityIcons name="check" size={18} color={colors.primary} />
                  ) : null}
                </Pressable>
              ))}
            </View>
            <Text style={[styles.customRangeLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
              {isArabic ? 'فترة مخصصة' : 'Custom range'}
            </Text>
            <KeyboardAwareScrollViewCompat
              style={styles.dateInputsScroll}
              contentContainerStyle={styles.dateInputs}
              bottomOffset={26}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <TextInput
                accessibilityLabel={isArabic ? 'تاريخ البداية' : 'Start date'}
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={setCustomFrom}
                placeholder={isArabic ? 'من: YYYY-MM-DD' : 'From: YYYY-MM-DD'}
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.dateInput,
                  { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
                ]}
                value={customFrom}
                testID="delivery-history-date-from"
              />
              <TextInput
                accessibilityLabel={isArabic ? 'تاريخ النهاية' : 'End date'}
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={setCustomTo}
                placeholder={isArabic ? 'إلى: YYYY-MM-DD' : 'To: YYYY-MM-DD'}
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.dateInput,
                  { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
                ]}
                value={customTo}
                testID="delivery-history-date-to"
              />
            </KeyboardAwareScrollViewCompat>
            {dateError ? (
              <Text style={[styles.dateError, { color: colors.destructive, textAlign: isArabic ? 'right' : 'left' }]}>
                {dateError}
              </Text>
            ) : null}
            <View style={[styles.sheetActions, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
              <Pressable
                accessibilityRole="button"
                onPress={applyCustomDateRange}
                style={[styles.applyButton, { backgroundColor: colors.foreground }]}
                testID="delivery-history-date-apply"
              >
                <Text style={[styles.actionText, { color: colors.card }]}>
                  {isArabic ? 'تطبيق الفترة' : 'Apply range'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => chooseDatePreset('all')}
                style={[styles.clearDateButton, { borderColor: colors.border }]}
                testID="delivery-history-date-clear"
              >
                <Text style={[styles.clearDateText, { color: colors.foreground }]}>
                  {isArabic ? 'مسح' : 'Clear'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleBlock: { flex: 1 },
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 15 },
  headerSubtitle: { fontFamily: 'Cairo_400Regular', fontSize: 9 },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 20,
    alignSelf: 'stretch',
    width: '100%',
    maxWidth: 596,
  },
  listHeader: {
    paddingTop: 17,
    paddingHorizontal: 0,
    paddingBottom: 10,
    gap: 13,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  statsRow: { gap: 9 },
  statCard: {
    flex: 1,
    minHeight: 82,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 5,
    gap: 2,
  },
  statValue: { fontFamily: 'Cairo_700Bold', fontSize: 18, lineHeight: 23 },
  statLabel: { fontFamily: 'Cairo_400Regular', fontSize: 9, lineHeight: 14, textAlign: 'center' },
  searchBox: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, minHeight: 44, fontFamily: 'Cairo_400Regular', fontSize: 11 },
  filters: { gap: 8, paddingVertical: 1 },
  filterChip: {
    minHeight: 36,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  filterText: { fontFamily: 'Cairo_500Medium', fontSize: 10 },
  filterCount: { fontFamily: 'Cairo_600SemiBold', fontSize: 9 },
  resultsRow: { justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  resultsText: { fontFamily: 'Cairo_400Regular', fontSize: 10 },
  rangeText: { maxWidth: '55%', fontFamily: 'Cairo_400Regular', fontSize: 9 },
  modelNotice: { fontFamily: 'Cairo_400Regular', fontSize: 9, lineHeight: 15 },
  staleNotice: { padding: 8, borderRadius: 10 },
  state: {
    minHeight: 190,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 20,
    marginHorizontal: 0,
    marginTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 14, textAlign: 'center' },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18, textAlign: 'center' },
  action: {
    minHeight: 42,
    borderRadius: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
  historyCard: {
    width: '100%',
    maxWidth: 524,
    alignSelf: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 15,
    gap: 10,
  },
  cardHeading: { alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  reference: { fontFamily: 'Cairo_700Bold', fontSize: 14, writingDirection: 'ltr' },
  statusBadge: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  statusText: { fontFamily: 'Cairo_600SemiBold', fontSize: 9 },
  metaRow: { alignItems: 'center', gap: 7 },
  recipient: { flex: 1, fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  location: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 16 },
  dateRow: { alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  dateText: { fontFamily: 'Cairo_400Regular', fontSize: 9, writingDirection: 'ltr' },
  detailsButton: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  detailsText: { fontFamily: 'Cairo_700Bold', fontSize: 11 },
  separator: { height: 12 },
  footerLoading: { paddingVertical: 20, alignItems: 'center', gap: 7 },
  loadMore: {
    minHeight: 42,
    marginTop: 8,
    marginHorizontal: 0,
    borderWidth: 1,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
  },
  dateSheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 18,
    paddingHorizontal: 18,
    gap: 13,
  },
  sheetHeading: { justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { fontFamily: 'Cairo_700Bold', fontSize: 15 },
  closeButton: { padding: 6 },
  presetList: { gap: 7 },
  presetButton: {
    minHeight: 38,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  presetText: { fontFamily: 'Cairo_500Medium', fontSize: 10 },
  customRangeLabel: { fontFamily: 'Cairo_700Bold', fontSize: 11 },
  dateInputsScroll: { maxHeight: 108, flexGrow: 0 },
  dateInputs: { gap: 8 },
  dateInput: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  dateError: { fontFamily: 'Cairo_500Medium', fontSize: 10 },
  sheetActions: { gap: 9, paddingTop: 2 },
  applyButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearDateButton: {
    minWidth: 74,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearDateText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
});
