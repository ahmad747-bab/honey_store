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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';

export type PaymentMethodScreenViewProps = {
  locale: 'ar' | 'en';
  /** True only when the API supplies an active, configured cash_on_delivery method. */
  cashOnDeliveryConfigured: boolean;
  /** True only when the selected delivery method is eligible for cash on delivery. */
  deliveryEligibleForCashOnDelivery: boolean;
  selectedPaymentCode: string | null;
  isLoading: boolean;
  error: string | null;
  isContinuing?: boolean;
  onBack: () => void;
  onRetry: () => void;
  onSelectPayment: (code: 'cash_on_delivery') => void;
  onContinue: () => void;
};

const copy = {
  ar: {
    title: 'طريقة الدفع',
    explainer: 'اختر وسيلة الدفع المناسبة لإتمام مراجعة الطلب.',
    cash: 'الدفع عند الاستلام',
    cashDescription: 'ادفع نقدًا عند استلام طلبك.',
    cashUnavailable: 'الدفع عند الاستلام غير متاح لطريقة التوصيل المحددة.',
    cashNotConfigured: 'الدفع عند الاستلام غير مفعّل حالياً.',
    online: 'الدفع الإلكتروني',
    comingSoon: 'قريباً',
    onlineDescription: 'الدفع عبر الإنترنت غير متاح حالياً.',
    securityTitle: 'خصوصيتك أولاً',
    securityBody: 'لا تجمع HoneyFlow بيانات البطاقة. سيصبح الدفع عبر الإنترنت متاحًا بعد تفعيل مزود دفع.',
    continue: 'متابعة لمراجعة الطلب',
    continuing: 'جارٍ المتابعة',
    back: 'رجوع',
    loading: 'جارٍ التحقق من خيارات الدفع والتوصيل.',
    retry: 'إعادة المحاولة',
    loadError: 'تعذر تحميل خيارات الدفع.',
  },
  en: {
    title: 'Payment method',
    explainer: 'Choose how you would like to pay before reviewing your order.',
    cash: 'Cash on delivery',
    cashDescription: 'Pay in cash when your order arrives.',
    cashUnavailable: 'Cash on delivery is unavailable for the selected delivery method.',
    cashNotConfigured: 'Cash on delivery is not enabled right now.',
    online: 'Online payment',
    comingSoon: 'Coming soon',
    onlineDescription: 'Online payment is not available yet.',
    securityTitle: 'Your privacy comes first',
    securityBody: 'HoneyFlow does not collect card details. Online payment will be available once a provider is activated.',
    continue: 'Continue to review order',
    continuing: 'Continuing',
    back: 'Back',
    loading: 'Checking payment and delivery options.',
    retry: 'Try again',
    loadError: 'Payment options could not be loaded.',
  },
} as const;

export function PaymentMethodScreenView({
  locale,
  cashOnDeliveryConfigured,
  deliveryEligibleForCashOnDelivery,
  selectedPaymentCode,
  isLoading,
  error,
  isContinuing = false,
  onBack,
  onRetry,
  onSelectPayment,
  onContinue,
}: PaymentMethodScreenViewProps) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const isArabic = locale === 'ar';
  const direction = isArabic ? 'row-reverse' : 'row';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const text = copy[locale];
  const canChooseCash =
    cashOnDeliveryConfigured &&
    deliveryEligibleForCashOnDelivery &&
    !isLoading &&
    !error;
  const cashSelected = canChooseCash && selectedPaymentCode === 'cash_on_delivery';
  const canContinue = cashSelected && !isContinuing;
  const topInset = Platform.OS === 'web' ? 67 : Math.max(insets.top, 8);
  const bottomInset = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 12);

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
          testID="payment-method-back"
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
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 102 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={[
            styles.explainer,
            { color: colors.mutedForeground, writingDirection: textDirection, textAlign: isArabic ? 'right' : 'left' },
          ]}
        >
          {text.explainer}
        </Text>

        {isLoading ? (
          <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.stateText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
              {text.loading}
            </Text>
          </View>
        ) : error ? (
          <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.stateText, { color: colors.foreground, writingDirection: textDirection }]}>
              {error || text.loadError}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={onRetry}
              style={[styles.retryButton, { borderColor: colors.border }]}
              testID="payment-method-retry"
            >
              <Text style={[styles.retryText, { color: colors.foreground }]}>{text.retry}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canChooseCash, selected: cashSelected }}
          disabled={!canChooseCash}
          onPress={() => onSelectPayment('cash_on_delivery')}
          style={[
            styles.methodCard,
            {
              backgroundColor: colors.card,
              borderColor: cashSelected ? colors.primary : colors.border,
              opacity: canChooseCash ? 1 : 0.72,
            },
          ]}
          testID="payment-method-select-cash-on-delivery"
        >
          <View style={[styles.methodMain, { flexDirection: direction }]}>
            <View style={[styles.methodIcon, { backgroundColor: colors.secondary }]}>
              <MaterialCommunityIcons name="cash-multiple" size={22} color={colors.primary} />
            </View>
            <View style={styles.methodCopy}>
              <Text style={[styles.methodTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                {text.cash}
              </Text>
              <Text style={[styles.methodDescription, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                {!cashOnDeliveryConfigured
                  ? text.cashNotConfigured
                  : canChooseCash
                    ? text.cashDescription
                    : text.cashUnavailable}
              </Text>
            </View>
            <View
              style={[
                styles.radio,
                {
                  borderColor: cashSelected ? colors.primary : colors.border,
                  backgroundColor: cashSelected ? colors.primary : 'transparent',
                },
              ]}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {cashSelected ? (
                <MaterialCommunityIcons name="check" size={13} color={colors.primaryForeground} />
              ) : null}
            </View>
          </View>
        </Pressable>

        <View
          accessibilityRole="summary"
          style={[styles.methodCard, styles.disabledCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="payment-method-online-disabled"
        >
          <View style={[styles.methodMain, { flexDirection: direction }]}>
            <View style={[styles.methodIcon, { backgroundColor: colors.secondary }]}>
              <MaterialCommunityIcons name="credit-card-outline" size={22} color={colors.mutedForeground} />
            </View>
            <View style={styles.methodCopy}>
              <View style={[styles.onlineTitleRow, { flexDirection: direction }]}>
                <Text style={[styles.methodTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                  {text.online}
                </Text>
                <View style={[styles.soonPill, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.soonText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                    {text.comingSoon}
                  </Text>
                </View>
              </View>
              <Text style={[styles.methodDescription, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                {text.onlineDescription}
              </Text>
            </View>
            <View
              style={[styles.radio, { borderColor: colors.border }]}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          </View>
        </View>

        <View
          style={[
            styles.privacyCard,
            { backgroundColor: colors.secondary, borderColor: colors.border, flexDirection: direction },
          ]}
          testID="payment-method-privacy-note"
        >
          <MaterialCommunityIcons name="shield-check-outline" size={22} color={colors.primary} />
          <View style={styles.privacyCopy}>
            <Text style={[styles.privacyTitle, { color: colors.foreground, writingDirection: textDirection }]}>
              {text.securityTitle}
            </Text>
            <Text style={[styles.privacyBody, { color: colors.mutedForeground, writingDirection: textDirection }]}>
              {text.securityBody}
            </Text>
          </View>
        </View>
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
            { backgroundColor: colors.foreground, opacity: canContinue ? 1 : 0.46 },
          ]}
          testID="payment-method-continue"
        >
          <Text style={[styles.continueText, { color: colors.card }]}>
            {isContinuing ? text.continuing : text.continue}
          </Text>
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-left' : 'arrow-right'}
            size={18}
            color={colors.card}
          />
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
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'Cairo_700Bold', fontSize: 18 },
  headerSpacer: { width: 40, height: 40 },
  content: { paddingHorizontal: 20, paddingTop: 18, gap: 13 },
  stateCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 19,
    minHeight: 82,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  stateText: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  retryButton: {
    minHeight: 38,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 15,
    justifyContent: 'center',
  },
  retryText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  explainer: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 20, marginBottom: 1 },
  methodCard: { borderWidth: 1.5, borderRadius: 22, overflow: 'hidden' },
  disabledCard: { borderWidth: StyleSheet.hairlineWidth },
  methodMain: { minHeight: 83, alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13 },
  methodIcon: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  methodCopy: { flex: 1, gap: 3 },
  methodTitle: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  methodDescription: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 16 },
  onlineTitleRow: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  soonPill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  soonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 9 },
  radio: {
    width: 21,
    height: 21,
    borderWidth: 1.5,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacyCard: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
    gap: 11,
    paddingHorizontal: 15,
    paddingVertical: 14,
    marginTop: 1,
  },
  privacyCopy: { flex: 1, gap: 3 },
  privacyTitle: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
  privacyBody: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 16 },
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
