import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { DeliveryMethod } from '@workspace/api-client-react';
import { formatSypAmount } from '@workspace/api-client-react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';

type Props = {
  locale: 'ar' | 'en';
  methods: DeliveryMethod[];
  selectedCode: string | null;
  selectedPickupLocationId: string | null;
  isLoading: boolean;
  error: string | null;
  isContinuing: boolean;
  onBack: () => void;
  onRetry: () => void;
  onSelectMethod: (code: string) => void;
  onSelectPickupLocation: (id: string) => void;
  onContinue: () => void;
};

const copy = {
  ar: {
    title: 'طريقة التوصيل',
    explainer: 'اختر طريقة التوصيل المناسبة لطلبك. تظهر الرسوم والمدة عند توفرها.',
    unavailableTitle: 'لا توجد طرق توصيل متاحة',
    unavailableNote: 'لم تُهيأ طرق توصيل لهذا الطلب حتى الآن.',
    retry: 'إعادة المحاولة',
    loadError: 'تعذر تحميل طرق التوصيل.',
    unavailable: 'غير متاح حاليًا',
    reasons: {
      ADDRESS_REQUIRED: 'أضف عنوان توصيل للمتابعة.',
      NO_DELIVERY_PRICING: 'لم يضبط المسؤول تسعير التوصيل بعد.',
      ADDRESS_COORDINATES_REQUIRED: 'افتح عنوانك واضغط «حدّد موقعي على الخريطة» لنحسب رسوم التوصيل.',
      DISTANCE_OUT_OF_RANGE: 'عنوان التوصيل خارج أقصى مسافة متاحة.',
      ZONE_NOT_COVERED: 'عنوان التوصيل خارج مناطق التغطية المحددة.',
      SERVICE_NOT_VERIFIED: 'لم يتم التحقق من هذه الخدمة بعد.',
      COLD_CHAIN_NOT_VERIFIED: 'لم يتم التحقق من سلسلة التبريد بعد.',
      FEE_NOT_CONFIGURED: 'رسوم التوصيل لم تُحدد بعد.',
      CITY_NOT_COVERED: 'هذه الخدمة لا تغطي مدينتك.',
      INTERCITY_ROUTE_NOT_CONFIGURED: 'مسار التوصيل بين المدن غير مُعد.',
      PICKUP_LOCATION_NOT_CONFIGURED: 'لم يتم إعداد نقطة استلام لهذه الطريقة.',
      METHOD_TYPE_NOT_CONFIGURED: 'لم يتم إعداد هذا النوع من التوصيل.',
    },
    estimate: 'المدة التقديرية',
    day: 'يوم',
    days: 'أيام',
    pickupTitle: 'اختر نقطة الاستلام',
    noPickupLocations: 'لا توجد نقاط استلام متاحة لهذه الطريقة.',
    continue: 'متابعة إلى الدفع',
    continuing: 'جارٍ المتابعة',
    back: 'رجوع',
    currencyFallback: 'رسوم التوصيل',
    free: 'مجاني',
  },
  en: {
    title: 'Delivery method',
    explainer: 'Choose the delivery option that suits your order. Fees and estimates appear when provided.',
    unavailableTitle: 'No delivery methods available',
    unavailableNote: 'Delivery options have not been configured for this order yet.',
    retry: 'Try again',
    loadError: 'Delivery methods could not be loaded.',
    unavailable: 'Currently unavailable',
    reasons: {
      ADDRESS_REQUIRED: 'Add a delivery address to continue.',
      NO_DELIVERY_PRICING: 'An administrator has not configured delivery pricing yet.',
      ADDRESS_COORDINATES_REQUIRED: 'Open your address and set your location on the map so we can calculate the fee.',
      DISTANCE_OUT_OF_RANGE: 'The delivery address is beyond the available range.',
      ZONE_NOT_COVERED: 'The delivery address is outside the configured coverage zones.',
      SERVICE_NOT_VERIFIED: 'This service has not been verified yet.',
      COLD_CHAIN_NOT_VERIFIED: 'Cold-chain handling has not been verified yet.',
      FEE_NOT_CONFIGURED: 'The delivery fee has not been configured yet.',
      CITY_NOT_COVERED: 'This service does not cover your city.',
      INTERCITY_ROUTE_NOT_CONFIGURED: 'The intercity delivery route is not configured.',
      PICKUP_LOCATION_NOT_CONFIGURED: 'A pickup point has not been configured for this option.',
      METHOD_TYPE_NOT_CONFIGURED: 'This delivery type has not been configured.',
    },
    estimate: 'Estimated time',
    day: 'day',
    days: 'days',
    pickupTitle: 'Choose a pickup point',
    noPickupLocations: 'There are no pickup points available for this option.',
    continue: 'Continue to payment',
    continuing: 'Continuing',
    back: 'Back',
    currencyFallback: 'Delivery fee',
    free: 'Free',
  },
} as const;

function methodIcon(kind: DeliveryMethod['kind']) {
  if (kind === 'pickup') return 'storefront-outline';
  if (kind === 'intercity_refrigerated') return 'snowflake';
  return 'truck-outline';
}

export function DeliveryMethodScreenView({
  locale,
  methods,
  selectedCode,
  selectedPickupLocationId,
  isLoading,
  error,
  isContinuing,
  onBack,
  onRetry,
  onSelectMethod,
  onSelectPickupLocation,
  onContinue,
}: Props) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'row-reverse' : 'row';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const text = copy[locale];
  const topInset = Platform.OS === 'web' ? 8 : Math.max(insets.top, 8);
  const bottomInset = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 12);
  const selectedMethod = methods.find((method) => method.code === selectedCode) ?? null;
  const canContinue =
    Boolean(selectedMethod?.isAvailable) &&
    (selectedMethod?.kind !== 'pickup' ||
      Boolean(selectedMethod.pickupLocations.some((location) => location.id === selectedPickupLocationId))) &&
    !isContinuing;

  const reasonFor = (method: DeliveryMethod) => {
    const reason = method.unavailableReason;
    return reason && reason in text.reasons
      ? text.reasons[reason as keyof typeof text.reasons]
      : text.unavailable;
  };

  const estimateFor = (method: DeliveryMethod) => {
    const min = method.estimatedMinDays;
    const max = method.estimatedMaxDays;
    if (min == null && max == null) return null;
    const unit = (value: number) => (value === 1 ? text.day : text.days);
    if (min != null && max != null) {
      return min === max ? `${min} ${unit(min)}` : `${min}–${max} ${text.days}`;
    }
    const value = min ?? max;
    return value == null ? null : `${value} ${unit(value)}`;
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: topInset,
            flexDirection: direction,
          },
        ]}
      >
        <Pressable
          accessibilityLabel={text.back}
          accessibilityRole="button"
          onPress={onBack}
          style={[styles.headerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="delivery-method-back"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.foreground}
          />
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[styles.headerTitle, { color: colors.foreground, writingDirection: textDirection }]}
        >
          {text.title}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 104 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.explainer, { color: colors.mutedForeground, writingDirection: textDirection }]}>
          {text.explainer}
        </Text>

        {isLoading ? (
          <View style={styles.loadingWrap} accessibilityRole="progressbar">
            {[0, 1, 2].map((item) => (
              <View
                key={item}
                style={[styles.skeletonCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={[styles.skeletonIcon, { backgroundColor: colors.secondary }]} />
                <View style={styles.skeletonCopy}>
                  <View style={[styles.skeletonLine, { backgroundColor: colors.secondary, width: '68%' }]} />
                  <View style={[styles.skeletonLine, { backgroundColor: colors.secondary, width: '88%' }]} />
                </View>
              </View>
            ))}
            <Text style={[styles.stateText, { color: colors.mutedForeground }]}>
              {isArabic ? 'جارٍ تحميل طرق التوصيل' : 'Loading delivery options'}
            </Text>
          </View>
        ) : error ? (
          <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
              <MaterialCommunityIcons name="cloud-alert-outline" size={24} color={colors.primary} />
            </View>
            <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection: textDirection }]}>
              {text.loadError}
            </Text>
            <Text style={[styles.stateText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
              {error}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={onRetry}
              style={[styles.retryButton, { backgroundColor: colors.secondary }]}
              testID="delivery-method-retry"
            >
              <Text style={[styles.retryText, { color: colors.foreground }]}>{text.retry}</Text>
            </Pressable>
          </View>
        ) : methods.length === 0 ? (
          <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
              <MaterialCommunityIcons name="truck-alert-outline" size={24} color={colors.primary} />
            </View>
            <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection: textDirection }]}>
              {text.unavailableTitle}
            </Text>
            <Text style={[styles.stateText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
              {text.unavailableNote}
            </Text>
          </View>
        ) : (
          <>
            {methods.map((method) => {
              const selected = method.code === selectedCode;
              const disabled = !method.isAvailable;
              const name = isArabic ? method.nameAr : method.nameEn;
              const description = isArabic ? method.descriptionAr : method.descriptionEn;
              const estimate = estimateFor(method);
              const isFree = method.feeSyp !== null && Number(method.feeSyp) === 0;
              const fee = method.feeSyp == null
                ? null
                : isFree
                  ? text.free
                  : formatSypAmount(method.feeSyp, locale);
              return (
                <View
                  key={method.code}
                  style={[
                    styles.methodCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                      opacity: disabled ? 0.64 : 1,
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled, selected }}
                    disabled={disabled}
                    onPress={() => onSelectMethod(method.code)}
                    style={[styles.methodMain, { flexDirection: direction }]}
                    testID={`delivery-method-select-${method.code}`}
                  >
                    <View style={[styles.methodIcon, { backgroundColor: colors.secondary }]}>
                      <MaterialCommunityIcons
                        name={methodIcon(method.kind)}
                        size={21}
                        color={colors.primary}
                      />
                    </View>
                    <View style={styles.methodCopy}>
                      <Text style={[styles.methodTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                        {name}
                      </Text>
                      {description ? (
                        <Text
                          style={[
                            styles.methodDescription,
                            { color: colors.mutedForeground, writingDirection: textDirection },
                          ]}
                        >
                          {description}
                        </Text>
                      ) : null}
                    </View>
                    <View
                      style={[
                        styles.radio,
                        {
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: selected ? colors.primary : 'transparent',
                        },
                      ]}
                    >
                      {selected ? <MaterialCommunityIcons name="check" size={13} color={colors.primaryForeground} /> : null}
                    </View>
                  </Pressable>

                  <View style={[styles.methodDetails, { borderTopColor: colors.border }]}>
                    {!method.isAvailable ? (
                      <View style={[styles.detailLine, { flexDirection: direction }]}>
                        <MaterialCommunityIcons name="information-outline" size={15} color={colors.mutedForeground} />
                        <Text style={[styles.detailText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                          {reasonFor(method)}
                        </Text>
                      </View>
                    ) : (
                      <View style={[styles.detailRow, { flexDirection: direction }]}>
                        {estimate ? (
                          <View style={[styles.detailLine, { flexDirection: direction }]}>
                            <MaterialCommunityIcons name="clock-time-four-outline" size={15} color={colors.mutedForeground} />
                            <Text style={[styles.detailText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                              {text.estimate}: {estimate}
                            </Text>
                          </View>
                        ) : <View />}
                        {fee ? (
                          <Text style={[styles.feeText, { color: colors.foreground, writingDirection: textDirection }]}>
                            {fee}
                          </Text>
                        ) : null}
                      </View>
                    )}
                  </View>
                </View>
              );
            })}

            {selectedMethod?.isAvailable && selectedMethod.kind === 'pickup' ? (
              <View style={styles.pickupSection}>
                <Text style={[styles.pickupHeading, { color: colors.foreground, writingDirection: textDirection }]}>
                  {text.pickupTitle}
                </Text>
                {selectedMethod.pickupLocations.length === 0 ? (
                  <View style={[styles.noPickupCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <MaterialCommunityIcons name="map-marker-off-outline" size={19} color={colors.mutedForeground} />
                    <Text style={[styles.detailText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                      {text.noPickupLocations}
                    </Text>
                  </View>
                ) : (
                  selectedMethod.pickupLocations.map((location) => {
                    const selected = location.id === selectedPickupLocationId;
                    const locationName = isArabic ? location.nameAr : location.nameEn;
                    const city = isArabic ? location.cityAr : location.cityEn;
                    const address = isArabic ? location.addressAr : location.addressEn;
                    const hours = isArabic ? location.operatingHoursAr : location.operatingHoursEn;
                    return (
                      <Pressable
                        key={location.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => onSelectPickupLocation(location.id)}
                        style={[
                          styles.locationCard,
                          {
                            backgroundColor: colors.card,
                            borderColor: selected ? colors.primary : colors.border,
                            flexDirection: direction,
                          },
                        ]}
                        testID={`delivery-pickup-location-${location.id}`}
                      >
                        <View style={[styles.locationIcon, { backgroundColor: colors.secondary }]}>
                          <MaterialCommunityIcons name="map-marker-outline" size={18} color={colors.primary} />
                        </View>
                        <View style={styles.locationCopy}>
                          <Text style={[styles.locationName, { color: colors.foreground, writingDirection: textDirection }]}>
                            {locationName}
                          </Text>
                          <Text style={[styles.detailText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                            {city} · {address}
                          </Text>
                          {hours ? (
                            <Text style={[styles.detailText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                              {hours}
                            </Text>
                          ) : null}
                        </View>
                        <View
                          style={[
                            styles.radio,
                            {
                              borderColor: selected ? colors.primary : colors.border,
                              backgroundColor: selected ? colors.primary : 'transparent',
                            },
                          ]}
                        >
                          {selected ? <MaterialCommunityIcons name="check" size={13} color={colors.primaryForeground} /> : null}
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.border,
            paddingBottom: bottomInset,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canContinue, busy: isContinuing }}
          disabled={!canContinue}
          onPress={onContinue}
          style={[
            styles.continueButton,
            { backgroundColor: colors.foreground, opacity: canContinue ? 1 : 0.48 },
          ]}
          testID="delivery-method-continue"
        >
          {isContinuing ? (
            <ActivityIndicator color={colors.card} size="small" />
          ) : (
            <>
              <Text style={[styles.continueText, { color: colors.card }]}>{text.continue}</Text>
              <MaterialCommunityIcons
                name={isArabic ? 'arrow-left' : 'arrow-right'}
                size={18}
                color={colors.card}
              />
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 70,
    paddingHorizontal: 20,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'ElMessiri_700Bold', fontSize: 18 },
  headerSpacer: { width: 40, height: 40 },
  content: { paddingHorizontal: 20, paddingTop: 18, gap: 12 },
  explainer: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'right',
    marginBottom: 1,
  },
  loadingWrap: { gap: 11 },
  skeletonCard: {
    minHeight: 92,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 15,
  },
  skeletonIcon: { width: 44, height: 44, borderRadius: 16 },
  skeletonCopy: { flex: 1, gap: 10 },
  skeletonLine: { height: 9, borderRadius: 5 },
  stateCard: {
    minHeight: 208,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 22,
    gap: 10,
  },
  stateIcon: { width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 14, textAlign: 'center' },
  stateText: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  retryButton: { minHeight: 40, borderRadius: 13, justifyContent: 'center', paddingHorizontal: 18, marginTop: 3 },
  retryText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  methodCard: { borderWidth: 1.5, borderRadius: 22, overflow: 'hidden' },
  methodMain: { minHeight: 83, alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13 },
  methodIcon: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  methodCopy: { flex: 1, gap: 3 },
  methodTitle: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  methodDescription: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 16 },
  radio: {
    width: 21,
    height: 21,
    borderWidth: 1.5,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodDetails: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 15, paddingVertical: 9 },
  detailRow: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  detailLine: { alignItems: 'center', gap: 6, flexShrink: 1 },
  detailText: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 16, flexShrink: 1 },
  feeText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  pickupSection: { gap: 9, paddingTop: 3 },
  pickupHeading: { fontFamily: 'Cairo_700Bold', fontSize: 14, marginBottom: 1 },
  noPickupCard: {
    minHeight: 56,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 13,
  },
  locationCard: {
    minHeight: 76,
    borderRadius: 18,
    borderWidth: 1.3,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  locationIcon: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  locationCopy: { flex: 1, gap: 2 },
  locationName: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 11,
  },
  continueButton: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 9,
    paddingHorizontal: 16,
  },
  continueText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
});
