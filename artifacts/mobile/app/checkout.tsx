import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetCartQueryKey,
  getGetCheckoutSummaryQueryKey,
  useCreateDeliveryAddress,
  useCreateOrder,
  useGetCheckoutSummary,
  useUpdateDeliveryAddress,
} from '@workspace/api-client-react';
import type {
  CreateDeliveryAddressRequest,
  CreateOrderRequest,
  DeliveryAddress,
  UpdateDeliveryAddressRequest,
} from '@workspace/api-client-react';
import { CheckoutAddressFormModal } from '@/components/CheckoutAddressFormModal';
import { CheckoutScreenView } from '@/components/CheckoutScreenView';
import { useAuth } from '@/providers/AuthProvider';
import { useCart } from '@/providers/CartProvider';
import { cartActionMessage, isCartActionInProgress, logCartActionFailure } from '@/lib/cart-errors';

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
        INVALID_ADDRESS_COORDINATES: 'ما قدرنا نقرأ موقعك. حدّده من جديد أو كمّل بلاه.',
        ADDRESS_NOT_FOUND: 'عنوان التوصيل لم يعد متاحًا.',
        PRICE_CHANGED: 'تغيّر السعر. راجع السعر الحالي ثم حاول مرة أخرى.',
        PRICE_UNVERIFIED: 'تعذر التحقق من عملة سعر المنتج.',
        PRICE_UNAVAILABLE: 'سعر المنتج غير متاح.',
        STOCK_UNKNOWN: 'تعذر تأكيد المخزون.',
        INSUFFICIENT_STOCK: 'الكمية المطلوبة غير متوفرة.',
        SAMPLE_PRODUCT: 'لا يمكن طلب منتجات العينة.',
        PRODUCT_UNAVAILABLE: 'أحد المنتجات لم يعد متاحًا.',
        EMPTY_CART: 'السلة فارغة.',
        NO_ADDRESS: 'أضف عنوان توصيل محفوظًا.',
        NO_DELIVERY_METHOD: 'طرق التوصيل غير مهيأة.',
        NO_PAYMENT_METHOD: 'خيارات الدفع غير مهيأة.',
        DELIVERY_METHOD_UNAVAILABLE: 'طريقة التوصيل المحددة غير متاحة.',
        NO_DELIVERY_PRICING: 'لم يتم إعداد تسعير التوصيل بعد.',
        ADDRESS_COORDINATES_REQUIRED: 'افتح عنوانك واضغط «حدّد موقعي على الخريطة» لنحسب رسوم التوصيل.',
        DISTANCE_OUT_OF_RANGE: 'عنوان التوصيل خارج أقصى مسافة متاحة.',
        ZONE_NOT_COVERED: 'عنوان التوصيل خارج مناطق التغطية المحددة.',
        PAYMENT_METHOD_UNAVAILABLE: 'طريقة الدفع المحددة غير متاحة.',
        ACCOUNT_INACTIVE: 'حالة الحساب لا تسمح بتأكيد الطلب.',
        ORDER_NOT_CANCELLABLE: 'لا يمكن إلغاء هذا الطلب الآن.',
      },
      en: {
        INVALID_ADDRESS_PHONE: 'Enter a valid phone number.',
        INVALID_ADDRESS_CITY: 'Choose a supported city.',
        INVALID_ADDRESS_COORDINATES: 'We could not read your location. Set it again or continue without it.',
        ADDRESS_NOT_FOUND: 'That delivery address is no longer available.',
        PRICE_CHANGED: 'The price changed. Review the current price and try again.',
        PRICE_UNVERIFIED: 'The product price currency could not be verified.',
        PRICE_UNAVAILABLE: 'The product price is unavailable.',
        STOCK_UNKNOWN: 'Stock could not be confirmed.',
        INSUFFICIENT_STOCK: 'The requested quantity is unavailable.',
        SAMPLE_PRODUCT: 'Sample products cannot be ordered.',
        PRODUCT_UNAVAILABLE: 'A product in the cart is no longer available.',
        EMPTY_CART: 'Your cart is empty.',
        NO_ADDRESS: 'Add a saved delivery address.',
        NO_DELIVERY_METHOD: 'Delivery methods are not configured.',
        NO_PAYMENT_METHOD: 'Payment options are not configured.',
        DELIVERY_METHOD_UNAVAILABLE: 'The selected delivery method is unavailable.',
        NO_DELIVERY_PRICING: 'Delivery pricing has not been configured.',
        ADDRESS_COORDINATES_REQUIRED: 'Open your address and set your location on the map so we can calculate the fee.',
        DISTANCE_OUT_OF_RANGE: 'The delivery address is beyond the available range.',
        ZONE_NOT_COVERED: 'The delivery address is outside the configured coverage zones.',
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
  const { locale } = useAppPreferences();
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
  const createOrderMutation = useCreateOrder();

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
          ...(selectedMethod.estimatedTotalSyp ? { expectedTotalSyp: selectedMethod.estimatedTotalSyp } : {}),
        },
      });
      idempotencyKeyRef.current = null;
      void invalidateCheckout();
      router.replace({
        pathname: '/order-confirmation',
        params: { lang: locale, orderId: result.id, fresh: '1' },
      });
    } catch (error) {
      setSubmitError(apiErrorMessage(error, locale));
      // Stock or price may have changed meanwhile: show it on the product itself.
      void invalidateCheckout();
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

  const handleEditDelivery = useCallback(() => {
    router.push({
      pathname: '/delivery-method',
      params: {
        lang: locale,
        ...(selectedAddressId ? { addressId: selectedAddressId } : {}),
        ...(selectedDeliveryCode
          ? { deliveryMethodCode: selectedDeliveryCode }
          : {}),
        ...(selectedPickupLocationId
          ? { pickupLocationId: selectedPickupLocationId }
          : {}),
      },
    });
  }, [
    locale,
    selectedAddressId,
    selectedDeliveryCode,
    selectedPickupLocationId,
  ]);

  const changeItem = useCallback(
    async (change: () => Promise<void>) => {
      setSubmitError(null);
      try {
        await change();
      } catch (error) {
        if (isCartActionInProgress(error)) return;
        logCartActionFailure(error, 'checkout-change-item');
        setSubmitError(cartActionMessage(error, locale));
      }
    },
    [locale],
  );

  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace({ pathname: '/cart', params: { lang: locale } });
  }, [locale]);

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
        isDone={createOrderMutation.isSuccess}
        isLoading={
          !isSessionReady ||
          (isAuthenticated ? checkoutQuery.isLoading : cart.isLoading)
        }
        isSubmitting={createOrderMutation.isPending}
        onAcceptPriceChanges={setAcceptPriceChanges}
        onAddAddress={() => openAddressForm(null)}
        onBack={goBack}
        onConfirm={() => void confirmOrder()}
        onEditAddress={(address) => openAddressForm(address)}
        onEditDelivery={handleEditDelivery}
        onQuantity={(productId, quantity) =>
          void changeItem(() => cart.setQuantity(productId, quantity, acceptPriceChanges))
        }
        onRemove={(productId) => void changeItem(() => cart.removeProduct(productId))}
        onRetry={() => void checkoutQuery.refetch()}
        onSelectAddress={(id) => {
          setSubmitError(null);
          setSelectedAddressId(id);
        }}
        onSelectPayment={(code) => {
          setSubmitError(null);
          setSelectedPaymentCode(code);
        }}
        onShop={() => router.replace({ pathname: '/home', params: { lang: locale } })}
        onSignIn={handleSignIn}
        pendingProductIds={cart.pendingProductIds}
        selectedAddressId={selectedAddressId}
        selectedDeliveryCode={selectedDeliveryCode}
        selectedPickupLocationId={selectedPickupLocationId}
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
