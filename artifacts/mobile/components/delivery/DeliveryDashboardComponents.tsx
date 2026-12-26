import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatSypAmount, type DeliveryAgentAssignmentItem } from '@workspace/api-client-react';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';

type Locale = 'ar' | 'en';
type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function isActiveAssignment(item: DeliveryAgentAssignmentItem) {
  return (
    item.status !== 'delivered' &&
    item.status !== 'cancelled' &&
    item.orderStatus !== 'cancelled'
  );
}

export function assignmentStatusLabel(status: DeliveryAgentAssignmentItem['status'], locale: Locale) {
  const labels: Record<DeliveryAgentAssignmentItem['status'], { ar: string; en: string }> = {
    assigned: { ar: 'ناطرك بالمتجر', en: 'At the store' },
    preparing: { ar: 'ناطرك بالمتجر', en: 'At the store' },
    out_for_delivery: { ar: 'معك بالطريق', en: 'On the way' },
    arrived: { ar: 'وصلت عالعنوان', en: 'You arrived' },
    delivered: { ar: 'تم التسليم', en: 'Delivered' },
    cancelled: { ar: 'ملغي', en: 'Cancelled' },
  };
  return labels[status][locale];
}

function formatAssignedAt(value: Date | string, locale: Locale) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return locale === 'ar' ? 'وقت الإسناد غير متاح' : 'Assignment time unavailable';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

type AssignmentCardProps = {
  assignment: DeliveryAgentAssignmentItem;
  locale: Locale;
  onPress: () => void;
  featured?: boolean;
};

export function DeliveryAssignmentCard({
  assignment,
  locale,
  onPress,
  featured = false,
}: AssignmentCardProps) {
  const colors = useOnboardingColors();
  const isArabic = locale === 'ar';
  const statusTone =
    assignment.status === 'delivered'
      ? { backgroundColor: colors.success, color: colors.successForeground }
      : assignment.failed
        ? { backgroundColor: colors.muted, color: colors.destructive }
      : assignment.status === 'cancelled' || assignment.orderStatus === 'cancelled'
        ? { backgroundColor: colors.muted, color: colors.mutedForeground }
        : { backgroundColor: colors.secondary, color: colors.secondaryForeground };
  const statusLabel = assignment.failed ? (isArabic ? 'ما تسلّم' : 'Not delivered') : assignmentStatusLabel(assignment.status, locale);
  const city = isArabic ? assignment.cityAr : assignment.cityEn;
  const location = [city, assignment.area].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        isArabic
          ? `الطلب ${assignment.orderReference}، ${statusLabel}، عرض التفاصيل`
          : `Order ${assignment.orderReference}, ${statusLabel}, view details`
      }
      onPress={onPress}
      style={[
        styles.assignmentCard,
        {
          backgroundColor: colors.card,
          borderColor: featured ? colors.primary : colors.border,
        },
      ]}
      testID={`delivery-order-${assignment.orderId}`}
    >
      <View style={[styles.cardHeading, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <Text style={[styles.reference, { color: colors.foreground }]}>
          {assignment.orderReference}
        </Text>
        <View style={[styles.statusBadge, { backgroundColor: statusTone.backgroundColor }]}>
          <Text style={[styles.statusText, { color: statusTone.color }]}>
            {statusLabel}
          </Text>
        </View>
      </View>

      <View style={[styles.metaRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <MaterialCommunityIcons name="account-outline" size={17} color={colors.mutedForeground} />
        <Text
          numberOfLines={1}
          style={[
            styles.metaText,
            { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' },
          ]}
        >
          {assignment.recipientName}
        </Text>
      </View>

      <View style={[styles.metaRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <MaterialCommunityIcons name="map-marker-outline" size={17} color={colors.mutedForeground} />
        <Text
          numberOfLines={1}
          style={[
            styles.metaText,
            { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' },
          ]}
        >
          {location || (isArabic ? 'موقع التوصيل غير متاح' : 'Delivery location unavailable')}
        </Text>
      </View>

      <View style={[styles.metaRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <MaterialCommunityIcons name="cash" size={17} color={Number(assignment.dueSyp) > 0 ? colors.primary : colors.mutedForeground} />
        <Text style={[styles.metaText, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
          {Number(assignment.dueSyp) > 0
            ? isArabic ? `بتستلم كاش ${formatSypAmount(assignment.dueSyp, locale)}` : `Collect ${formatSypAmount(assignment.dueSyp, locale)} in cash`
            : isArabic ? 'ما بتاخد كاش' : 'Take no cash'}
        </Text>
      </View>

      <View style={[styles.metaRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <MaterialCommunityIcons name="clock-outline" size={16} color={colors.mutedForeground} />
        <Text
          style={[
            styles.dateText,
            { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' },
          ]}
        >
          {isArabic ? 'انضاف إلك ' : 'Assigned '}
          {formatAssignedAt(assignment.assignedAt, locale)}
        </Text>
      </View>

      <View
        style={[
          styles.openDetails,
          {
            backgroundColor: featured ? colors.foreground : colors.card,
            borderColor: colors.border,
          },
        ]}
      >
        <Text
          style={[
            styles.openDetailsText,
            { color: featured ? colors.card : colors.foreground },
          ]}
        >
          {isArabic ? 'عرض التفاصيل' : 'View details'}
        </Text>
        <MaterialCommunityIcons
          name={isArabic ? 'arrow-left' : 'arrow-right'}
          size={17}
          color={featured ? colors.card : colors.foreground}
        />
      </View>
    </Pressable>
  );
}

type DeliveryBottomNavigationProps = {
  active: 'orders' | 'history';
  locale: Locale;
  bottomInset: number;
};

export function DeliveryBottomNavigation({
  active,
  locale,
  bottomInset,
}: DeliveryBottomNavigationProps) {
  const colors = useOnboardingColors();
  const isArabic = locale === 'ar';
  const tabs: Array<{
    id: 'home' | 'orders' | 'history' | 'account';
    icon: IconName;
    labelAr: string;
    labelEn: string;
    route: '/home' | '/delivery-dashboard' | '/delivery-history' | '/account';
    section?: string;
  }> = [
    { id: 'home', icon: 'home-variant-outline', labelAr: 'الرئيسية', labelEn: 'Home', route: '/home' },
    { id: 'orders', icon: 'truck-outline', labelAr: 'الطلبات', labelEn: 'Orders', route: '/delivery-dashboard' },
    { id: 'history', icon: 'history', labelAr: 'السجل', labelEn: 'History', route: '/delivery-history' },
    { id: 'account', icon: 'account-outline', labelAr: 'حسابي', labelEn: 'Account', route: '/account', section: 'profile' },
  ];

  return (
    <View
      style={[
        styles.bottomBar,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          paddingBottom: bottomInset,
          flexDirection: isArabic ? 'row-reverse' : 'row',
        },
      ]}
    >
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            key={tab.id}
            onPress={() =>
              router.push(
                tab.section
                  ? { pathname: tab.route, params: { section: tab.section } }
                  : tab.route,
              )
            }
            style={styles.tabButton}
            testID={`delivery-tab-${tab.id}`}
          >
            <MaterialCommunityIcons
              name={tab.icon}
              size={20}
              color={selected ? colors.primary : colors.mutedForeground}
            />
            <Text
              style={[
                styles.tabLabel,
                {
                  color: selected ? colors.primary : colors.mutedForeground,
                  writingDirection: isArabic ? 'rtl' : 'ltr',
                },
              ]}
            >
              {isArabic ? tab.labelAr : tab.labelEn}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function openDeliveryDetails(orderId: string) {
  router.push({ pathname: '/delivery-details', params: { orderId } });
}

const styles = StyleSheet.create({
  assignmentCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 15,
    gap: 11,
  },
  cardHeading: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  reference: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 15,
    writingDirection: 'ltr',
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  statusText: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 11,
  },
  metaRow: {
    alignItems: 'center',
    gap: 7,
  },
  metaText: {
    flex: 1,
    fontFamily: 'Cairo_500Medium',
    fontSize: 12,
  },
  dateText: {
    flex: 1,
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
  },
  openDetails: {
    minHeight: 42,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  openDetailsText: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 12,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 58,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 7,
  },
  tabButton: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  tabLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 9,
    lineHeight: 14,
  },
});
