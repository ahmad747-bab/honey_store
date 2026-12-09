import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useGetCurrentUser,
  useListDeliveryAssignments,
  type DeliveryAgentAssignmentItem,
} from '@workspace/api-client-react';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DeliveryAssignmentCard,
  DeliveryBottomNavigation,
  isActiveAssignment,
  matchesAssignmentFilter,
  openDeliveryDetails,
  type DeliveryHistoryFilter,
} from '@/components/delivery/DeliveryDashboardComponents';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

function getErrorStatus(error: unknown) {
  return error && typeof error === 'object' && 'status' in error
    ? Number((error as { status?: unknown }).status)
    : null;
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: 'clipboard-list-outline' | 'package-variant-closed' | 'truck-fast-outline' | 'check-circle-outline';
  label: string;
  value: number;
}) {
  const colors = useOnboardingColors();
  return (
    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <MaterialCommunityIcons name={icon} size={20} color={colors.primary} />
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

function StatusFilter({
  active,
  label,
  onPress,
  testID,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
  testID: string;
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
          backgroundColor: active ? colors.secondary : colors.card,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
      testID={testID}
    >
      <Text style={[styles.filterText, { color: colors.foreground }]}>{label}</Text>
    </Pressable>
  );
}

export default function DeliveryDashboardScreen() {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const { accessToken, isSessionReady, saveSession } = useAuth();
  const [filter, setFilter] = useState<DeliveryHistoryFilter>('all');

  const authenticated = isSessionReady && Boolean(accessToken);
  const userQuery = useGetCurrentUser({
    query: { enabled: authenticated, retry: false },
  });
  const user = userQuery.data?.user;
  const isDeliveryAgent = user?.accountType === 'delivery_agent';
  const assignmentsQuery = useListDeliveryAssignments({
    query: { enabled: isDeliveryAgent, retry: false },
  });
  const assignments = assignmentsQuery.data?.assignments ?? [];
  const filteredAssignments = useMemo(
    () => assignments.filter((item) => matchesAssignmentFilter(item, filter)),
    [assignments, filter],
  );
  const activeAssignments = useMemo(
    () =>
      assignments
        .filter(isActiveAssignment)
        .sort((a, b) => {
          const aInTransit = a.status === 'out_for_delivery' || a.status === 'arrived';
          const bInTransit = b.status === 'out_for_delivery' || b.status === 'arrived';
          if (aInTransit !== bInTransit) return aInTransit ? -1 : 1;
          return new Date(a.assignedAt).getTime() - new Date(b.assignedAt).getTime();
        }),
    [assignments],
  );
  const firstActiveAssignment = activeAssignments[0];
  const pickupCount = assignments.filter(
    (item) =>
      item.orderStatus !== 'cancelled' &&
      (item.status === 'assigned' || item.status === 'preparing'),
  ).length;
  const inProgressCount = assignments.filter(
    (item) =>
      item.orderStatus !== 'cancelled' &&
      (item.status === 'out_for_delivery' || item.status === 'arrived'),
  ).length;
  const deliveredCount = assignments.filter(
    (item) => item.status === 'delivered' && item.orderStatus !== 'cancelled',
  ).length;
  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 8);

  const openLogin = async () => {
    if (accessToken && getErrorStatus(userQuery.error) === 401) {
      await saveSession(null);
    }
    router.push({
      pathname: '/login',
      params: { lang: locale, returnTo: 'delivery-dashboard' },
    });
  };

  const filters: Array<{ id: DeliveryHistoryFilter; label: string }> = [
    { id: 'all', label: isArabic ? 'الكل' : 'All' },
    { id: 'awaiting_pickup', label: isArabic ? 'بانتظار الاستلام' : 'Awaiting pickup' },
    { id: 'in_progress', label: isArabic ? 'قيد التوصيل' : 'In progress' },
    { id: 'delivered', label: isArabic ? 'تم التسليم' : 'Delivered' },
    { id: 'cancelled', label: isArabic ? 'الملغاة' : 'Cancelled' },
  ];

  const retryButton = (label: string, onPress: () => void, testID: string) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.retryButton, { backgroundColor: colors.foreground }]}
      testID={testID}
    >
      <Text style={[styles.retryText, { color: colors.card }]}>{label}</Text>
    </Pressable>
  );

  let dashboardContent;
  if (!isSessionReady || (authenticated && userQuery.isLoading)) {
    dashboardContent = (
      <View style={styles.stateCard}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
          {isArabic ? 'جارٍ التحقق من الحساب…' : 'Checking your account…'}
        </Text>
      </View>
    );
  } else if (!authenticated) {
    dashboardContent = (
      <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="account-lock-outline" size={34} color={colors.primary} />
        <Text style={[styles.stateTitle, { color: colors.foreground }]}>
          {isArabic ? 'تسجيل الدخول مطلوب' : 'Sign-in required'}
        </Text>
        <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
          {isArabic
            ? 'هذه اللوحة مخصصة لمندوبي التوصيل المسجلين والمعتمدين من الإدارة.'
            : 'This dashboard is for delivery agents created and approved by an administrator.'}
        </Text>
        {retryButton(isArabic ? 'تسجيل الدخول' : 'Sign in', () => void openLogin(), 'delivery-dashboard-login')}
      </View>
    );
  } else if (userQuery.isError) {
    const status = getErrorStatus(userQuery.error);
    const message =
      status === 401
        ? isArabic
          ? 'انتهت الجلسة. سجّل الدخول مجددًا للمتابعة.'
          : 'Your session expired. Sign in again to continue.'
        : isArabic
          ? 'تعذر تحميل بيانات الحساب. تحقق من الاتصال ثم أعد المحاولة.'
          : 'Could not load your account. Check your connection and retry.';
    dashboardContent = (
      <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="wifi-alert" size={32} color={colors.destructive} />
        <Text style={[styles.stateText, { color: colors.foreground }]}>{message}</Text>
        {status === 401
          ? retryButton(isArabic ? 'تسجيل الدخول' : 'Sign in', () => void openLogin(), 'delivery-dashboard-relogin')
          : retryButton(isArabic ? 'إعادة المحاولة' : 'Retry', () => void userQuery.refetch(), 'delivery-dashboard-retry-user')}
      </View>
    );
  } else if (!user || !isDeliveryAgent) {
    dashboardContent = (
      <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="shield-lock-outline" size={34} color={colors.primary} />
        <Text style={[styles.stateTitle, { color: colors.foreground }]}>
          {isArabic ? 'صلاحية غير كافية' : 'Access not available'}
        </Text>
        <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
          {isArabic
            ? 'لا يمكن فتح لوحة المندوب إلا بحساب مندوب توصيل نشط.'
            : 'Only an active delivery-agent account can open this dashboard.'}
        </Text>
      </View>
    );
  } else if (assignmentsQuery.isLoading) {
    dashboardContent = (
      <View style={styles.stateCard}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
          {isArabic ? 'جارٍ تحميل الطلبات المسندة…' : 'Loading assigned orders…'}
        </Text>
      </View>
    );
  } else if (assignmentsQuery.isError) {
    const status = getErrorStatus(assignmentsQuery.error);
    const message =
      status === 401
        ? isArabic
          ? 'انتهت الجلسة. سجّل الدخول مجددًا.'
          : 'Your session expired. Sign in again.'
        : status === 403
          ? isArabic
            ? 'الحساب غير مفعّل لمهام التوصيل. راجع الإدارة.'
            : 'This account is not active for delivery work. Contact an administrator.'
          : isArabic
            ? 'تعذر تحميل الطلبات. تحقق من الاتصال وأعد المحاولة.'
            : 'Could not load assigned orders. Check your connection and retry.';
    const action =
      status === 401
        ? retryButton(
            isArabic ? 'تسجيل الدخول' : 'Sign in',
            () => {
              void openLogin();
            },
            'delivery-dashboard-relogin',
          )
        : status === 403
          ? null
          : retryButton(
              isArabic ? 'إعادة المحاولة' : 'Retry',
              () => {
                void assignmentsQuery.refetch();
              },
              'delivery-dashboard-retry-assignments',
            );
    dashboardContent = (
      <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="cloud-alert-outline" size={32} color={colors.destructive} />
        <Text style={[styles.stateText, { color: colors.foreground }]}>{message}</Text>
        {action}
      </View>
    );
  } else {
    dashboardContent = (
      <>
        <View
          style={[
            styles.greetingCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              flexDirection: isArabic ? 'row-reverse' : 'row',
            },
          ]}
        >
          <View
            style={[
              styles.greetingIcon,
              { backgroundColor: colors.secondary },
            ]}
          >
            <MaterialCommunityIcons name="account-check-outline" size={23} color={colors.primary} />
          </View>
          <View style={styles.greetingTextBlock}>
            <Text style={[styles.greetingTitle, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
              {isArabic ? `مرحبًا، ${user.fullName}` : `Welcome, ${user.fullName}`}
            </Text>
            <Text style={[styles.greetingCaption, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
              {isArabic ? 'لوحة مهام التوصيل الخاصة بك' : 'Your delivery operations dashboard'}
            </Text>
          </View>
          <View style={[styles.roleBadge, { backgroundColor: colors.secondary }]}>
            <Text style={[styles.roleText, { color: colors.secondaryForeground }]}>
              {isArabic ? 'مندوب' : 'Agent'}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.availabilityCard,
            {
              backgroundColor: colors.secondary,
              borderColor: colors.border,
              flexDirection: isArabic ? 'row-reverse' : 'row',
            },
          ]}
        >
          <MaterialCommunityIcons name="information-outline" size={20} color={colors.accentForeground} />
          <View style={styles.availabilityCopy}>
            <Text style={[styles.availabilityTitle, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
              {isArabic ? 'إدارة التوفر غير متاحة بعد' : 'Availability controls are not available yet'}
            </Text>
            <Text style={[styles.availabilityText, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
              {isArabic
                ? 'لا يوفّر النظام حاليًا حفظ حالة متاح أو غير متاح. تعيين الطلبات يتم عبر الإدارة.'
                : 'The system does not currently save an available/unavailable status. Orders are assigned by an administrator.'}
            </Text>
          </View>
        </View>

        <View style={[styles.sectionHeading, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            {isArabic ? 'ملخص الطلبات' : 'Order summary'}
          </Text>
          <Text style={[styles.sectionAction, { color: colors.mutedForeground }]}>
            {isArabic ? 'من سجلاتك الفعلية' : 'From your assigned records'}
          </Text>
        </View>
        <View style={styles.statsGrid}>
          <StatCard icon="clipboard-list-outline" label={isArabic ? 'الطلبات المسندة' : 'Assigned'} value={assignments.length} />
          <StatCard icon="package-variant-closed" label={isArabic ? 'بانتظار الاستلام' : 'Awaiting pickup'} value={pickupCount} />
          <StatCard icon="truck-fast-outline" label={isArabic ? 'قيد التوصيل' : 'In progress'} value={inProgressCount} />
          <StatCard icon="check-circle-outline" label={isArabic ? 'تم التسليم' : 'Delivered'} value={deliveredCount} />
        </View>

        <View style={[styles.sectionHeading, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            {isArabic ? 'التوصيل النشط' : 'Active delivery'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/delivery-agent')}
            testID="delivery-dashboard-tracking"
          >
            <Text style={[styles.sectionAction, { color: colors.primary }]}>
              {isArabic ? 'إدارة التتبع والحالات' : 'Manage tracking and stages'}
            </Text>
          </Pressable>
        </View>
        {firstActiveAssignment ? (
          <DeliveryAssignmentCard
            assignment={firstActiveAssignment}
            locale={locale}
            featured
            onPress={() => openDeliveryDetails(firstActiveAssignment.orderId)}
          />
        ) : (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="check-circle-outline" size={24} color={colors.successForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              {isArabic ? 'لا توجد توصيلات نشطة' : 'No active deliveries'}
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              {isArabic ? 'ستظهر هنا الطلبات المسندة التي لم تُسلّم بعد.' : 'Assigned orders that are not yet delivered will appear here.'}
            </Text>
          </View>
        )}

        <View style={[styles.sectionHeading, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            {isArabic ? 'الطلبات المسندة' : 'Assigned orders'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/delivery-history')}
            testID="delivery-dashboard-history"
          >
            <Text style={[styles.sectionAction, { color: colors.primary }]}>
              {isArabic ? 'سجل التوصيلات' : 'Delivery history'}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filters, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}
        >
          {filters.map((item) => (
            <StatusFilter
              key={item.id}
              active={filter === item.id}
              label={item.label}
              onPress={() => setFilter(item.id)}
              testID={`delivery-filter-${item.id}`}
            />
          ))}
        </ScrollView>

        <Text style={[styles.modelNote, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
          {isArabic
            ? 'حالة «تعذر التسليم» غير موجودة في نموذج الحالات الحالي؛ نعرض الحالات المدعومة فقط.'
            : 'Failed delivery is not part of the current status model, so only supported statuses are shown.'}
        </Text>

        {filteredAssignments.length > 0 ? (
          filteredAssignments.map((item: DeliveryAgentAssignmentItem) => (
            <DeliveryAssignmentCard
              key={item.id}
              assignment={item}
              locale={locale}
              onPress={() => openDeliveryDetails(item.orderId)}
            />
          ))
        ) : (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={25} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              {assignments.length === 0
                ? isArabic ? 'لا توجد طلبات مسندة إليك' : 'No orders assigned'
                : isArabic ? 'لا توجد طلبات بهذا التصنيف' : 'No orders in this filter'}
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              {assignments.length === 0
                ? isArabic
                  ? 'ستظهر الطلبات هنا بعد أن تسند الإدارة طلبًا إلى حسابك.'
                  : 'Orders will appear here when an administrator assigns one to your account.'
                : isArabic
                  ? 'جرّب تصنيفًا آخر للاطلاع على طلباتك.'
                  : 'Choose another filter to view your assigned orders.'}
            </Text>
          </View>
        )}
      </>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: topInset,
            flexDirection: isArabic ? 'row-reverse' : 'row',
          },
        ]}
      >
        <View style={[styles.brand, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
          <View style={[styles.brandMark, { backgroundColor: colors.foreground }]}>
            <MaterialCommunityIcons name="hexagon-multiple-outline" size={20} color={colors.primary} />
          </View>
          <View>
            <Text style={[styles.brandTitle, { color: colors.foreground }]}>HoneyFlow</Text>
            <Text style={[styles.brandSubtitle, { color: colors.mutedForeground }]}>
              {isArabic ? 'مندوب التوصيل' : 'Delivery agent'}
            </Text>
          </View>
        </View>
        <View style={[styles.headerActions, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isArabic ? 'الإشعارات' : 'Notifications'}
            onPress={() => router.push({ pathname: '/account', params: { section: 'notifications' } })}
            style={[styles.headerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
            testID="delivery-dashboard-notifications"
          >
            <MaterialCommunityIcons name="bell-outline" size={19} color={colors.foreground} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isArabic ? 'الملف الشخصي' : 'Profile'}
            onPress={() => router.push({ pathname: '/account', params: { section: 'profile' } })}
            style={[styles.headerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
            testID="delivery-dashboard-profile"
          >
            <MaterialCommunityIcons name="account-outline" size={19} color={colors.foreground} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomInset + 92 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.pageTitle, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
          {isArabic ? 'لوحة التوصيل' : 'Delivery dashboard'}
        </Text>
        {dashboardContent}
      </ScrollView>

      <DeliveryBottomNavigation active="orders" locale={locale} bottomInset={bottomInset} />
    </View>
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
  },
  brand: { alignItems: 'center', gap: 9 },
  brandMark: {
    width: 37,
    height: 37,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 19 },
  brandSubtitle: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 15 },
  headerActions: { gap: 8 },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingTop: 17,
    paddingHorizontal: 18,
    gap: 13,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  pageTitle: { fontFamily: 'Cairo_700Bold', fontSize: 21, lineHeight: 31 },
  greetingCard: {
    minHeight: 75,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 14,
    alignItems: 'center',
    gap: 10,
  },
  greetingIcon: {
    width: 42,
    height: 42,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greetingTextBlock: { flex: 1 },
  greetingTitle: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  greetingCaption: { fontFamily: 'Cairo_400Regular', fontSize: 10, marginTop: 1 },
  roleBadge: {
    minHeight: 28,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
  },
  roleText: { fontFamily: 'Cairo_600SemiBold', fontSize: 10 },
  availabilityCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 12,
    alignItems: 'flex-start',
    gap: 9,
  },
  availabilityCopy: { flex: 1 },
  availabilityTitle: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
  availabilityText: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 17, marginTop: 3 },
  sectionHeading: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: { fontFamily: 'Cairo_700Bold', fontSize: 16 },
  sectionAction: { fontFamily: 'Cairo_500Medium', fontSize: 10 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  statCard: {
    width: '48%',
    minHeight: 101,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 19,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  statValue: { fontFamily: 'Cairo_700Bold', fontSize: 23, lineHeight: 30 },
  statLabel: { fontFamily: 'Cairo_500Medium', fontSize: 10, textAlign: 'center' },
  filters: { gap: 8, paddingVertical: 2 },
  filterChip: {
    minHeight: 38,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: 'Cairo_600SemiBold', fontSize: 10 },
  modelNote: { fontFamily: 'Cairo_400Regular', fontSize: 9, lineHeight: 15, marginTop: -5 },
  emptyCard: {
    minHeight: 126,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyTitle: { fontFamily: 'Cairo_700Bold', fontSize: 13, textAlign: 'center' },
  emptyText: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 17, textAlign: 'center' },
  stateCard: {
    minHeight: 190,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stateTitle: { fontFamily: 'Cairo_700Bold', fontSize: 15, textAlign: 'center' },
  stateText: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19, textAlign: 'center' },
  retryButton: {
    minHeight: 42,
    borderRadius: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  retryText: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
});
