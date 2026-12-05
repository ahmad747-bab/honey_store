import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetCartQueryKey,
  getGetCheckoutSummaryQueryKey,
  useCancelOrder,
  useCreateDeliveryAddress,
  useCreateOrder,
  useDeleteDeliveryAddress,
  useGetCheckoutSummary,
  useUpdateDeliveryAddress,
} from '@workspace/api-client-react';
import type {
  CreateDeliveryAddressRequest,
  CreateOrderRequest,
  DeliveryAddress,
  OrderDetails,
  UpdateDeliveryAddressRequest,
} from '@workspace/api-client-react';
import { CheckoutAddressFormModal } from '@/components/CheckoutAddressFormModal';
import { CheckoutScreenView } from '@/components/CheckoutScreenView';
import { useAuth } from '@/providers/AuthProvider';
import { useCart } from '@/providers/CartProvider';

function apiErrorMessage(error: unknown, locale: 'ar' | 'en') {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data;
    const code =
      data && typeof data === 'object' && 'code' in data
        ? String(data.code)
        : '';
    const translated: Record<'ar' | 'en', Record<string, string>> = {
      ar: {
        INVALID_ADDRESS_PHONE: 'أدخل رقم جوال صحيحًا.',
        INVALID_ADDRESS_CITY: 'اختر مدينة مدعومة.',
        ADDRESS_NOT_FOUND: 'عنوان التوصيل لم يعد متاحًا.',
        PRICE_CHANGED: 'تغيّر السعر. راجع السعر الحالي ثم حاول مرة أخرى.',
        STOCK_UNKNOWN: 'تعذر تأكيد المخزون.',
        INSUFFICIENT_STOCK: 'الكمية المطلوبة غير متوفرة.',
        SAMPLE_PRODUCT: 'لا يمكن طلب منتجات العينة.',
        DELIVERY_METHOD_UNAVAILABLE: 'طريقة التوصيل المحددة غير متاحة.',
        PAYMENT_METHOD_UNAVAILABLE: 'طريقة الدفع المحددة غير متاحة.',
        ACCOUNT_INACTIVE: 'حالة الحساب لا تسمح بتأكيد الطلب.',
        ORDER_NOT_CANCELLABLE: 'لا يمكن إلغاء هذا الطلب الآن.',
      },
      en: {
        INVALID_ADDRESS_PHONE: 'Enter a valid phone number.',
        INVALID_ADDRESS_CITY: 'Choose a supported city.',
        ADDRESS_NOT_FOUND: 'That delivery address is no longer available.',
        PRICE_CHANGED: 'The price changed. Review the current price and try again.',
        STOCK_UNKNOWN: 'Stock could not be confirmed.',
        INSUFFICIENT_STOCK: 'The requested quantity is unavailable.',
        SAMPLE_PRODUCT: 'Sample products cannot be ordered.',
        DELIVERY_METHOD_UNAVAILABLE: 'The selected delivery method is unavailable.',
        PAYMENT_METHOD_UNAVAILABLE: 'The selected payment method is unavailable.',
        ACCOUNT_INACTIVE: 'This account cannot place an order right now.',
        ORDER_NOT_CANCELLABLE: 'This order cannot be cancelled now.',
      },
    };
    if (translated[locale][code]) return translated[locale][code];
    if (data && typeof data === 'object' && 'message' in data) {
      const message = data.message;
      if (typeof message === 'string' && message.trim()) return message;
    }
  }
  return locale === 'ar'
    ? 'تعذر إكمال العملية. تحقق من الاتصال وحاول مرة أخرى.'
    : 'The request failed. Check your connection and try again.';
}

function createIdempotencyKey() {
  const randomPart = () => Math.random().toString(36).slice(2, 12);
  return `hf-${Date.now().toString(36)}-${randomPart()}-${randomPart()}`;
}

export default function CheckoutScreen() {
  const params = useLocalSearchParams<{
    lang?: string;
    addressId?: string | string[];
    deliveryMethodCode?: string | string[];
    pickupLocationId?: string | string[];
    paymentMethodCode?: string | string[];
  }>();
  const locale = params.lang === 'en' ? 'en' : 'ar';
  const isArabic = locale === 'ar';
  const firstParam = (value?: string | string[]) =>
    Array.isArray(value) ? value[0] : value;
  const addressIdParam = firstParam(params.addressId);
  const deliveryMethodCodeParam = firstParam(params.deliveryMethodCode);
  const pickupLocationIdParam = firstParam(params.pickupLocationId);
  const paymentMethodCodeParam = firstParam(params.paymentMethodCode);
  const { accessToken, isSessionReady } = useAuth();
  const cart = useCart();
  const queryClient = useQueryClient();
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [selectedDeliveryCode, setSelectedDeliveryCode] = useState<string | null>(null);
  const [selectedPickupLocationId, setSelectedPickupLocationId] = useState<string | null>(null);
  const [selectedPaymentCode, setSelectedPaymentCode] = useState<string | null>(null);
  const [acceptPriceChanges, setAcceptPriceChanges] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editingAddress, setEditingAddress] = useState<DeliveryAddress | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);
  const appliedAddressIdRef = useRef<string | null>(null);

  const checkoutQuery = useGetCheckoutSummary(
    { addressId: selectedAddressId ?? undefined },
    {
      query: {
        enabled: isSessionReady && Boolean(accessToken),
        retry: false,
        staleTime: 0,
      },
    },
  );
  const createAddressMutation = useCreateDeliveryAddress();
  const updateAddressMutation = useUpdateDeliveryAddress();
  const deleteAddressMutation = useDeleteDeliveryAddress();
  const createOrderMutation = useCreateOrder();
  const cancelOrderMutation = useCancelOrder();

  const summary = checkoutQuery.data ?? null;
  const isAuthenticated = isSessionReady && Boolean(accessToken);

  useEffect(() => {
    if (!summary) return;
    if (
      addressIdParam &&
      addressIdParam !== appliedAddressIdRef.current &&
      summary.addresses.some((address) => address.id === addressIdParam)
    ) {
      appliedAddressIdRef.current = addressIdParam;
      setSelectedAddressId(addressIdParam);
      return;
    }
    setSelectedAddressId((current) => {
      if (current && summary.addresses.some((address) => address.id === current)) {
        return current;
      }
      return (
        summary.addresses.find((address) => address.isDefault)?.id ??
        summary.addresses[0]?.id ??
        null
      );
    });
    setSelectedDeliveryCode((current) => {
      const requested = summary.deliveryMethods.find(
        (method) => method.code === deliveryMethodCodeParam,
      );
      if (deliveryMethodCodeParam) {
        return requested?.isAvailable ? requested.code : null;
      }
      const currentMethod = summary.deliveryMethods.find(
        (method) => method.code === current && method.isAvailable,
      );
      return (
        currentMethod?.code ??
        summary.deliveryMethods.find((method) => method.isAvailable)?.code ??
        null
      );
    });
    setSelectedPaymentCode((current) => {
      const requested = summary.paymentMethods.find(
        (method) => method.code === paymentMethodCodeParam,
      );
      if (paymentMethodCodeParam) return requested?.code ?? null;
      if (current && summary.paymentMethods.some((method) => method.code === current)) {
        return current;
      }
      return summary.paymentMethods[0]?.code ?? null;
    });
  }, [addressIdParam, deliveryMethodCodeParam, paymentMethodCodeParam, summary]);

  useEffect(() => {
    const method = summary?.deliveryMethods.find(
      (candidate) =>
        candidate.code === selectedDeliveryCode && candidate.isAvailable,
    );
    setSelectedPickupLocationId((current) => {
      if (method?.kind !== 'pickup') return null;
      const requested = method.pickupLocations.find(
        (location) => location.id === pickupLocationIdParam,
      );
      if (requested) return requested.id;
      return method.pickupLocations.some((location) => location.id === current)
        ? current
        : null;
    });
  }, [pickupLocationIdParam, selectedDeliveryCode, summary]);

  const invalidateCheckout = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: getGetCheckoutSummaryQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() }),
    ]);
  }, [queryClient]);

  const openAddressForm = useCallback((address: DeliveryAddress | null) => {
    setEditingAddress(address);
    setFormError(null);
    setFormVisible(true);
  }, []);

  const saveAddress = useCallback(
    async (value: {
      addressLabel?: string | null;
      recipientName?: string;
      phone?: string;
      cityCode?: DeliveryAddress['cityCode'];
      area?: string;
      street?: string;
      buildingApartment?: string | null;
      instructions?: string | null;
      details?: string | null;
      isDefault?: boolean;
    }) => {
      setFormError(null);
      try {
        const address = editingAddress
          ? await updateAddressMutation.mutateAsync({
              addressId: editingAddress.id,
              data: value as UpdateDeliveryAddressRequest,
            })
          : await createAddressMutation.mutateAsync({
              data: value as CreateDeliveryAddressRequest,
            });
        setSelectedAddressId(address.id);
        setFormVisible(false);
        setEditingAddress(null);
        await invalidateCheckout();
      } catch (error) {
        setFormError(apiErrorMessage(error, locale));
      }
    },
    [
      createAddressMutation,
      editingAddress,
      invalidateCheckout,
      locale,
      updateAddressMutation,
    ],
  );

  const removeAddress = useCallback(
    (address: DeliveryAddress) => {
      Alert.alert(
        isArabic ? 'حذف العنوان' : 'Delete address',
        isArabic ? 'هل تريد حذف عنوان التوصيل هذا؟' : 'Delete this delivery address?',
        [
          {
            text: isArabic ? 'إلغاء' : 'Cancel',
            style: 'cancel',
          },
          {
            text: isArabic ? 'حذف' : 'Delete',
            style: 'destructive',
            onPress: () => {
              void deleteAddressMutation
                .mutateAsync({ addressId: address.id })
                .then(async () => {
                  if (selectedAddressId === address.id) setSelectedAddressId(null);
                  await invalidateCheckout();
                })
                .catch((error) => {
                  Alert.alert(
                    isArabic ? 'تعذر حذف العنوان' : 'Address could not be deleted',
                    apiErrorMessage(error, locale),
                  );
                });
            },
          },
        ],
      );
    },
    [
      deleteAddressMutation,
      invalidateCheckout,
      isArabic,
      locale,
      selectedAddressId,
    ],
  );

  const confirmOrder = useCallback(async () => {
    const selectedMethod = summary?.deliveryMethods.find(
      (method) =>
        method.code === selectedDeliveryCode && method.isAvailable,
    );
    if (
      !selectedAddressId ||
      !selectedMethod ||
      !selectedPaymentCode ||
      (selectedMethod.kind === 'pickup' &&
        !selectedMethod.pickupLocations.some(
          (location) => location.id === selectedPickupLocationId,
        ))
    ) {
      return;
    }
    setSubmitError(null);
    const idempotencyKey = idempotencyKeyRef.current ?? createIdempotencyKey();
    idempotencyKeyRef.current = idempotencyKey;
    try {
      const result = await createOrderMutation.mutateAsync({
        data: {
          addressId: selectedAddressId,
          deliveryMethodCode: selectedMethod.code,
          ...(selectedPickupLocationId
            ? { pickupLocationId: selectedPickupLocationId }
            : {}),
          paymentMethodCode:
            selectedPaymentCode as CreateOrderRequest['paymentMethodCode'],
          idempotencyKey,
          acceptPriceChanges,
        },
      });
      setOrder(result);
      idempotencyKeyRef.current = null;
      await invalidateCheckout();
    } catch (error) {
      setSubmitError(apiErrorMessage(error, locale));
    }
  }, [
    acceptPriceChanges,
    createOrderMutation,
    invalidateCheckout,
    locale,
    selectedAddressId,
    selectedDeliveryCode,
    selectedPaymentCode,
    selectedPickupLocationId,
    summary,
  ]);

  const handleSignIn = useCallback(() => {
    router.push({
      pathname: '/login',
      params: {
        lang: locale,
        returnTo: 'checkout',
      },
    });
  }, [locale]);

  const handleManageAddresses = useCallback(() => {
    router.push({
      pathname: '/delivery-address',
      params: { lang: locale },
    });
  }, [locale]);

  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace({ pathname: '/cart', params: { lang: locale } });
  }, [locale]);

  const handleCancelOrder = useCallback(
    async (existingOrder: OrderDetails) => {
      Alert.alert(
        isArabic ? 'إلغاء الطلب' : 'Cancel order',
        isArabic ? 'هل تريد إلغاء الطلب وإعادة الكمية إلى المخزون؟' : 'Cancel this order and restore its reserved stock?',
        [
          { text: isArabic ? 'رجوع' : 'Keep order', style: 'cancel' },
          {
            text: isArabic ? 'إلغاء الطلب' : 'Cancel order',
            style: 'destructive',
            onPress: () => {
              void cancelOrderMutation
                .mutateAsync({ orderId: existingOrder.id })
                .then(setOrder)
                .catch((error) =>
                  Alert.alert(
                    isArabic ? 'تعذر إلغاء الطلب' : 'Order could not be cancelled',
                    apiErrorMessage(error, locale),
                  ),
                );
            },
          },
        ],
      );
    },
    [cancelOrderMutation, isArabic, locale],
  );

  const queryError = checkoutQuery.isError
    ? apiErrorMessage(checkoutQuery.error, locale)
    : null;

  return (
    <>
      <CheckoutScreenView
        acceptPriceChanges={acceptPriceChanges}
        authenticated={isAuthenticated}
        error={isAuthenticated ? queryError : null}
        guestCart={cart.cart}
        isLoading={
          !isSessionReady ||
          (isAuthenticated ? checkoutQuery.isLoading : cart.isLoading)
        }
        isCancelling={cancelOrderMutation.isPending}
        isSubmitting={createOrderMutation.isPending}
        locale={locale}
        onAcceptPriceChanges={setAcceptPriceChanges}
        onAddAddress={() => openAddressForm(null)}
        onBack={goBack}
        onConfirm={() => void confirmOrder()}
        onCancelOrder={() => {
          if (order) void handleCancelOrder(order);
        }}
        onDeleteAddress={removeAddress}
        onEditAddress={(address) => openAddressForm(address)}
        onManageAddresses={handleManageAddresses}
        onRetry={() => void checkoutQuery.refetch()}
        onSelectAddress={setSelectedAddressId}
        onSelectDelivery={(code) => {
          setSelectedDeliveryCode(code);
          setSelectedPickupLocationId(null);
        }}
        onSelectPickupLocation={setSelectedPickupLocationId}
        onSelectPayment={setSelectedPaymentCode}
        onSignIn={handleSignIn}
        order={order}
        selectedAddressId={selectedAddressId}
        selectedDeliveryCode={selectedDeliveryCode}
        selectedPickupLocationId={selectedPickupLocationId}
        deliveryMethodLocked={Boolean(deliveryMethodCodeParam)}
        paymentMethodLocked={Boolean(paymentMethodCodeParam)}
        selectedPaymentCode={selectedPaymentCode}
        submitError={submitError}
        summary={summary}
      />
      <CheckoutAddressFormModal
        address={editingAddress}
        error={formError}
        isSaving={createAddressMutation.isPending || updateAddressMutation.isPending}
        locale={locale}
        onClose={() => {
          if (createAddressMutation.isPending || updateAddressMutation.isPending) return;
          setFormVisible(false);
          setEditingAddress(null);
          setFormError(null);
        }}
        onSave={(value) => void saveAddress(value)}
        visible={formVisible}
      />
    </>
  );
}
