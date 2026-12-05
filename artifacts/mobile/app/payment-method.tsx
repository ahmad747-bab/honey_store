import { useCallback, useEffect, useState } from 'react';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useGetCheckoutSummary } from '@workspace/api-client-react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PaymentMethodScreenView } from '@/components/PaymentMethodScreenView';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function apiErrorMessage(error: unknown, locale: 'ar' | 'en') {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data;
    if (data && typeof data === 'object' && 'code' in data) {
      if (data.code === 'ADDRESS_NOT_FOUND') {
        return locale === 'ar'
          ? 'عنوان التوصيل غير متاح. اختر عنوانًا آخر.'
          : 'This delivery address is no longer available. Choose another address.';
      }
    }
    if (data && typeof data === 'object' && 'message' in data) {
      const message = data.message;
      if (typeof message === 'string' && message.trim()) return message;
    }
  }
  return locale === 'ar'
    ? 'تعذر تحميل خيارات الدفع. تحقق من الاتصال وحاول مرة أخرى.'
    : 'Payment options could not be loaded. Check your connection and try again.';
}

export default function PaymentMethodScreen() {
  const params = useLocalSearchParams<{
    lang?: string;
    addressId?: string | string[];
    deliveryMethodCode?: string | string[];
    pickupLocationId?: string | string[];
    paymentMethodCode?: string | string[];
  }>();
  const { locale } = useAppPreferences();
  const addressId = firstParam(params.addressId);
  const deliveryMethodCode = firstParam(params.deliveryMethodCode);
  const pickupLocationId = firstParam(params.pickupLocationId);
  const initialPaymentMethodCode = firstParam(params.paymentMethodCode);
  const { accessToken, isSessionReady } = useAuth();
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const [selectedPaymentCode, setSelectedPaymentCode] = useState<string | null>(
    initialPaymentMethodCode === 'cash_on_delivery'
      ? initialPaymentMethodCode
      : null,
  );
  const [isContinuing, setIsContinuing] = useState(false);
  const isAuthenticated = isSessionReady && Boolean(accessToken);

  const checkoutQuery = useGetCheckoutSummary(
    { addressId },
    {
      query: {
        enabled: isAuthenticated && Boolean(addressId),
        retry: false,
        staleTime: 0,
      },
    },
  );
  const summary = checkoutQuery.data ?? null;
  const selectedDelivery = summary?.deliveryMethods.find(
    (method) => method.code === deliveryMethodCode,
  );
  const selectedPickupLocationIsValid =
    selectedDelivery?.kind !== 'pickup' ||
    Boolean(
      selectedDelivery.pickupLocations.some(
        (location) => location.id === pickupLocationId,
      ),
    );
  const deliveryEligibleForCashOnDelivery =
    Boolean(selectedDelivery?.isAvailable) && selectedPickupLocationIsValid;
  const cashOnDeliveryConfigured =
    summary?.paymentMethods.some(
      (method) => method.code === 'cash_on_delivery',
    ) ?? false;
  const canSelectCashOnDelivery =
    cashOnDeliveryConfigured && deliveryEligibleForCashOnDelivery;
  const effectivePaymentCode = canSelectCashOnDelivery
    ? selectedPaymentCode ?? 'cash_on_delivery'
    : null;
  const isArabic = locale === 'ar';

  useEffect(() => {
    if (!isSessionReady || !accessToken) return;
    if (!addressId) {
      router.replace({
        pathname: '/delivery-address',
        params: { lang: locale },
      });
      return;
    }
    if (!deliveryMethodCode) {
      router.replace({
        pathname: '/delivery-method',
        params: { lang: locale, addressId },
      });
    }
  }, [accessToken, addressId, deliveryMethodCode, isSessionReady, locale]);

  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace({
      pathname: deliveryMethodCode ? '/delivery-method' : '/delivery-address',
      params: {
        lang: locale,
        ...(addressId ? { addressId } : {}),
      },
    });
  }, [addressId, deliveryMethodCode, locale]);

  const signIn = useCallback(() => {
    router.push({
      pathname: '/login',
      params: { lang: locale, returnTo: 'delivery-address' },
    });
  }, [locale]);

  const selectPayment = useCallback((code: 'cash_on_delivery') => {
    setSelectedPaymentCode(code);
    router.setParams({ paymentMethodCode: code });
  }, []);

  const continueToReview = useCallback(() => {
    if (
      !addressId ||
      !deliveryMethodCode ||
      !canSelectCashOnDelivery ||
      effectivePaymentCode !== 'cash_on_delivery'
    ) {
      return;
    }
    setIsContinuing(true);
    router.push({
      pathname: '/checkout',
      params: {
        lang: locale,
        addressId,
        deliveryMethodCode,
        paymentMethodCode: effectivePaymentCode,
        ...(pickupLocationId ? { pickupLocationId } : {}),
      },
    });
  }, [
    addressId,
    canSelectCashOnDelivery,
    deliveryMethodCode,
    effectivePaymentCode,
    locale,
    pickupLocationId,
  ]);

  if (!isSessionReady || (isAuthenticated && (!addressId || !deliveryMethodCode))) {
    return (
      <View style={[styles.centeredScreen, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <View style={[styles.guestScreen, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.guestHeader,
            {
              borderBottomColor: colors.border,
              paddingTop:
                Platform.OS === 'web' ? 67 : Math.max(insets.top, 8),
              flexDirection: isArabic ? 'row-reverse' : 'row',
            },
          ]}
        >
          <Pressable
            accessibilityLabel={isArabic ? 'رجوع' : 'Back'}
            accessibilityRole="button"
            onPress={goBack}
            style={[styles.headerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
            testID="payment-method-back"
          >
            <MaterialCommunityIcons
              name={isArabic ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.foreground}
            />
          </Pressable>
          <Text style={[styles.guestTitle, { color: colors.foreground }]}>
            {isArabic ? 'طريقة الدفع' : 'Payment method'}
          </Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={[styles.guestCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.guestIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="account-lock-outline" size={24} color={colors.primary} />
          </View>
          <Text style={[styles.guestMessage, { color: colors.foreground }]}>
            {isArabic
              ? 'سجّل الدخول لمتابعة اختيار طريقة الدفع'
              : 'Sign in to continue choosing a payment method'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={signIn}
            style={[styles.signInButton, { backgroundColor: colors.foreground }]}
            testID="payment-method-sign-in"
          >
            <Text style={[styles.signInText, { color: colors.card }]}>
              {isArabic ? 'تسجيل الدخول' : 'Sign in'}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <PaymentMethodScreenView
      cashOnDeliveryConfigured={cashOnDeliveryConfigured}
      deliveryEligibleForCashOnDelivery={deliveryEligibleForCashOnDelivery}
      error={checkoutQuery.isError ? apiErrorMessage(checkoutQuery.error, locale) : null}
      isContinuing={isContinuing}
      isLoading={checkoutQuery.isLoading}
      locale={locale}
      onBack={goBack}
      onContinue={continueToReview}
      onRetry={() => void checkoutQuery.refetch()}
      onSelectPayment={selectPayment}
      selectedPaymentCode={effectivePaymentCode}
    />
  );
}

const styles = StyleSheet.create({
  centeredScreen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  guestScreen: { flex: 1, paddingHorizontal: 20 },
  guestHeader: {
    minHeight: 70,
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
  guestTitle: { flex: 1, textAlign: 'center', fontFamily: 'Cairo_700Bold', fontSize: 18 },
  headerSpacer: { width: 40, height: 40 },
  guestCard: {
    marginTop: 20,
    minHeight: 230,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
  },
  guestIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestMessage: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 13,
    textAlign: 'center',
  },
  signInButton: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInText: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
});
