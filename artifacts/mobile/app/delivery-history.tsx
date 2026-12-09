import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useGetCurrentUser, useListDeliveryAssignments } from '@workspace/api-client-react';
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
  openDeliveryDetails,
} from '@/components/delivery/DeliveryDashboardComponents';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

function errorStatus(error: unknown) {
  return error && typeof error === 'object' && 'status' in error
    ? Number((error as { status?: unknown }).status)
    : null;
}

export default function DeliveryHistoryScreen() {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const userQuery = useGetCurrentUser({
    query: { enabled: authenticated, retry: false },
  });
  const isAgent = userQuery.data?.user.accountType === 'delivery_agent';
  const assignmentsQuery = useListDeliveryAssignments({
    query: { enabled: isAgent, retry: false },
  });
  const history = useMemo(
    () =>
      (assignmentsQuery.data?.assignments ?? [])
        .filter((item) => item.status === 'delivered' || item.status === 'cancelled' || item.orderStatus === 'cancelled')
        .sort((a, b) => new Date(b.assignedAt).getTime() - new Date(a.assignedAt).getTime()),
    [assignmentsQuery.data?.assignments],
  );
  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 8);

  let content;
  if (!isSessionReady || (authenticated && userQuery.isLoading)) {
    content = (
      <View style={styles.state}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          {isArabic ? 'جارٍ التحقق من الحساب…' : 'Checking your account…'}
        </Text>
      </View>
    );
  } else if (!authenticated) {
    content = (
      <View style={[styles.state, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="account-lock-outline" size={34} color={colors.primary} />
        <Text style={[styles.title, { color: colors.foreground }]}>
          {isArabic ? 'سجّل الدخول لعرض سجل التوصيل' : 'Sign in to view delivery history'}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/login', params: { lang: locale, returnTo: 'delivery-history' } })}
          style={[styles.action, { backgroundColor: colors.foreground }]}
          testID="delivery-history-login"
        >
          <Text style={[styles.actionText, { color: colors.card }]}>{isArabic ? 'تسجيل الدخول' : 'Sign in'}</Text>
        </Pressable>
      </View>
    );
  } else if (userQuery.isError || !isAgent) {
    content = (
      <View style={[styles.state, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="shield-lock-outline" size={34} color={colors.primary} />
        <Text style={[styles.title, { color: colors.foreground }]}>
          {isArabic ? 'هذه الصفحة لمندوبي التوصيل النشطين فقط' : 'This page is for active delivery agents only'}
        </Text>
        {errorStatus(userQuery.error) !== 401 ? null : (
          <Text style={[styles.body, { color: colors.mutedForeground }]}>
            {isArabic ? 'انتهت الجلسة. سجّل الدخول مجددًا.' : 'Your session expired. Sign in again.'}
          </Text>
        )}
      </View>
    );
  } else if (assignmentsQuery.isLoading) {
    content = (
      <View style={styles.state}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          {isArabic ? 'جارٍ تحميل سجل التوصيل…' : 'Loading delivery history…'}
        </Text>
      </View>
    );
  } else if (assignmentsQuery.isError) {
    content = (
      <View style={[styles.state, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="cloud-alert-outline" size={32} color={colors.destructive} />
        <Text style={[styles.body, { color: colors.foreground }]}>
          {errorStatus(assignmentsQuery.error) === 403
            ? isArabic ? 'الحساب غير مفعّل لمهام التوصيل. راجع الإدارة.' : 'This account is not active for delivery work. Contact an administrator.'
            : isArabic ? 'تعذر تحميل سجل التوصيل.' : 'Could not load delivery history.'}
        </Text>
        {errorStatus(assignmentsQuery.error) === 403 ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={() => void assignmentsQuery.refetch()}
            style={[styles.action, { backgroundColor: colors.foreground }]}
            testID="delivery-history-retry"
          >
            <Text style={[styles.actionText, { color: colors.card }]}>
              {isArabic ? 'إعادة المحاولة' : 'Retry'}
            </Text>
          </Pressable>
        )}
      </View>
    );
  } else if (history.length === 0) {
    content = (
      <View style={[styles.state, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="history" size={31} color={colors.mutedForeground} />
        <Text style={[styles.title, { color: colors.foreground }]}>
          {isArabic ? 'لا توجد توصيلات سابقة' : 'No completed deliveries yet'}
        </Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          {isArabic ? 'ستظهر هنا الطلبات التي تم تسليمها أو إلغاؤها والمسندة إلى حسابك.' : 'Delivered or cancelled orders assigned to your account will appear here.'}
        </Text>
      </View>
    );
  } else {
    content = history.map((item) => (
      <DeliveryAssignmentCard
        key={item.id}
        assignment={item}
        locale={locale}
        onPress={() => openDeliveryDetails(item.orderId)}
      />
    ));
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topInset, borderBottomColor: colors.border, flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'العودة إلى لوحة التوصيل' : 'Back to delivery dashboard'}
          onPress={() => router.push('/delivery-dashboard')}
          style={[styles.headerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="delivery-history-back"
        >
          <MaterialCommunityIcons name={isArabic ? 'arrow-right' : 'arrow-left'} size={19} color={colors.foreground} />
        </Pressable>
        <View style={styles.headerTitleBlock}>
          <Text style={[styles.headerTitle, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
            {isArabic ? 'سجل التوصيلات' : 'Delivery history'}
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
            {isArabic ? 'الطلبات المسندة إلى حسابك فقط' : 'Only orders assigned to your account'}
          </Text>
        </View>
        <MaterialCommunityIcons name="history" size={22} color={colors.primary} />
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 90 }]}
        showsVerticalScrollIndicator={false}
      >
        {content}
      </ScrollView>
      <DeliveryBottomNavigation active="history" locale={locale} bottomInset={bottomInset} />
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
  headerTitle: { fontFamily: 'Cairo_700Bold', fontSize: 15 },
  headerSubtitle: { fontFamily: 'Cairo_400Regular', fontSize: 9 },
  content: {
    paddingTop: 18,
    paddingHorizontal: 18,
    gap: 12,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  state: {
    minHeight: 190,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  title: { fontFamily: 'Cairo_700Bold', fontSize: 14, textAlign: 'center' },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18, textAlign: 'center' },
  action: {
    minHeight: 42,
    borderRadius: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
});
