import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useGetCheckoutSummary } from '@workspace/api-client-react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';
import { DeliveryMethodScreenView } from '@/components/DeliveryMethodScreenView';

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
    ? 'تعذر تحميل طرق التوصيل. تحقق من الاتصال وحاول مرة أخرى.'
    : 'Delivery methods could not be loaded. Check your connection and try again.';
}

export default function DeliveryMethodScreen() {
  const params = useLocalSearchParams<{
    lang?: string;
    addressId?: string | string[];
    deliveryMethodCode?: string | string[];
    pickupLocationId?: string | string[];
  }>();
  const { locale } = useAppPreferences();
  const addressId = firstParam(params.addressId);
  const initialMethodCode = firstParam(params.deliveryMethodCode);
  const initialPickupLocationId = firstParam(params.pickupLocationId);
  const { accessToken, isSessionReady } = useAuth();
  const colors = useOnboardingColors();
  const [selectedCode, setSelectedCode] = useState<string | null>(
    initialMethodCode ?? null,
  );
  const [selectedPickupLocationId, setSelectedPickupLocationId] =
    useState<string | null>(initialPickupLocationId ?? null);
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
  const methods = checkoutQuery.data?.deliveryMethods ?? [];
  const selectedMethod = useMemo(
    () => methods.find((method) => method.code === selectedCode) ?? null,
    [methods, selectedCode],
  );

  useEffect(() => {
    if (!isSessionReady || !accessToken || addressId) return;
    router.replace({
      pathname: '/delivery-address',
      params: { lang: locale },
    });
  }, [accessToken, addressId, isSessionReady, locale]);

  useEffect(() => {
    setSelectedCode((current) => {
      const requested = methods.find(
        (method) => method.code === initialMethodCode && method.isAvailable,
      );
      if (requested) return requested.code;
      const currentMethod = methods.find(
        (method) => method.code === current && method.isAvailable,
      );
      return (
        currentMethod?.code ??
        methods.find((method) => method.isAvailable)?.code ??
        null
      );
    });
  }, [initialMethodCode, methods]);

  useEffect(() => {
    setSelectedPickupLocationId((current) => {
      if (selectedMethod?.kind !== 'pickup') return null;
      const requested = selectedMethod.pickupLocations.find(
        (location) => location.id === initialPickupLocationId,
      );
      if (requested) return requested.id;
      return selectedMethod.pickupLocations.some(
        (location) => location.id === current,
      )
        ? current
        : null;
    });
  }, [initialPickupLocationId, selectedMethod]);

  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace({
      pathname: '/delivery-address',
      params: { lang: locale },
    });
  }, [locale]);

  const signIn = useCallback(() => {
    router.push({
      pathname: '/login',
      params: { lang: locale, returnTo: 'delivery-address' },
    });
  }, [locale]);

  const continueToPayment = useCallback(() => {
    if (
      !addressId ||
      !selectedMethod?.isAvailable ||
      (selectedMethod.kind === 'pickup' &&
        !selectedMethod.pickupLocations.some(
          (location) => location.id === selectedPickupLocationId,
        ))
    ) {
      return;
    }
    setIsContinuing(true);
    router.push({
      pathname: '/payment-method',
      params: {
        lang: locale,
        addressId,
        deliveryMethodCode: selectedMethod.code,
        ...(selectedPickupLocationId
          ? { pickupLocationId: selectedPickupLocationId }
          : {}),
      },
    });
  }, [addressId, locale, selectedMethod, selectedPickupLocationId]);

  const queryError = checkoutQuery.isError
    ? apiErrorMessage(checkoutQuery.error, locale)
    : null;

  if (!isSessionReady || (isAuthenticated && !addressId)) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    const isArabic = locale === 'ar';
    return (
      <View style={[styles.guestScreen, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.guestHeader,
            {
              borderBottomColor: colors.border,
              flexDirection: isArabic ? 'row-reverse' : 'row',
            },
          ]}
        >
          <Pressable
            accessibilityLabel={isArabic ? 'رجوع' : 'Back'}
            accessibilityRole="button"
            onPress={goBack}
            style={[styles.headerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
            testID="delivery-method-back"
          >
            <MaterialCommunityIcons
              name={isArabic ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.foreground}
            />
          </Pressable>
          <Text style={[styles.guestTitle, { color: colors.foreground }]}>
            {isArabic ? 'طريقة التوصيل' : 'Delivery method'}
          </Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={[styles.guestCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.guestIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="account-lock-outline" size={24} color={colors.primary} />
          </View>
          <Text style={[styles.guestMessage, { color: colors.foreground }]}>
            {isArabic ? 'سجّل الدخول لمتابعة اختيار التوصيل' : 'Sign in to choose a delivery method'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={signIn}
            style={[styles.signInButton, { backgroundColor: colors.foreground }]}
            testID="delivery-method-sign-in"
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
    <DeliveryMethodScreenView
      error={queryError}
      isContinuing={isContinuing}
      isLoading={checkoutQuery.isLoading}
      locale={locale}
      methods={methods}
      onBack={goBack}
      onContinue={continueToPayment}
      onRetry={() => void checkoutQuery.refetch()}
      onSelectMethod={(code) => {
        const method = methods.find((candidate) => candidate.code === code);
        if (!method?.isAvailable) return;
        setSelectedCode(code);
        if (method.kind !== 'pickup') setSelectedPickupLocationId(null);
      }}
      onSelectPickupLocation={(id) => {
        if (
          selectedMethod?.kind === 'pickup' &&
          selectedMethod.isAvailable &&
          selectedMethod.pickupLocations.some((location) => location.id === id)
        ) {
          setSelectedPickupLocationId(id);
        }
      }}
      selectedCode={selectedCode}
      selectedPickupLocationId={selectedPickupLocationId}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  guestScreen: { flex: 1, paddingHorizontal: 20 },
  guestHeader: {
    minHeight: 70,
    paddingHorizontal: 4,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    flexDirection: 'row',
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
  guestTitle: { flex: 1, fontFamily: 'Cairo_700Bold', fontSize: 18, textAlign: 'center' },
  headerSpacer: { width: 40, height: 40 },
  guestCard: {
    marginTop: 20,
    minHeight: 235,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 22,
  },
  guestIcon: { width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  guestMessage: { fontFamily: 'Cairo_600SemiBold', fontSize: 14, textAlign: 'center' },
  signInButton: { minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 3 },
  signInText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
});
