import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  formatSypAmount,
  HONEYFLOW_CURRENCY,
  useGetCurrentUser,
  useListDeliveryAssignments,
  type DeliveryAgentAssignmentItem,
} from '@workspace/api-client-react';
import { router } from 'expo-router';
import { useMemo } from 'react';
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
  openDeliveryDetails,
} from '@/components/delivery/DeliveryDashboardComponents';
import { HoneyFlowMark } from '@/components/HoneyFlowMark';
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
  icon: 'cash' | 'package-variant-closed' | 'truck-fast-outline' | 'check-circle-outline';
  label: string;
  value: string;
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

export default function DeliveryDashboardScreen() {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const { accessToken, isSessionReady, saveSession } = useAuth();

  const authenticated = isSessionReady && Boolean(accessToken);
  const userQuery = useGetCurrentUser({
    query: { enabled: authenticated, retry: false },
  });
  const user = userQuery.data?.user;
  const isDeliveryAgent = user?.accountType === 'delivery_agent';
  const assignmentsQuery = useListDeliveryAssignments({
    query: { enabled: isDeliveryAgent, retry: false, refetchInterval: 20_000 },
  });
  const assignments = assignmentsQuery.data?.assignments ?? [];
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
              {isArabic ? 'الله يعطيك العافية' : 'Have a good shift'}
            </Text>
          </View>
          <View style={[styles.roleBadge, { backgroundColor: colors.secondary }]}>
            <Text style={[styles.roleText, { color: colors.secondaryForeground }]}>
              {isArabic ? 'مندوب' : 'Agent'}
            </Text>
          </View>
        </View>

        <View style={styles.statsGrid}>
          <StatCard icon="package-variant-closed" label={isArabic ? 'ناطرينك بالمتجر' : 'At the store'} value={String(pickupCount)} />
          <StatCard icon="truck-fast-outline" label={isArabic ? 'معك بالطريق' : 'On the way'} value={String(inProgressCount)} />
          <StatCard icon="check-circle-outline" label={isArabic ? 'وصّلت اليوم' : 'Delivered today'} value={String(assignmentsQuery.data?.deliveredToday ?? 0)} />
          <StatCard icon="cash" label={isArabic ? 'كاش معك للمتجر' : 'Cash for the store'} value={formatSypAmount(assignmentsQuery.data?.cashSyp ?? '0', locale).replace(isArabic ? HONEYFLOW_CURRENCY.symbolAr : HONEYFLOW_CURRENCY.nameEn, '').trim()} />
        </View>

        <View style={[styles.sectionHeading, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            {isArabic ? 'طلباتك هلأ' : 'Your orders now'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/delivery-history')}
            testID="delivery-dashboard-history"
          >
            <Text style={[styles.sectionAction, { color: colors.primary }]}>
              {isArabic ? 'اللي وصّلتهم' : 'Delivery history'}
            </Text>
          </Pressable>
        </View>
        {activeAssignments.length > 0 ? (
          activeAssignments.map((item: DeliveryAgentAssignmentItem, index) => (
            <DeliveryAssignmentCard
              key={item.id}
              assignment={item}
              locale={locale}
              featured={index === 0}
              onPress={() => openDeliveryDetails(item.orderId)}
            />
          ))
        ) : (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="check-circle-outline" size={25} color={colors.successForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              {isArabic ? 'ما معك طلبات هلأ' : 'No orders right now'}
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              {isArabic ? 'أول ما المتجر يسلّمك طلب بيطلعلك هون لحاله.' : 'A new order appears here by itself once the store gives it to you.'}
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
          <HoneyFlowMark size={40} />
          <View>
            <Text style={[styles.brandTitle, { color: colors.foreground }]}>{isArabic ? 'عسل إسراء الملكي' : 'Esraa Royal Honey'}</Text>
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
  brandTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 14, lineHeight: 19 },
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
  pageTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 21, lineHeight: 31 },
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
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16 },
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
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 15, textAlign: 'center' },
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
